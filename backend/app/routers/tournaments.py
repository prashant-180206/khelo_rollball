from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, require_any_permission, require_permission
from app.models import (
    AgeGroup,
    Competition,
    Match,
    MatchCategory,
    MatchParticipant,
    MatchStatus,
    PermissionCode,
    Team,
    TeamSide,
    Tournament,
    TournamentFormat,
    TournamentGroup,
    TournamentSlot,
    TournamentStage,
    TournamentStatus,
    TournamentTeam,
    TournamentTeamStatus,
    TournamentVenue,
    User,
    Venue,
)
from app.models.common import utcnow
from app.schemas import (
    FixtureScheduleRequest,
    GenerateFixturesRequest,
    TournamentCreate,
    TournamentGroupCreate,
    TournamentStageCreate,
    TournamentSlotsSet,
    TournamentTeamAdd,
    TournamentTeamsSet,
    TournamentUpdate,
    TournamentVenuesSet,
)
from app.services.tournament_service import generate_fixtures, schedule_fixture
from app.utils.parsing import parse_date, parse_time
from app.utils.serializers import match_out, tournament_out

router = APIRouter(prefix="/tournaments", tags=["tournaments"])

write_dep = require_any_permission(PermissionCode.TournamentManage, PermissionCode.MatchSchedule)
manage_dep = require_permission(PermissionCode.TournamentManage)


def _get_tournament(db: Session, tournament_id: str) -> Tournament:
    t = db.get(Tournament, tournament_id)
    if not t:
        raise HTTPException(status_code=404, detail="Tournament not found")
    return t


