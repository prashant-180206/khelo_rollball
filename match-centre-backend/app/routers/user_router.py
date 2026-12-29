from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.controllers import user_controller
from app.database import get_db
from app.dependencies import require_superuser
from app.models import User
from app.schemas.manage import UserIn, UserPatch

router = APIRouter(prefix="/users", tags=["Users (super user)"])


@router.get("")
def list_users(page: int = Query(1, ge=1), limit: int = Query(10, ge=1, le=100), q: str = "",
               db: Session = Depends(get_db), _: User = Depends(require_superuser)):
    return user_controller.list_users(db, page, limit, q)


@router.post("", status_code=201)
def create_user(data: UserIn, db: Session = Depends(get_db), _: User = Depends(require_superuser)):
    return user_controller.create_user(db, data)


@router.patch("/{user_id}")
def update_user(user_id: int, data: UserPatch, db: Session = Depends(get_db), actor: User = Depends(require_superuser)):
    return user_controller.update_user(db, actor, user_id, data)
