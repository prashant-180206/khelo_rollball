from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, require_any_permission, require_permission
from app.models import (
    AccountRole,
    AgeGroup,
    EventStatus,
    Match,
    MatchCategory,
    MatchParticipant,
    MatchStatus,
    PermissionCode,
    RulePreset,
    Tournament,
    User,
)
from app.models.common import utcnow
from app.schemas import (
    LiveStateUpdate,
    MatchCreate,
    MatchEventCreate,
    MatchOfficialCreate,
    MatchOfficialUpdate,
    MatchPlayerBulk,
    MatchPlayerCreate,
    MatchPlayerUpdate,
    MatchRuleUpdate,
    MatchSetupRequest,
    MatchUpdate,
    ParticipantUpdate,
    ScoresheetSignoffSetup,
    ScoresheetUpdate,
    SignoffUpdate,
    TeamOfficialCreate,
    TimeoutStartRequest,
    UndoRequest,
)
from app.services import match_service
from app.services.tournament_service import create_standalone_match, initialise_match_children
from app.utils.parsing import parse_date, parse_time
from app.utils.serializers import (
    event_out,
    live_state_out,
    match_out,
    match_rule_out,
    official_out,
    scoresheet_out,
    timeout_out,
)

router = APIRouter(prefix="/matches", tags=["matches"])

schedule_dep = require_any_permission(
    PermissionCode.MatchSchedule, PermissionCode.TournamentManage, PermissionCode.OfficialAssign
)
verify_dep = require_permission(PermissionCode.ResultVerify)


def _match(db: Session, match_id: str) -> Match:
    return match_service.get_match_or_404(db, match_id)


def _can_operate(match: Match, user: User) -> bool:
    if any(role.code in (AccountRole.MatchAdmin, AccountRole.Committee) for role in user.roles):
        return True
    return any(o.user_id == user.id for o in match.officials)


def _require_operate(match: Match, user: User) -> None:
    if not _can_operate(match, user):
        raise HTTPException(status_code=403, detail="Only assigned match officials or match admins can run live operations")


def _participant(db: Session, match: Match, participant_id: str) -> MatchParticipant:
    p = db.get(MatchParticipant, participant_id)
    if not p or p.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match participant not found")
    return p


# ── Match collection ───────────────────────────────────────────────────────

@router.get("", operation_id="listMatches")
def list_matches(
    q: str | None = None,
    tournament_id: str | None = None,
    competition_id: str | None = None,
    venue_id: str | None = None,
    court_id: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    scheduled_date: str | None = None,
    category: str | None = None,
    age_group: str | None = None,
    team_id: str | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Match).order_by(
        Match.scheduled_date,
        Match.start_time,
        Match.match_no,
        Match.id,
    )
    if tournament_id:
        stmt = stmt.where(Match.tournament_id == tournament_id)
    if competition_id:
        stmt = stmt.where(Match.competition_id == competition_id)
    if court_id:
        stmt = stmt.where(Match.court_id == court_id)
    if venue_id:
        from app.models import Court

        stmt = stmt.join(Match.court).where(Court.venue_id == venue_id)
    if status_filter:
        try:
            stmt = stmt.where(Match.status == MatchStatus(status_filter))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid match status") from exc
    if scheduled_date:
        stmt = stmt.where(Match.scheduled_date == parse_date(scheduled_date))
    if category:
        try:
            stmt = stmt.where(Match.category == MatchCategory(category))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid category") from exc
    if age_group:
        try:
            stmt = stmt.where(Match.age_group == AgeGroup(age_group))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid age group") from exc
    if q:
        needle = f"%{q.lower()}%"
        stmt = stmt.where(or_(Match.match_code.ilike(needle), Match.match_no.ilike(needle)))
    if team_id:
        from app.models import MatchParticipant as MP

        match_ids = db.scalars(select(MP.match_id).where(MP.team_id == team_id)).all()
        stmt = stmt.where(Match.id.in_(match_ids))
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    matches = db.scalars(stmt.offset(offset).limit(limit)).all()
    return {"matches": [match_out(m) for m in matches], "total": total}


