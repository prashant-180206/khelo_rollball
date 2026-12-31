from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import _user_permission_codes, get_current_user, require_any_permission, require_permission
from app.models import (
    AccountRole,
    MatchParticipant,
    Player,
    PlayerPosition,
    PlayerStatus,
    Team,
    TeamApprovalStatus,
    TeamDecision,
    TeamReview,
    User,
)
from app.models.common import utcnow
from app.schemas import PlayerCreate, PlayerUpdate, TeamCreate, TeamReviewCreate, TeamUpdate
from app.utils.parsing import parse_date
from app.utils.serializers import player_out, team_out

router = APIRouter(tags=["teams"])


def _can_view_all_teams(user: User) -> bool:
    codes = _user_permission_codes(user)
    return bool(codes & {"teamapprove", "tournamentmanage", "committeedesk", "resultsverify"})


def _check_team_access(user: User, team: Team, write: bool = False) -> None:
    if _can_view_all_teams(user):
        return
    if not user.team_id or team.id != user.team_id:
        raise HTTPException(status_code=403, detail="You do not have access to this team")


def _team_query_for(user: User):
    stmt = select(Team).order_by(Team.created_at.desc(), Team.id)
    if not _can_view_all_teams(user):
        stmt = stmt.where(Team.id == user.team_id) if user.team_id else stmt.where(Team.id == "__none__")
    return stmt


# ── Teams ─────────────────────────────────────────────────────────────────

@router.get("/teams", operation_id="listTeams")
def list_teams(
    q: str | None = None,
    approval_status: str | None = None,
    category: str | None = None,
    age_group: str | None = None,
    is_active: bool | None = None,
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = _team_query_for(user)
    if q:
        needle = f"%{q.lower()}%"
        stmt = stmt.where(
            or_(
                Team.name.ilike(needle),
                Team.short_code.ilike(needle),
                Team.city.ilike(needle),
                Team.state.ilike(needle),
            )
        )
    if approval_status:
        try:
            stmt = stmt.where(Team.approval_status == TeamApprovalStatus(approval_status))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid approval status") from exc
    if category:
        from app.models import MatchCategory

        try:
            stmt = stmt.where(Team.category == MatchCategory(category))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid category") from exc
    if age_group:
        from app.models import AgeGroup

        try:
            stmt = stmt.where(Team.age_group == AgeGroup(age_group))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid age group") from exc
    if is_active is not None:
        stmt = stmt.where(Team.is_active == is_active)
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    teams = db.scalars(stmt.offset(offset).limit(limit)).all()
    return {"teams": [team_out(t) for t in teams], "total": total}


@router.post("/teams", status_code=status.HTTP_201_CREATED, operation_id="createTeam")
def create_team(
    payload: TeamCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("TeamManage", "TeamApprove")),
):
    short = payload.short_code.strip().upper()
    if db.scalar(select(Team).where(Team.name == payload.name.strip())):
        raise HTTPException(status_code=409, detail="Team name already exists")
    if db.scalar(select(Team).where(Team.short_code == short)):
        raise HTTPException(status_code=409, detail="Short code already exists")
    if not _can_view_all_teams(user):
        raise HTTPException(status_code=403, detail="Only committee/match admin can create teams directly")
    team = Team(
        name=payload.name.strip(),
        short_code=short,
        color_hex=payload.color_hex,
        city=payload.city,
        state=payload.state,
        home_venue=payload.home_venue,
        category=payload.category,
        age_group=payload.age_group,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        registered_on=utcnow().date(),
        approval_status=payload.approval_status,
        committee_note=payload.committee_note,
        coach_name=payload.coach_name,
        manager_name=payload.manager_name,
    )
    db.add(team)
    db.commit()
    db.refresh(team)
    return team_out(team, include_players=True)