@router.get("", operation_id="listTournaments")
def list_tournaments(
    q: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    format_filter: str | None = Query(default=None, alias="format"),
    category: str | None = None,
    age_group: str | None = None,
    limit: int | None = Query(default=None, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Tournament).order_by(Tournament.created_at.desc(), Tournament.id)
    if q:
        stmt = stmt.where(Tournament.name.ilike(f"%{q.lower()}%"))
    if status_filter:
        try:
            stmt = stmt.where(Tournament.status == TournamentStatus(status_filter))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid tournament status") from exc
    if format_filter:
        try:
            stmt = stmt.where(Tournament.format == TournamentFormat(format_filter))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid tournament format") from exc
    if category:
        try:
            stmt = stmt.where(Tournament.category == MatchCategory(category))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid category") from exc
    if age_group:
        try:
            stmt = stmt.where(Tournament.age_group == AgeGroup(age_group))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid age group") from exc
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    page_stmt = stmt.offset(offset)
    if limit is not None:
        page_stmt = page_stmt.limit(limit)
    tournaments = db.scalars(page_stmt).all()
    return {"tournaments": [tournament_out(t) for t in tournaments], "total": total}


@router.post("", status_code=status.HTTP_201_CREATED, operation_id="createTournament")
def create_tournament(
    payload: TournamentCreate,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    if payload.competition_id and not db.get(Competition, payload.competition_id):
        raise HTTPException(status_code=404, detail="Competition not found")
    if payload.rules_preset_id:
        from app.models import RulePreset

        if not db.get(RulePreset, payload.rules_preset_id):
            raise HTTPException(status_code=404, detail="Rule preset not found")
    primary_venue = db.get(Venue, payload.primary_venue_id) if payload.primary_venue_id else None
    if payload.primary_venue_id and not primary_venue:
        raise HTTPException(status_code=404, detail="Primary venue not found")
    tournament = Tournament(
        name=payload.name.strip(),
        competition_id=payload.competition_id,
        category=payload.category,
        age_group=payload.age_group,
        format=payload.format,
        organizer=payload.organizer,
        start_date=parse_date(payload.start_date),
        end_date=parse_date(payload.end_date),
        primary_venue_id=payload.primary_venue_id,
        primary_venue_city=payload.primary_venue_city or (primary_venue.city if primary_venue else ""),
        court_count=max(1, payload.court_count),
        rules_preset_id=payload.rules_preset_id,
        status=payload.status,
        created_by=user.id,
    )
    db.add(tournament)
    db.flush()
    _add_teams(db, tournament, payload.team_ids)
    for vid in payload.venue_ids or ([payload.primary_venue_id] if payload.primary_venue_id else []):
        if db.get(Venue, vid) and not any(v.venue_id == vid for v in tournament.venues):
            db.add(TournamentVenue(tournament_id=tournament.id, venue_id=vid))
    seen_slots: set = set()
    for raw in payload.slots:
        st = parse_time(raw)
        if st and st not in seen_slots and not any(s.start_time == st for s in tournament.slots):
            seen_slots.add(st)
            db.add(TournamentSlot(tournament_id=tournament.id, start_time=st))
    db.commit()
    db.refresh(tournament)
    return tournament_out(tournament, detail=True)


def _add_teams(db: Session, tournament: Tournament, team_ids: list[str], group_label: str | None = None) -> None:
    existing = {tt.team_id for tt in tournament.teams}
    next_seed = len(tournament.teams) + 1
    for tid in dict.fromkeys(team_ids):
        if tid in existing:
            continue
        team = db.get(Team, tid)
        if not team:
            raise HTTPException(status_code=404, detail=f"Team not found: {tid}")
        tt = TournamentTeam(
            tournament_id=tournament.id,
            team_id=team.id,
            seed_no=next_seed,
            group_label=group_label,
            status=TournamentTeamStatus.Registered,
        )
        db.add(tt)
        tournament.teams.append(tt)
        existing.add(tid)
        next_seed += 1


@router.get("/{tournament_id}", operation_id="getTournament")
def get_tournament(
    tournament_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return tournament_out(_get_tournament(db, tournament_id), detail=True)


@router.patch("/{tournament_id}", operation_id="updateTournament")
def update_tournament(
    tournament_id: str,
    payload: TournamentUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    t = _get_tournament(db, tournament_id)
    if payload.competition_id is not None:
        if payload.competition_id and not db.get(Competition, payload.competition_id):
            raise HTTPException(status_code=404, detail="Competition not found")
        t.competition_id = payload.competition_id or None
    if payload.primary_venue_id is not None:
        venue = db.get(Venue, payload.primary_venue_id) if payload.primary_venue_id else None
        if payload.primary_venue_id and not venue:
            raise HTTPException(status_code=404, detail="Venue not found")
        t.primary_venue_id = venue.id if venue else None
        if venue and payload.primary_venue_city is None:
            t.primary_venue_city = venue.city
    if payload.rules_preset_id is not None:
        from app.models import RulePreset

        if payload.rules_preset_id and not db.get(RulePreset, payload.rules_preset_id):
            raise HTTPException(status_code=404, detail="Rule preset not found")
        t.rules_preset_id = payload.rules_preset_id or None
    if payload.start_date is not None:
        t.start_date = parse_date(payload.start_date)
    if payload.end_date is not None:
        t.end_date = parse_date(payload.end_date)
    for field in ("name", "category", "age_group", "format", "organizer", "primary_venue_city", "court_count", "status"):
        value = getattr(payload, field)
        if value is not None:
            setattr(t, field, value)
    db.commit()
    db.refresh(t)
    return tournament_out(t, detail=True)


@router.delete("/{tournament_id}", operation_id="deleteTournament")
def delete_tournament(
    tournament_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(manage_dep),
):
    t = _get_tournament(db, tournament_id)
    if t.matches:
        raise HTTPException(status_code=409, detail="Delete generated fixtures before deleting the tournament")
    db.delete(t)
    db.commit()
    return {"message": "Tournament deleted"}


# ── Participating teams ────────────────────────────────────────────────────

@router.get("/{tournament_id}/teams", operation_id="listTournamentTeams")
def list_tournament_teams(
    tournament_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    t = _get_tournament(db, tournament_id)
    return tournament_out(t, detail=True)["teams"]


@router.post("/{tournament_id}/teams", status_code=status.HTTP_201_CREATED, operation_id="addTournamentTeam")
def add_tournament_team(
    tournament_id: str,
    payload: TournamentTeamAdd,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    t = _get_tournament(db, tournament_id)
    if any(tt.team_id == payload.team_id for tt in t.teams):
        raise HTTPException(status_code=409, detail="Team is already registered in this tournament")
    team = db.get(Team, payload.team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    tt = TournamentTeam(
        tournament_id=t.id,
        team_id=team.id,
        seed_no=payload.seed_no,
        group_label=payload.group_label,
        status=TournamentTeamStatus.Registered,
    )
    db.add(tt)
    db.commit()
    return tournament_out(_get_tournament(db, tournament_id), detail=True)["teams"]


@router.delete("/{tournament_id}/teams/{team_id}", operation_id="removeTournamentTeam")
def remove_tournament_team(
    tournament_id: str,
    team_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    t = _get_tournament(db, tournament_id)
    tt = next((x for x in t.teams if x.team_id == team_id), None)
    if not tt:
        raise HTTPException(status_code=404, detail="Team is not in this tournament")
    locked = any(
        m.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed)
        for m in t.matches
    )
    if locked:
        raise HTTPException(status_code=409, detail="Cannot change teams after matches have started")
    if any(any(p.team_id == team_id for p in m.participants) for m in t.matches):
        raise HTTPException(status_code=409, detail="Regenerate fixtures before removing a team that has fixtures")
    db.delete(tt)
    db.commit()
    return {"message": "Team removed from tournament"}


@router.put("/{tournament_id}/teams", operation_id="setTournamentTeams")
def set_tournament_teams(
    tournament_id: str,
    payload: TournamentTeamsSet,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    t = _get_tournament(db, tournament_id)
    locked = any(
        m.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed)
        for m in t.matches
    )
    if locked:
        raise HTTPException(status_code=409, detail="Cannot change teams after matches have started")
    if t.matches:
        for m in list(t.matches):
            db.delete(m)
        db.flush()
    wanted = set(payload.team_ids)
    for tt in list(t.teams):
        if tt.team_id not in wanted:
            t.teams.remove(tt)
            db.delete(tt)
    db.flush()
    _add_teams(db, t, payload.team_ids)
    db.commit()
    return tournament_out(_get_tournament(db, tournament_id), detail=True)["teams"]


# ── Venues & slots ─────────────────────────────────────────────────────────

@router.put("/{tournament_id}/venues", operation_id="setTournamentVenues")
def set_tournament_venues(
    tournament_id: str,
    payload: TournamentVenuesSet,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    t = _get_tournament(db, tournament_id)
    for vid in payload.venue_ids:
        if not db.get(Venue, vid):
            raise HTTPException(status_code=404, detail=f"Venue not found: {vid}")
    for tv in list(t.venues):
        t.venues.remove(tv)
        db.delete(tv)
    db.flush()
    for vid in dict.fromkeys(payload.venue_ids):
        db.add(TournamentVenue(tournament_id=t.id, venue_id=vid))
    if payload.venue_ids and not t.primary_venue_id:
        venue = db.get(Venue, payload.venue_ids[0])
        t.primary_venue_id = venue.id if venue else None
        if venue:
            t.primary_venue_city = venue.city
    db.commit()
    return tournament_out(_get_tournament(db, tournament_id), detail=True)["venues"]


@router.put("/{tournament_id}/slots", operation_id="setTournamentSlots")
def set_tournament_slots(
    tournament_id: str,
    payload: TournamentSlotsSet,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    t = _get_tournament(db, tournament_id)
    times = []
    for raw in payload.slots:
        st = parse_time(raw)
        if st and st not in times:
            times.append(st)
    for slot in list(t.slots):
        t.slots.remove(slot)
        db.delete(slot)
    db.flush()
    for st in sorted(times):
        db.add(TournamentSlot(tournament_id=t.id, start_time=st))
    db.commit()
    return tournament_out(_get_tournament(db, tournament_id), detail=True)["slots"]


@router.put("/{tournament_id}/venues/{venue_id}/slots", operation_id="setVenueSlotsCompat")
def set_venue_slots_compat(
    tournament_id: str,
    venue_id: str,
    payload: TournamentSlotsSet,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    """Compatibility alias used when venue scheduling updates allowed tournament time slots."""
    return set_tournament_slots(tournament_id, payload, db, user)


# ── Stages & groups ────────────────────────────────────────────────────────

@router.post("/{tournament_id}/stages", status_code=status.HTTP_201_CREATED, operation_id="createStage")
def create_stage(
    tournament_id: str,
    payload: TournamentStageCreate,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    t = _get_tournament(db, tournament_id)
    if payload.parent_stage_id and not db.get(TournamentStage, payload.parent_stage_id):
        raise HTTPException(status_code=404, detail="Parent stage not found")
    stage = TournamentStage(
        tournament_id=t.id,
        name=payload.name,
        position=payload.position,
        parent_stage_id=payload.parent_stage_id,
    )
    db.add(stage)
    db.commit()
    db.refresh(stage)
    return {"id": stage.id, "name": stage.name, "position": stage.position, "parent_stage_id": stage.parent_stage_id}


@router.post("/{tournament_id}/stages/{stage_id}/groups", status_code=status.HTTP_201_CREATED, operation_id="createGroup")
def create_group(
    tournament_id: str,
    stage_id: str,
    payload: TournamentGroupCreate,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    stage = db.get(TournamentStage, stage_id)
    if not stage or stage.tournament_id != tournament_id:
        raise HTTPException(status_code=404, detail="Stage not found")
    group = TournamentGroup(tournament_stage_id=stage.id, label=payload.label)
    db.add(group)
    db.commit()
    db.refresh(group)
    return {"id": group.id, "label": group.label, "tournament_stage_id": group.tournament_stage_id}


# ── Fixture generation & scheduling ────────────────────────────────────────

@router.post("/{tournament_id}/generate-fixtures", operation_id="generateTournamentFixtures")
def generate_tournament_fixtures(
    tournament_id: str,
    payload: GenerateFixturesRequest,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    t = _get_tournament(db, tournament_id)
    matches = generate_fixtures(db, t, payload, user.id)
    return {"matches": [match_out(m) for m in matches], "count": len(matches)}


@router.get("/{tournament_id}/fixtures", operation_id="listFixtures")
def list_fixtures(
    tournament_id: str,
    limit: int | None = Query(default=None, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _get_tournament(db, tournament_id)
    stmt = (
        select(Match)
        .where(Match.tournament_id == tournament_id)
        .order_by(
            func.coalesce(Match.scheduled_date, utcnow().date()),
            func.coalesce(Match.start_time, parse_time("00:00")),
            Match.match_no,
            Match.id,
        )
    )
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    page_stmt = stmt.offset(offset)
    if limit is not None:
        page_stmt = page_stmt.limit(limit)
    matches = db.scalars(page_stmt).all()
    return {"matches": [match_out(m) for m in matches], "total": total}


@router.patch("/{tournament_id}/fixtures/{match_id}", operation_id="updateFixture")
def update_fixture(
    tournament_id: str,
    match_id: str,
    payload: FixtureScheduleRequest,
    db: Session = Depends(get_db),
    user: User = Depends(write_dep),
):
    match = db.get(Match, match_id)
    if not match or match.tournament_id != tournament_id:
        raise HTTPException(status_code=404, detail="Fixture not found")
    updated = schedule_fixture(db, match, payload)
    return match_out(updated, detail=True)


@router.get("/{tournament_id}/standings", operation_id="tournamentStandings")
def tournament_standings(
    tournament_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    t = _get_tournament(db, tournament_id)
    table: dict[str, dict] = {}
    for tt in t.teams:
        table[tt.team_id] = {
            "team_id": tt.team_id,
            "team_name": tt.team.name if tt.team else "",
            "short_code": tt.team.short_code if tt.team else "",
            "group_label": tt.group_label,
            "played": 0,
            "won": 0,
            "lost": 0,
            "drawn": 0,
            "goals_for": 0,
            "goals_against": 0,
            "goal_difference": 0,
            "points": 0,
        }
    for match in t.matches:
        if match.status != MatchStatus.Completed:
            continue
        home = next((p for p in match.participants if p.side == TeamSide.Home), None)
        away = next((p for p in match.participants if p.side == TeamSide.Away), None)
        if not home or not away or home.team_id not in table or away.team_id not in table:
            continue
        h, a = table[home.team_id], table[away.team_id]
        h["played"] += 1
        a["played"] += 1
        h["goals_for"] += home.score
        h["goals_against"] += away.score
        a["goals_for"] += away.score
        a["goals_against"] += home.score
        if home.score > away.score:
            h["won"] += 1
            h["points"] += 2
            a["lost"] += 1
        elif away.score > home.score:
            a["won"] += 1
            a["points"] += 2
            h["lost"] += 1
        else:
            h["drawn"] += 1
            a["drawn"] += 1
            h["points"] += 1
            a["points"] += 1
    rows = []
    for row in table.values():
        row["goal_difference"] = row["goals_for"] - row["goals_against"]
        rows.append(row)
    rows.sort(key=lambda r: (-r["points"], -r["goal_difference"], -r["goals_for"], r["team_name"]))
    return {"standings": rows}
