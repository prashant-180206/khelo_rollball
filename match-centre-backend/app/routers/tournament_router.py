from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.controllers import tournament_controller as c
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models import User
from app.schemas.manage import StageIn, TournamentIn, TournamentPatch
from app.services.serializers import tournament_out

router = APIRouter(tags=["Tournaments and stages"])


@router.get("/tournaments")
def list_tournaments(page: int = Query(1, ge=1), limit: int = Query(10, ge=1, le=100), q: str = "",
                     db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.list_tournaments(db, user, page, limit, q)


@router.post("/tournaments", status_code=201)
def create(data: TournamentIn, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.create_tournament(db, user, data)


@router.get("/tournaments/{tournament_id}")
def get_one(tournament_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return tournament_out(db, c.get_tournament(db, user, tournament_id))


@router.patch("/tournaments/{tournament_id}")
def update(tournament_id: str, data: TournamentPatch, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.update_tournament(db, user, tournament_id, data)


@router.get("/tournaments/{tournament_id}/teams")
def teams(tournament_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.list_teams(db, user, tournament_id)


@router.put("/tournaments/{tournament_id}/teams/{team_id}")
def register(tournament_id: str, team_id: str, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.register_team(db, user, tournament_id, team_id)


@router.delete("/tournaments/{tournament_id}/teams/{team_id}", status_code=204)
def unregister(tournament_id: str, team_id: str, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    c.unregister_team(db, user, tournament_id, team_id)


@router.get("/tournaments/{tournament_id}/stages")
def stages(tournament_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.list_stages(db, user, tournament_id)


@router.post("/tournaments/{tournament_id}/stages", status_code=201)
def add_stage(tournament_id: str, data: StageIn, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.create_stage(db, user, tournament_id, data)


@router.put("/stages/{stage_id}")
def edit_stage(stage_id: int, data: StageIn, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.update_stage(db, user, stage_id, data)


@router.delete("/stages/{stage_id}", status_code=204)
def remove_stage(stage_id: int, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    c.delete_stage(db, user, stage_id)