@router.get("/teams/{team_id}", operation_id="getTeam")
def get_team(
    team_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    return team_out(team, include_players=True)


@router.patch("/teams/{team_id}", operation_id="updateTeam")
def update_team(
    team_id: str,
    payload: TeamUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("TeamManage", "TeamApprove")),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team, write=True)
    if not _can_view_all_teams(user) and payload.approval_status is not None:
        raise HTTPException(status_code=403, detail="Only the committee can update approval status")
    if payload.name is not None:
        clash = db.scalar(select(Team).where(Team.name == payload.name.strip(), Team.id != team.id))
        if clash:
            raise HTTPException(status_code=409, detail="Team name already exists")
        team.name = payload.name.strip()
    if payload.short_code is not None:
        short = payload.short_code.strip().upper()
        clash = db.scalar(select(Team).where(Team.short_code == short, Team.id != team.id))
        if clash:
            raise HTTPException(status_code=409, detail="Short code already exists")
        team.short_code = short
    fields = (
        "color_hex",
        "city",
        "state",
        "home_venue",
        "category",
        "age_group",
        "contact_email",
        "contact_phone",
        "approval_status",
        "committee_note",
        "coach_name",
        "manager_name",
        "is_active",
    )
    for field in fields:
        value = getattr(payload, field)
        if value is not None:
            setattr(team, field, value)
    db.commit()
    db.refresh(team)
    return team_out(team, include_players=True)


@router.delete("/teams/{team_id}", operation_id="deactivateTeam")
def deactivate_team(
    team_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("TeamApprove")),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    team.is_active = False
    db.commit()
    return {"message": "Team deactivated"}


# ── Team reviews / approval ────────────────────────────────────────────────

