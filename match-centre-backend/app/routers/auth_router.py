from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models import User
from app.schemas.auth import LoginIn, LoginOut, RefreshIn, TokenOut, UserOut
from app.services import auth_service
from app.services.serializers import user_out

router = APIRouter(tags=["Auth"])


@router.post("/auth/login", response_model=LoginOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    tokens, user = auth_service.login(db, data.email, data.password)
    return {**tokens, "user": user_out(user)}


@router.post("/auth/refresh", response_model=TokenOut)
def refresh(data: RefreshIn, db: Session = Depends(get_db)):
    return auth_service.refresh(db, data.refreshToken)


@router.post("/auth/logout", status_code=204)
def logout(data: RefreshIn, db: Session = Depends(get_db)):
    auth_service.logout(db, data.refreshToken)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user_out(user)
