from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy.orm import Session

from app.controllers import match_controller as c
from app.database import get_db
from app.dependencies import get_current_user, require_manager
from app.models import User
from app.schemas.manage import ActionsIn, AssignIn, MatchIn, MatchPatch
from app.services.realtime import hub

router = APIRouter(tags=["Matches, scoring and results"])
Duty = Literal["scorer", "timekeeper"]


@router.get("/matches")
def list_matches(page: int = Query(1, ge=1), limit: int = Query(10, ge=1, le=100), q: str = "", status: str = "",
                 tournamentId: str = "", db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.list_matches(db, user, page, limit, q, status, tournamentId)


@router.post("/matches", status_code=201)
def create(data: MatchIn, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.create_match(db, user, data)


@router.get("/matches/{match_id}")
def get_one(match_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.get_match(db, user, match_id)


@router.patch("/matches/{match_id}")
def update(match_id: str, data: MatchPatch, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.update_match(db, user, match_id, data)


@router.get("/matches/{match_id}/actions")
def get_actions(match_id: str, since: int = Query(0, ge=0), db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    return c.get_actions(db, user, match_id, since)


@router.post("/matches/{match_id}/actions")
def post_actions(match_id: str, data: ActionsIn, background: BackgroundTasks, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    out = c.post_actions(db, user, match_id, [a.model_dump() for a in data.actions])
    if out["actions"]:
        background.add_task(hub.broadcast, match_id, {
            "type": "match.updated", "matchId": match_id, "seq": out["seq"], "score": out["score"],
            "status": out["status"], "events": [{"id": a["id"], "type": a["type"]} for a in out["actions"]],
            "serverNow": out["serverNow"]})
    return out


@router.get("/matches/{match_id}/events")
def history(match_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.history(db, user, match_id)


@router.get("/matches/{match_id}/result")
def result(match_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.result(db, user, match_id)


@router.get("/matches/{match_id}/assignments")
def assignments(match_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.list_assignments(db, user, match_id)


@router.put("/matches/{match_id}/assignments/{duty}")
def assign(match_id: str, duty: Duty, data: AssignIn, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    return c.assign(db, user, match_id, duty, data.userId)


@router.delete("/matches/{match_id}/assignments/{duty}", status_code=204)
def unassign(match_id: str, duty: Duty, db: Session = Depends(get_db), user: User = Depends(require_manager)):
    c.unassign(db, user, match_id, duty)


@router.get("/search")
def search(q: str = "", db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return c.search(db, user, q)