@router.post("", status_code=status.HTTP_201_CREATED, operation_id="createMatch")
def create_match(
    payload: MatchCreate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    preset = db.get(RulePreset, payload.rules_preset_id) if payload.rules_preset_id else None
    if payload.rules_preset_id and not preset:
        raise HTTPException(status_code=404, detail="Rule preset not found")
    if payload.tournament_id:
        tournament = db.get(Tournament, payload.tournament_id)
        if not tournament:
            raise HTTPException(status_code=404, detail="Tournament not found")
        if payload.competition_id != tournament.competition_id and tournament.competition_id:
            raise HTTPException(status_code=422, detail="Competition does not match tournament")
        preset = preset or tournament.rules_preset
    match = create_standalone_match(db, payload, user.id, preset)
    db.commit()
    match = _match(db, match.id)
    return match_out(match, detail=True)


@router.get("/{match_id}", operation_id="getMatch")
def get_match(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return match_out(_match(db, match_id), detail=True)


@router.patch("/{match_id}", operation_id="updateMatch")
def update_match(
    match_id: str,
    payload: MatchUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        blocked = {"scheduled_date", "start_time", "court_id", "status"}
        if any(getattr(payload, f) is not None for f in blocked):
            raise HTTPException(status_code=409, detail="Match details are locked after the match starts")
    if payload.court_id is not None:
        from app.models import Court

        if not db.get(Court, payload.court_id):
            raise HTTPException(status_code=404, detail="Court not found")
        match.court_id = payload.court_id
    if payload.scheduled_date is not None:
        match.scheduled_date = parse_date(payload.scheduled_date)
    if payload.start_time is not None:
        match.start_time = parse_time(payload.start_time)
    if payload.tournament_id is not None:
        if payload.tournament_id and not db.get(Tournament, payload.tournament_id):
            raise HTTPException(status_code=404, detail="Tournament not found")
        match.tournament_id = payload.tournament_id or None
    for field in ("match_no", "category", "age_group", "stage", "status", "tournament_stage_id", "tournament_group_id"):
        value = getattr(payload, field)
        if value is not None:
            setattr(match, field, value)
    db.commit()
    db.refresh(match)
    return match_out(match, detail=True)


@router.delete("/{match_id}", operation_id="deleteMatch")
def delete_match(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    if match.status not in (MatchStatus.Scheduled, MatchStatus.Setup, MatchStatus.Abandoned):
        raise HTTPException(status_code=409, detail="Only scheduled or abandoned matches can be deleted")
    db.delete(match)
    db.commit()
    return {"message": "Match deleted"}


# ── Setup, rules & roster ──────────────────────────────────────────────────

@router.patch("/{match_id}/setup", operation_id="setupMatch")
def setup_match(
    match_id: str,
    payload: MatchSetupRequest,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        raise HTTPException(status_code=409, detail="Setup is locked after the match starts")
    return match_out(match_service.setup_match(db, match, payload), detail=True)


@router.get("/{match_id}/rules", operation_id="getRules")
def get_rules(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    if not match.rule:
        initialise_match_children(db, match)
        db.commit()
        db.refresh(match)
    return match_rule_out(match.rule)


@router.patch("/{match_id}/rules", operation_id="updateRules")
def update_rules(
    match_id: str,
    payload: MatchRuleUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        raise HTTPException(status_code=409, detail="Rules are locked after the match starts")
    return match_rule_out(match_service.update_rules(db, match, payload))


@router.patch("/{match_id}/participants/{participant_id}", operation_id="updateParticipant")
def update_participant(
    match_id: str,
    participant_id: str,
    payload: ParticipantUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    match_service.update_participant(db, match, participant_id, payload)
    return match_out(_match(db, match_id), detail=True)


@router.put("/{match_id}/participants/{participant_id}/players", operation_id="bulkSetPlayers")
def bulk_set_players(
    match_id: str,
    participant_id: str,
    payload: MatchPlayerBulk,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        raise HTTPException(status_code=409, detail="Squad is locked after the match starts")
    participant = _participant(db, match, participant_id)
    match_service.bulk_set_match_players(db, participant, payload)
    return match_out(_match(db, match_id), detail=True)


@router.post("/{match_id}/participants/{participant_id}/players", status_code=status.HTTP_201_CREATED, operation_id="addPlayer")
def add_player(
    match_id: str,
    participant_id: str,
    payload: MatchPlayerCreate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        raise HTTPException(status_code=409, detail="Squad is locked after the match starts")
    participant = _participant(db, match, participant_id)
    match_service.add_match_player(db, participant, payload)
    return match_out(_match(db, match_id), detail=True)


@router.patch("/{match_id}/players/{match_player_id}", operation_id="updateMatchPlayer")
def update_match_player(
    match_id: str,
    match_player_id: str,
    payload: MatchPlayerUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    match_service.update_match_player(db, match, match_player_id, payload)
    return match_out(_match(db, match_id), detail=True)


@router.delete("/{match_id}/players/{match_player_id}", operation_id="deleteMatchPlayer")
def delete_match_player(
    match_id: str,
    match_player_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    match_service.delete_match_player(db, match, match_player_id)
    return match_out(_match(db, match_id), detail=True)


@router.post("/{match_id}/participants/{participant_id}/officials", status_code=status.HTTP_201_CREATED, operation_id="addTeamOfficial")
def add_team_official(
    match_id: str,
    participant_id: str,
    payload: TeamOfficialCreate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    participant = _participant(db, match, participant_id)
    match_service.add_team_official(db, participant, payload)
    return match_out(_match(db, match_id), detail=True)


@router.delete("/{match_id}/participants/{participant_id}/officials/{official_id}", operation_id="deleteTeamOfficial")
def delete_team_official(
    match_id: str,
    participant_id: str,
    official_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    participant = _participant(db, match, participant_id)
    match_service.delete_team_official(db, participant, official_id)
    return match_out(_match(db, match_id), detail=True)


@router.get("/{match_id}/officials", operation_id="listOfficials")
def list_officials(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    return {"officials": [official_out(o) for o in match.officials]}


@router.post("/{match_id}/officials", status_code=status.HTTP_201_CREATED, operation_id="addOfficial")
def add_official(
    match_id: str,
    payload: MatchOfficialCreate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    official = match_service.add_match_official(db, match, payload)
    return official_out(official)


@router.patch("/{match_id}/officials/{official_id}", operation_id="updateOfficial")
def update_official(
    match_id: str,
    official_id: str,
    payload: MatchOfficialUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    return official_out(match_service.update_match_official(db, match, official_id, payload))


@router.delete("/{match_id}/officials/{official_id}", operation_id="deleteOfficial")
def delete_official(
    match_id: str,
    official_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(schedule_dep),
):
    match = _match(db, match_id)
    match_service.delete_match_official(db, match, official_id)
    return {"message": "Official removed"}


# ── Live match operations ──────────────────────────────────────────────────

@router.post("/{match_id}/start", operation_id="startMatch")
def start_match(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    return match_out(match_service.start_match(db, match), detail=True)


@router.post("/{match_id}/pause", operation_id="pauseMatch")
def pause_match(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    return match_out(match_service.pause_match(db, match), detail=True)


@router.post("/{match_id}/resume", operation_id="resumeMatch")
def resume_match(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    return match_out(match_service.resume_match(db, match), detail=True)


@router.post("/{match_id}/advance-period", operation_id="advancePeriod")
def advance_period(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    return match_out(match_service.advance_period(db, match), detail=True)


@router.post("/{match_id}/complete", operation_id="completeMatch")
def complete_match(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    return match_out(match_service.complete_match(db, match), detail=True)


@router.patch("/{match_id}/live-state", operation_id="updateLiveState")
def update_live_state(
    match_id: str,
    payload: LiveStateUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    state = match_service.update_live_state(db, match, payload)
    return live_state_out(state)


@router.get("/{match_id}/events", operation_id="listEvents")
def list_events(
    match_id: str,
    include_undone: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    events = match.events
    if not include_undone:
        events = [e for e in events if e.status == EventStatus.Active]
    return {"events": [event_out(e) for e in sorted(events, key=lambda e: e.sequence_no)]}


@router.post("/{match_id}/events", status_code=status.HTTP_201_CREATED, operation_id="createEvent")
def create_event(
    match_id: str,
    payload: MatchEventCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    if match.status == MatchStatus.Completed:
        raise HTTPException(status_code=409, detail="Match is completed")
    return event_out(match_service.create_event(db, match, payload))


@router.post("/{match_id}/undo", operation_id="undoEvent")
def undo_event(
    match_id: str,
    payload: UndoRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    event = match_service.undo_event(db, match, payload)
    return {"undone": event_out(event) if event else None, "match": match_out(_match(db, match_id), detail=True)}


@router.get("/{match_id}/timeouts", operation_id="listTimeouts")
def list_timeouts(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    return {"timeouts": [timeout_out(t) for t in match.timeouts]}


@router.post("/{match_id}/timeouts", status_code=status.HTTP_201_CREATED, operation_id="startTimeout")
def start_timeout(
    match_id: str,
    payload: TimeoutStartRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    return timeout_out(match_service.start_timeout(db, match, payload))


@router.post("/{match_id}/timeouts/{timeout_id}/end", operation_id="endTimeout")
def end_timeout(
    match_id: str,
    timeout_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    return timeout_out(match_service.end_timeout(db, match, timeout_id))


# ── Scoresheet & sign-off ──────────────────────────────────────────────────

@router.get("/{match_id}/scoresheet", operation_id="getScoresheet")
def get_scoresheet(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    if not match.scoresheet:
        sheet = match_service._ensure_scoresheet(db, match)
        db.commit()
        db.refresh(sheet)
        return scoresheet_out(sheet)
    return scoresheet_out(match.scoresheet)


@router.patch("/{match_id}/scoresheet", operation_id="updateScoresheet")
def update_scoresheet(
    match_id: str,
    payload: ScoresheetUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    return scoresheet_out(match_service.update_scoresheet(db, match, payload))


@router.post("/{match_id}/scoresheet/signoffs", status_code=status.HTTP_201_CREATED, operation_id="addSignoff")
def add_signoff(
    match_id: str,
    payload: ScoresheetSignoffSetup,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    _require_operate(match, user)
    signoff = match_service.add_signoff(db, match, payload)
    return next(s for s in scoresheet_out(match.scoresheet)["signoffs"] if s["id"] == signoff.id)


@router.patch("/{match_id}/scoresheet/signoffs/{signoff_id}", operation_id="updateSignoff")
def update_signoff(
    match_id: str,
    signoff_id: str,
    payload: SignoffUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    match = _match(db, match_id)
    existing = db.get(match_service.ScoresheetSignoff, signoff_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Signoff not found")
    sheet = existing.scoresheet
    if not sheet or sheet.match_id != match.id:
        raise HTTPException(status_code=404, detail="Signoff not found")
    if not _can_operate(match, user):
        # Team accounts may sign their own captain's sign-off row.
        if not user.team_id or not existing.match_player_id:
            raise HTTPException(status_code=403, detail="Not allowed to sign this scoresheet row")
        mp = db.get(match_service.MatchPlayer, existing.match_player_id)
        participant = db.get(MatchParticipant, mp.match_participant_id) if mp else None
        if not participant or participant.team_id != user.team_id:
            raise HTTPException(status_code=403, detail="Not allowed to sign this scoresheet row")
    signoff = match_service.update_signoff(db, match, signoff_id, payload)
    return next(s for s in scoresheet_out(match.scoresheet)["signoffs"] if s["id"] == signoff.id)


@router.post("/{match_id}/scoresheet/verify", operation_id="verifyScoresheet")
def verify_scoresheet(
    match_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(verify_dep),
):
    match = _match(db, match_id)
    sheet = match_service.verify_scoresheet(db, match)
    return scoresheet_out(sheet)
