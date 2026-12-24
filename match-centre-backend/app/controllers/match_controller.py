import time
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.controllers.tournament_controller import open_for_changes
from app.dependencies import duties, ensure_manage_tournament, get_match_for, visible_matches
from app.models import (Assignment, Match, MatchEvent, MatchParticipant, MatchResult, Stage, Team, Tournament,
                        TournamentTeam, User)
from app.models.common import utcnow
from app.services import scoring_service
from app.services.serializers import match_out, team_ref, tournament_out
from app.utils.errors import conflict, invalid, not_found
from app.utils.pagination import like, paginate


def now_ms() -> int:
    return int(time.time() * 1000)


def _search_filter(q: str):
    pattern = like(q)
    teams = select(MatchParticipant.match_id).join(Team, Team.id == MatchParticipant.team_id).where(
        Team.name.ilike(pattern, escape="\\") | Team.code.ilike(pattern, escape="\\"))
    tournaments = select(Tournament.id).where(Tournament.name.ilike(pattern, escape="\\"))
    stages = select(Stage.id).where(Stage.name.ilike(pattern, escape="\\"))
    number = q.strip().lower().removeprefix("match").strip()
    return (Match.id.in_(teams) | Match.tournament_id.in_(tournaments) | Match.stage_id.in_(stages)
            | Match.venue.ilike(pattern, escape="\\") | (Match.match_no == number))


def list_matches(db: Session, user: User, page: int, limit: int, q: str, status: str, tournament_id: str):
    query = visible_matches(db, user).order_by(Match.date.desc(), Match.time.desc(), Match.id)
    if status:
        query = query.where(Match.status == status)
    if tournament_id:
        query = query.where(Match.tournament_id == tournament_id)
    if q.strip():
        query = query.where(_search_filter(q))
    return paginate(db, query, page, limit, match_out)


def get_match(db: Session, user: User, match_id: str):
    m = get_match_for(db, user, match_id)
    fixture = {"stage": m.stage.name, "venue": m.venue, "court": m.court, "date": m.date, "time": m.time,
               "matchNo": m.match_no, "teamAId": m.team("A").id, "teamBId": m.team("B").id, "tournamentId": m.tournament_id}
    return {**match_out(m), "fixture": fixture, "myDuties": sorted(duties(db, user, m.id)), "serverNow": now_ms()}


def _check_fixture(db: Session, m_id: str, date: str, at: str, venue: str, court: str, team_ids: list[str]):
    """No team plays twice, and no court hosts two matches, in the same slot."""
    same_slot = db.scalars(select(Match).where(Match.date == date, Match.time == at, Match.id != m_id,
                                               Match.status.not_in(["cancelled", "abandoned"]))).unique()
    for other in same_slot:
        if set(team_ids) & {p.team_id for p in other.participants}:
            raise conflict("A team already has a match at this time.", "schedule_conflict")
        if venue and other.venue == venue and other.court == court:
            raise conflict("That court is already booked at this time.", "schedule_conflict")


def _stage(db: Session, tournament_id: str, stage_id: int | None, name: str | None) -> Stage:
    stage = db.get(Stage, stage_id) if stage_id else db.scalar(
        select(Stage).where(Stage.tournament_id == tournament_id, Stage.name == name))
    if not stage or stage.tournament_id != tournament_id:
        raise invalid("That stage does not belong to this tournament.", "bad_stage")
    return stage


def create_match(db: Session, user: User, data):
    open_for_changes(db, user, data.tournamentId)
    if data.teamAId == data.teamBId:
        raise invalid("A team cannot play itself.", "bad_participants")
    for tid in (data.teamAId, data.teamBId):
        if not db.get(TournamentTeam, (data.tournamentId, tid)):
            raise invalid("Both teams must be registered in the tournament.", "bad_participants")
    stage = _stage(db, data.tournamentId, data.stageId, data.stage)
    match_id = "m" + uuid.uuid4().hex[:10]
    _check_fixture(db, match_id, data.date, data.time, data.venue, data.court, [data.teamAId, data.teamBId])
    count = len(db.scalars(select(Match.id).where(Match.tournament_id == data.tournamentId)).all())
    m = Match(id=match_id, tournament_id=data.tournamentId, stage_id=stage.id, match_no=data.matchNo or str(count + 1),
              venue=data.venue, court=data.court, date=data.date, time=data.time, created_by=user.id,
              participants=[MatchParticipant(side="A", team_id=data.teamAId), MatchParticipant(side="B", team_id=data.teamBId)])
    db.add(m)
    db.commit()
    db.refresh(m)
    return match_out(m)


def update_match(db: Session, user: User, match_id: str, data):
    m = get_match_for(db, user, match_id)
    ensure_manage_tournament(db, user, m.tournament_id)
    changes = data.model_dump(exclude_none=True)
    status = changes.pop("status", None)
    if m.status == "final" and (changes or status):
        raise conflict("A finished match cannot be rescheduled or cancelled.", "match_locked")
    if status == "cancelled" and m.status == "live":
        raise conflict("A live match can be abandoned, not cancelled.", "bad_transition")
    if status == "scheduled":
        if m.status not in ("cancelled", "abandoned"):
            raise conflict("Only a cancelled or abandoned match can be restored.", "bad_transition")
        m.status = "ready" if m.last_seq else "scheduled"
    elif status:
        m.status = status
    if "stageId" in changes:
        m.stage_id = _stage(db, m.tournament_id, changes.pop("stageId"), None).id
    for key, value in changes.items():
        setattr(m, "match_no" if key == "matchNo" else key, value)
    _check_fixture(db, m.id, m.date, m.time, m.venue, m.court, [p.team_id for p in m.participants])
    db.commit()
    db.refresh(m)
    return match_out(m)


