from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.controllers import team_controller as c
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models import User
from app.schemas.manage import PlayerIn, PlayerPatch, TeamIn, TeamPatch

router = APIRouter(prefix="/teams", tags=["Teams and players"])


@router.get("")
def list_teams(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return c.list_teams(db)


@router.post("", status_code=201)
def create(data: TeamIn, db: Session = Depends(get_db), _: User = Depends(require_manager)):
    return c.create_team(db, data)


@router.patch("/{team_id}")
def update(team_id: str, data: TeamPatch, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.update_team(db, user, team_id, data)


@router.post("/{team_id}/players", status_code=201)
def add_player(team_id: str, data: PlayerIn, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.add_player(db, user, team_id, data)


@router.patch("/{team_id}/players/{membership_id}")
def update_player(team_id: str, membership_id: int, data: PlayerPatch, db: Session = Depends(get_db),
                  user: User = Depends(require_manager)):
    return c.update_player(db, user, team_id, membership_id, data)


@router.delete("/{team_id}/players/{membership_id}", status_code=204)
def remove_player(team_id: str, membership_id: int, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    c.remove_player(db, user, team_id, membership_id)
