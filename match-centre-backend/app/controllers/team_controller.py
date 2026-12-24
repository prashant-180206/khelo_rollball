import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.dependencies import admin_tournament_ids
from app.models import Player, Team, TeamPlayer, TournamentTeam, User
from app.services.serializers import member_out, team_out
from app.utils.errors import conflict, forbidden, not_found


def list_teams(db: Session):
    return {"data": [team_out(t) for t in db.scalars(select(Team).where(Team.is_active).order_by(Team.name))]}


def _unique(db: Session, name: str | None, code: str | None, ignore: str | None = None):
    for column, value, label in ((Team.name, name, "name"), (Team.code, code, "code")):
        if value:
            other = db.scalar(select(Team).where(func.lower(column) == value.lower()))
            if other and other.id != ignore:
                raise conflict(f"Another team already uses this {label}.", "duplicate_team")


def _editable(db: Session, user: User, team_id: str) -> Team:
    """An Admin may edit a team only if all its tournaments are within their scope."""
    team = db.get(Team, team_id)
    if not team:
        raise not_found("Team")
    if "superuser" not in user.role_names:
        entered = set(db.scalars(select(TournamentTeam.tournament_id).where(TournamentTeam.team_id == team_id)))
        if not entered <= set(admin_tournament_ids(db, user)):
            raise forbidden("This team also plays outside your scope.")
    return team


def create_team(db: Session, data):
    _unique(db, data.name.strip(), data.code.strip())
    team = Team(id="tm" + uuid.uuid4().hex[:10], name=data.name.strip(), code=data.code.strip().upper(),
                color=data.color, coach=data.coach.strip(), manager=data.manager.strip())
    db.add(team)
    db.commit()
    return team_out(team)


def update_team(db: Session, user: User, team_id: str, data):
    team = _editable(db, user, team_id)
    _unique(db, data.name, data.code, team.id)
    for key, value in data.model_dump(exclude_none=True).items():
        setattr(team, "is_active" if key == "isActive" else key, value.upper() if key == "code" else value)
    db.commit()
    return team_out(team)


def _jersey_free(db: Session, team_id: str, jersey: str, ignore: int | None = None):
    other = db.scalar(select(TeamPlayer).where(TeamPlayer.team_id == team_id, TeamPlayer.active, TeamPlayer.jersey == jersey))
    if other and other.id != ignore:
        raise conflict(f"Jersey {jersey} is already in use.", "duplicate_jersey")


def _single_flags(db: Session, team_id: str, keep: TeamPlayer):
    """One captain and one goalkeeper per team."""
    for m in db.scalars(select(TeamPlayer).where(TeamPlayer.team_id == team_id, TeamPlayer.active)):
        if m.id != keep.id:
            if keep.is_captain:
                m.is_captain = False
            if keep.is_gk:
                m.is_gk = False


def add_player(db: Session, user: User, team_id: str, data):
    _editable(db, user, team_id)
    _jersey_free(db, team_id, data.jersey)
    if data.registrationNo and db.scalar(select(Player).where(Player.registration_no == data.registrationNo)):
        raise conflict("This registration number already exists.", "duplicate_registration")
    player = Player(name=data.name.strip(), registration_no=data.registrationNo or None)
    member = TeamPlayer(team_id=team_id, player=player, jersey=data.jersey, is_starter=data.starter,
                        is_gk=data.gk, is_captain=data.captain)
    db.add(member)
    db.flush()
    _single_flags(db, team_id, member)
    db.commit()
    return member_out(member)


def _member(db: Session, team_id: str, membership_id: int) -> TeamPlayer:
    m = db.get(TeamPlayer, membership_id)
    if not m or m.team_id != team_id or not m.active:
        raise not_found("Player")
    return m


def update_player(db: Session, user: User, team_id: str, membership_id: int, data):
    _editable(db, user, team_id)
    m = _member(db, team_id, membership_id)
    if data.jersey is not None:
        _jersey_free(db, team_id, data.jersey, m.id)
        m.jersey = data.jersey
    if data.name is not None:
        m.player.name = data.name.strip()
    if data.starter is not None:
        m.is_starter = data.starter
    if data.gk is not None:
        m.is_gk = data.gk
    if data.captain is not None:
        m.is_captain = data.captain
    _single_flags(db, team_id, m)
    db.commit()
    return member_out(m)


def remove_player(db: Session, user: User, team_id: str, membership_id: int):
    """Closes the membership; past match records keep their own copy of the roster."""
    _editable(db, user, team_id)
    _member(db, team_id, membership_id).active = False
    db.commit()