@router.get("/teams/{team_id}/reviews", operation_id="listTeamReviews")
def list_team_reviews(
    team_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    return team_out(team, include_reviews=True)["reviews"]


@router.post("/teams/{team_id}/reviews", status_code=status.HTTP_201_CREATED, operation_id="reviewTeam")
def review_team(
    team_id: str,
    payload: TeamReviewCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("TeamApprove")),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    review = TeamReview(
        team_id=team.id,
        reviewer_id=user.id,
        decision=payload.decision,
        note=payload.note,
    )
    team.approval_status = (
        TeamApprovalStatus.Approved
        if payload.decision == TeamDecision.Approved
        else TeamApprovalStatus.ChangesRequested
    )
    team.committee_note = payload.note
    db.add(review)
    db.commit()
    db.refresh(team)
    return team_out(team, include_players=True)


# ── Players ───────────────────────────────────────────────────────────────

def _parse_player_position(value: str) -> PlayerPosition:
    try:
        return PlayerPosition(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid position: {value}") from exc


def _parse_player_status(value: str) -> PlayerStatus:
    try:
        return PlayerStatus(value)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid player status: {value}") from exc


@router.get("/players", operation_id="listAllPlayers")
def list_all_players(
    q: str | None = None,
    team_id: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    include_inactive: bool = False,
    limit: int = Query(default=200, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Player).order_by(Player.full_name, Player.id)
    if not _can_view_all_teams(user):
        stmt = stmt.where(Player.team_id == user.team_id if user.team_id else Player.id == "__none__")
    elif team_id:
        stmt = stmt.where(Player.team_id == team_id)
    if not include_inactive:
        stmt = stmt.where(Player.is_active.is_(True))
    if status_filter:
        stmt = stmt.where(Player.status == _parse_player_status(status_filter))
    if q:
        needle = f"%{q.lower()}%"
        stmt = stmt.where(
            or_(
                Player.full_name.ilike(needle),
                Player.display_name.ilike(needle),
                Player.jersey_no.ilike(needle),
            )
        )
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    players = db.scalars(stmt.offset(offset).limit(limit)).all()
    return {
        "players": [{**player_out(p), "team_name": p.team.name if p.team else ""} for p in players],
        "total": total,
    }


@router.get("/teams/{team_id}/players", operation_id="listTeamPlayers")
def list_team_players(
    team_id: str,
    include_inactive: bool = False,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    players = sorted(team.players, key=lambda p: p.jersey_no.zfill(4))
    if not include_inactive:
        players = [p for p in players if p.is_active]
    return {"players": [player_out(p) for p in players], "total": len(team.players)}


@router.post("/teams/{team_id}/players", status_code=status.HTTP_201_CREATED, operation_id="registerPlayer")
def register_player(
    team_id: str,
    payload: PlayerCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("PlayerRegister", "TeamManage")),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    jersey = payload.jersey_no.strip()
    if any(p.jersey_no == jersey for p in team.players):
        raise HTTPException(status_code=409, detail=f"Jersey #{jersey} is already used in this team")
    player = Player(
        team_id=team.id,
        jersey_no=jersey,
        full_name=payload.full_name.strip(),
        display_name=payload.display_name.strip() or payload.full_name.strip(),
        position=_parse_player_position(payload.position),
        date_of_birth=parse_date(payload.date_of_birth),
        phone=payload.phone,
        email=payload.email.strip().lower(),
        guardian_name=payload.guardian_name,
        guardian_phone=payload.guardian_phone,
        status=_parse_player_status(payload.status),
        is_captain=payload.is_captain,
        is_active=payload.is_active,
        registered_on=utcnow().date(),
        notes=payload.notes,
    )
    if payload.is_captain:
        for p in team.players:
            p.is_captain = False
    db.add(player)
    db.commit()
    db.refresh(player)
    return player_out(player)


@router.get("/teams/{team_id}/players/{player_id}", operation_id="getPlayer")
def get_player(
    team_id: str,
    player_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    player = db.get(Player, player_id)
    if not player or player.team_id != team.id:
        raise HTTPException(status_code=404, detail="Player not found")
    return player_out(player)


@router.patch("/teams/{team_id}/players/{player_id}", operation_id="updatePlayer")
def update_player(
    team_id: str,
    player_id: str,
    payload: PlayerUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("PlayerRegister", "TeamManage")),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    player = db.get(Player, player_id)
    if not player or player.team_id != team.id:
        raise HTTPException(status_code=404, detail="Player not found")
    if payload.jersey_no is not None:
        jersey = payload.jersey_no.strip()
        if any(p.jersey_no == jersey and p.id != player.id for p in team.players):
            raise HTTPException(status_code=409, detail=f"Jersey #{jersey} is already used in this team")
        player.jersey_no = jersey
    if payload.full_name is not None:
        player.full_name = payload.full_name.strip()
    if payload.display_name is not None:
        player.display_name = payload.display_name.strip()
    if payload.position is not None:
        player.position = _parse_player_position(payload.position)
    if payload.date_of_birth is not None:
        player.date_of_birth = parse_date(payload.date_of_birth)
    if payload.status is not None:
        player.status = _parse_player_status(payload.status)
    if payload.is_captain:
        for p in team.players:
            if p.id != player.id:
                p.is_captain = False
    for field in (
        "phone",
        "email",
        "guardian_name",
        "guardian_phone",
        "is_captain",
        "is_active",
        "notes",
    ):
        value = getattr(payload, field)
        if value is not None:
            setattr(player, field, value)
    db.commit()
    db.refresh(player)
    return player_out(player)


@router.delete("/teams/{team_id}/players/{player_id}", operation_id="removePlayer")
def remove_player(
    team_id: str,
    player_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("PlayerRegister", "TeamManage")),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    player = db.get(Player, player_id)
    if not player or player.team_id != team.id:
        raise HTTPException(status_code=404, detail="Player not found")
    from app.models import MatchPlayer

    used = db.scalar(select(MatchPlayer).where(MatchPlayer.player_id == player.id).limit(1))
    player.is_active = False
    if used:
        player.status = PlayerStatus.Suspended
    db.commit()
    return {"message": "Player removed from active roster"}


@router.post("/teams/{team_id}/players/{player_id}/captain", operation_id="makeCaptain")
def make_captain(
    team_id: str,
    player_id: str,
    is_captain: bool = True,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("PlayerRegister", "TeamManage")),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    player = db.get(Player, player_id)
    if not player or player.team_id != team.id:
        raise HTTPException(status_code=404, detail="Player not found")
    if is_captain:
        for p in team.players:
            p.is_captain = p.id == player.id
    else:
        player.is_captain = False
    db.commit()
    db.refresh(player)
    return player_out(player)


@router.post("/teams/{team_id}/players/{player_id}/status", operation_id="updatePlayerStatus")
def update_player_status(
    team_id: str,
    player_id: str,
    status_value: str = Query(..., alias="status"),
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("PlayerRegister", "TeamManage")),
):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    _check_team_access(user, team)
    player = db.get(Player, player_id)
    if not player or player.team_id != team.id:
        raise HTTPException(status_code=404, detail="Player not found")
    player.status = _parse_player_status(status_value)
    if player.status in (PlayerStatus.Suspended, PlayerStatus.Injured):
        player.is_active = False
    db.commit()
    db.refresh(player)
    return player_out(player)
