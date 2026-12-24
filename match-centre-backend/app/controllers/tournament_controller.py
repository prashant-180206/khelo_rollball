import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.dependencies import admin_tournament_ids, ensure_manage_tournament, visible_matches
from app.models import AdminTournament, Match, Stage, Team, Tournament, TournamentTeam, User
from app.services.serializers import team_ref, tournament_out
from app.utils.errors import conflict, forbidden, invalid, not_found
from app.utils.pagination import like, paginate

DEFAULT_STAGES = ["League / Pool", "Pre-Quarter Final", "Quarter Final", "Semi Final", "Third Place", "Final"]


def _visible(db: Session, user: User):
    query = select(Tournament)
    if "superuser" in user.role_names:
        return query
    with_matches = visible_matches(db, user).with_only_columns(Match.tournament_id)
    ids = Tournament.id.in_(with_matches)
    if "admin" in user.role_names:
        ids = ids | Tournament.id.in_(admin_tournament_ids(db, user))
    return query.where(ids)


def get_tournament(db: Session, user: User, tournament_id: str) -> Tournament:
    t = db.scalar(_visible(db, user).where(Tournament.id == tournament_id))
    if not t:
        raise forbidden() if db.get(Tournament, tournament_id) else not_found("Tournament")
    return t


def list_tournaments(db: Session, user: User, page: int, limit: int, q: str):
    query = _visible(db, user).order_by(Tournament.start_date.desc(), Tournament.id)
    if q.strip():
        query = query.where(Tournament.name.ilike(like(q), escape="\\") | Tournament.city.ilike(like(q), escape="\\"))
    return paginate(db, query, page, limit, lambda t: tournament_out(db, t))


def create_tournament(db: Session, user: User, data):
    if data.end < data.start:
        raise invalid("The end date is before the start date.")
    t = Tournament(id="t" + uuid.uuid4().hex[:10], name=data.name.strip(), city=data.city.strip(), start_date=data.start,
                   end_date=data.end, category=data.category, age_group=data.ageGroup, status=data.status, created_by=user.id)
    db.add(t)
    db.flush()
    db.add_all(Stage(tournament_id=t.id, name=n, position=i) for i, n in enumerate(DEFAULT_STAGES))
    if "superuser" not in user.role_names:
        db.add(AdminTournament(user_id=user.id, tournament_id=t.id))
    db.commit()
    return tournament_out(db, t)


def update_tournament(db: Session, user: User, tournament_id: str, data):
    t = get_tournament(db, user, tournament_id)
    ensure_manage_tournament(db, user, t.id)
    if t.status == "completed" and "superuser" not in user.role_names:
        raise conflict("A completed tournament can only be changed by a super user.", "tournament_locked")
    columns = {"name": "name", "city": "city", "start": "start_date", "end": "end_date",
               "category": "category", "ageGroup": "age_group", "status": "status"}
    for key, value in data.model_dump(exclude_none=True).items():
        setattr(t, columns[key], value)
    if t.end_date < t.start_date:
        raise invalid("The end date is before the start date.")
    db.commit()
    return tournament_out(db, t)


def open_for_changes(db: Session, user: User, tournament_id: str) -> Tournament:
    t = get_tournament(db, user, tournament_id)
    ensure_manage_tournament(db, user, t.id)
    if t.status == "completed":
        raise conflict("This tournament is completed.", "tournament_locked")
    return t


# ---------- registered teams ----------
def list_teams(db: Session, user: User, tournament_id: str):
    get_tournament(db, user, tournament_id)
    rows = db.scalars(select(Team).join(TournamentTeam, TournamentTeam.team_id == Team.id)
                      .where(TournamentTeam.tournament_id == tournament_id).order_by(Team.name))
    return {"data": [team_ref(t) for t in rows]}


def register_team(db: Session, user: User, tournament_id: str, team_id: str):
    open_for_changes(db, user, tournament_id)
    team = db.get(Team, team_id)
    if not team or not team.is_active:
        raise not_found("Team")
    if db.get(TournamentTeam, (tournament_id, team_id)):
        raise conflict("That team is already registered.", "duplicate_registration")
    db.add(TournamentTeam(tournament_id=tournament_id, team_id=team_id))
    db.commit()
    return team_ref(team)


def unregister_team(db: Session, user: User, tournament_id: str, team_id: str):
    open_for_changes(db, user, tournament_id)
    row = db.get(TournamentTeam, (tournament_id, team_id))
    if not row:
        raise not_found("Registration")
    ids = select(Match.id).where(Match.tournament_id == tournament_id)
    from app.models import MatchParticipant
    if db.scalar(select(func.count()).select_from(MatchParticipant).where(
            MatchParticipant.match_id.in_(ids), MatchParticipant.team_id == team_id)):
        raise conflict("The team has matches in this tournament.", "team_has_matches")
    db.delete(row)
    db.commit()


# ---------- stages ----------
def _stage_out(s: Stage) -> dict:
    return {"id": s.id, "tournamentId": s.tournament_id, "name": s.name, "position": s.position}


def list_stages(db: Session, user: User, tournament_id: str):
    get_tournament(db, user, tournament_id)
    rows = db.scalars(select(Stage).where(Stage.tournament_id == tournament_id).order_by(Stage.position, Stage.id))
    return {"data": [_stage_out(s) for s in rows]}


def _unique_stage(db: Session, tournament_id: str, name: str, ignore: int | None = None):
    other = db.scalar(select(Stage).where(Stage.tournament_id == tournament_id, Stage.name == name))
    if other and other.id != ignore:
        raise conflict("A stage with this name already exists.", "duplicate_stage")


def create_stage(db: Session, user: User, tournament_id: str, data):
    open_for_changes(db, user, tournament_id)
    _unique_stage(db, tournament_id, data.name.strip())
    stage = Stage(tournament_id=tournament_id, name=data.name.strip(), position=data.position)
    db.add(stage)
    db.commit()
    return _stage_out(stage)


def update_stage(db: Session, user: User, stage_id: int, data):
    stage = db.get(Stage, stage_id)
    if not stage:
        raise not_found("Stage")
    open_for_changes(db, user, stage.tournament_id)
    _unique_stage(db, stage.tournament_id, data.name.strip(), stage.id)
    stage.name, stage.position = data.name.strip(), data.position
    db.commit()
    return _stage_out(stage)


def delete_stage(db: Session, user: User, stage_id: int):
    stage = db.get(Stage, stage_id)
    if not stage:
        raise not_found("Stage")
    open_for_changes(db, user, stage.tournament_id)
    if db.scalar(select(func.count()).select_from(Match).where(Match.stage_id == stage.id)):
        raise conflict("The stage has matches.", "stage_has_matches")
    db.delete(stage)
    db.commit()