# ---------- events and results ----------
def get_actions(db: Session, user: User, match_id: str, since: int):
    m = get_match_for(db, user, match_id)
    return {"actions": scoring_service.load_log(db, m.id, since), "seq": m.last_seq, "serverNow": now_ms()}


def post_actions(db: Session, user: User, match_id: str, actions: list[dict]):
    get_match_for(db, user, match_id)
    db.rollback()  # end the read transaction before taking the write lock
    return {**scoring_service.submit(db, match_id, user, actions), "serverNow": now_ms()}


def history(db: Session, user: User, match_id: str):
    get_match_for(db, user, match_id)
    rows = db.execute(select(MatchEvent, User.name).outerjoin(User, User.id == MatchEvent.actor_id)
                      .where(MatchEvent.match_id == match_id).order_by(MatchEvent.seq))
    return {"data": [{"seq": e.seq, "id": e.action_id, "type": e.type, "ts": e.ts, "actor": name,
                      "receivedAt": e.created_at.isoformat() + "Z"} for e, name in rows]}


def result(db: Session, user: User, match_id: str):
    m = get_match_for(db, user, match_id)
    rows = db.execute(select(MatchResult, User.name).outerjoin(User, User.id == MatchResult.changed_by)
                      .where(MatchResult.match_id == match_id).order_by(MatchResult.id)).all()
    versions = [{"status": r.status, "score": {"A": r.score_a, "B": r.score_b}, "winner": r.winner, "code": r.code,
                 "by": name, "at": r.changed_at.isoformat() + "Z"} for r, name in rows]
    return {"matchId": m.id, "current": versions[-1] if versions else None, "history": versions}


# ---------- assignments ----------
def _assignment_out(a: Assignment) -> dict:
    return {"duty": a.duty, "userId": str(a.user_id), "name": a.user.name, "assignedBy": str(a.assigned_by),
            "assignedAt": a.assigned_at.isoformat() + "Z", "removedAt": a.removed_at.isoformat() + "Z" if a.removed_at else None}


def list_assignments(db: Session, user: User, match_id: str):
    get_match_for(db, user, match_id)
    rows = db.scalars(select(Assignment).where(Assignment.match_id == match_id).order_by(Assignment.id))
    return {"data": [_assignment_out(a) for a in rows]}


def _close(db: Session, user: User, match_id: str, duty: str) -> None:
    for row in db.scalars(select(Assignment).where(Assignment.match_id == match_id, Assignment.duty == duty,
                                                   Assignment.removed_at.is_(None))):
        row.removed_at, row.removed_by = utcnow(), user.id


def assign(db: Session, user: User, match_id: str, duty: str, user_id: str):
    m = get_match_for(db, user, match_id)
    ensure_manage_tournament(db, user, m.tournament_id)
    official = db.get(User, int(user_id)) if user_id.isdigit() else None
    if not official:
        raise not_found("User")
    if not official.is_active or "scorer" not in official.role_names:
        raise invalid("Only an active user with the scorer role can be assigned.", "not_eligible")
    busy = db.scalar(select(Match.id).join(Assignment, Assignment.match_id == Match.id).where(
        Assignment.user_id == official.id, Assignment.removed_at.is_(None), Match.id != m.id,
        Match.date == m.date, Match.time == m.time, Match.status.not_in(["cancelled", "abandoned"])))
    if busy:
        raise conflict("This official is on another match at the same time.", "assignment_conflict")
    _close(db, user, m.id, duty)
    row = Assignment(match_id=m.id, user_id=official.id, duty=duty, assigned_by=user.id)
    db.add(row)
    db.commit()
    db.refresh(row)
    return _assignment_out(row)


def unassign(db: Session, user: User, match_id: str, duty: str):
    m = get_match_for(db, user, match_id)
    ensure_manage_tournament(db, user, m.tournament_id)
    _close(db, user, m.id, duty)
    db.commit()


# ---------- search ----------
def search(db: Session, user: User, q: str):
    empty = {"matches": [], "tournaments": [], "teams": [], "players": []}
    if len(q.strip()) < 2:
        return empty
    from app.controllers.tournament_controller import list_tournaments
    pattern = like(q)
    teams = db.scalars(select(Team).where(Team.is_active, Team.name.ilike(pattern, escape="\\") | Team.code.ilike(pattern, escape="\\")).limit(5))
    from app.models import Player, TeamPlayer
    players = db.execute(select(TeamPlayer, Team.name).join(Player, Player.id == TeamPlayer.player_id)
                         .join(Team, Team.id == TeamPlayer.team_id)
                         .where(TeamPlayer.active, Player.name.ilike(pattern, escape="\\")).limit(8))
    return {
        "matches": list_matches(db, user, 1, 8, q, "", "")["data"],
        "tournaments": list_tournaments(db, user, 1, 5, q)["data"],
        "teams": [team_ref(t) for t in teams],
        "players": [{"teamId": m.team_id, "teamName": name, "jersey": m.jersey, "name": m.player.name} for m, name in players],
    }
