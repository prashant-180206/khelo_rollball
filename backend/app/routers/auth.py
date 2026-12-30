from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, request_meta
from app.models import SessionStatus, User, UserSession
from app.models.common import utcnow
from app.schemas import (
    AcceptInviteRequest,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    ResetPasswordRequest,
    SignupRequest,
    UpdateMeRequest,
)
from app.services import auth_service
from app.utils.security import hash_password, verify_password
from app.utils.serializers import session_out, user_out

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", status_code=status.HTTP_201_CREATED, operation_id="signup")
def signup(payload: SignupRequest, request: Request, db: Session = Depends(get_db)):
    return auth_service.signup(db, payload, request_meta(request))


@router.post("/login", operation_id="login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    return auth_service.login(db, payload, request_meta(request))


@router.post("/refresh", operation_id="refresh")
def refresh(payload: RefreshRequest, request: Request, db: Session = Depends(get_db)):
    return auth_service.refresh(db, payload, request_meta(request))


@router.post("/logout", operation_id="logout")
def logout(
    payload: LogoutRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return auth_service.logout(db, user, payload)


@router.post("/forgot-password", operation_id="forgotPassword")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    return auth_service.forgot_password(db, payload)


@router.post("/reset-password", operation_id="resetPassword")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    return auth_service.reset_password(db, payload)


@router.post("/accept-invite", operation_id="acceptInvite")
def accept_invite(payload: AcceptInviteRequest, request: Request, db: Session = Depends(get_db)):
    return auth_service.accept_invite(db, payload, request_meta(request))


@router.get("/me", operation_id="me")
def me(user: User = Depends(get_current_user)):
    return user_out(user)


@router.patch("/me", operation_id="updateMe")
def update_me(
    payload: UpdateMeRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone
    db.commit()
    db.refresh(user)
    return user_out(user)


@router.post("/change-password", operation_id="changePassword")
def change_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user.password_hash = hash_password(payload.new_password)
    auth_service.revoke_all_sessions(db, user.id, "Password changed")
    db.commit()
    return {"message": "Password updated. Sign in again."}


@router.get("/sessions", operation_id="listSessions")
def list_sessions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    sessions = db.scalars(
        select(UserSession).where(UserSession.user_id == user.id).order_by(UserSession.created_at.desc())
    ).all()
    return {"sessions": [session_out(s) for s in sessions]}


@router.delete("/sessions/{session_id}", operation_id="revokeSession")
def revoke_session(
    session_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    session = db.get(UserSession, session_id)
    if not session or session.user_id != user.id:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.status == SessionStatus.Active:
        session.status = SessionStatus.Revoked
        session.revoked_at = utcnow()
        session.revoked_reason = "Signed out from device"
        db.commit()
    return {"message": "Session revoked"}


@router.post("/sessions/revoke-all", operation_id="revokeAllSessions")
def revoke_all_sessions(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    auth_service.revoke_all_sessions(db, user.id, "Signed out from all devices")
    db.commit()
    return {"message": "All sessions revoked"}
