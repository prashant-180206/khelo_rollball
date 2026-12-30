from __future__ import annotations

from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import INVITE_EXPIRE_DAYS, RESET_TOKEN_EXPIRE_MINUTES
from app.models import (
    AccountRole,
    InviteStatus,
    LoginAttempt,
    PasswordResetToken,
    Role,
    SessionStatus,
    Team,
    TeamApprovalStatus,
    User,
    UserInvite,
    UserRole,
    UserSession,
    UserStatus,
)
from app.models.common import utcnow
from app.schemas import (
    AcceptInviteRequest,
    ForgotPasswordRequest,
    InviteCreate,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    ResetPasswordRequest,
    SignupRequest,
)
from app.services.bootstrap import ensure_defaults
from app.utils.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    new_opaque_token,
    refresh_expiry,
    token_hash,
    verify_password,
)
from app.config import ACCESS_TOKEN_EXPIRE_SECONDS
from app.utils.serializers import user_out

_DUMMY_HASH = hash_password("timing-equaliser")


def _role(db: Session, code: AccountRole) -> Role:
    role = db.scalar(select(Role).where(Role.code == code))
    if not role:
        ensure_defaults(db)
        role = db.scalar(select(Role).where(Role.code == code))
    if not role:
        raise HTTPException(status_code=500, detail=f"Role {code.value} is not configured")
    return role


def issue_tokens(db: Session, user: User, meta: dict | None = None) -> dict:
    meta = meta or {}
    refresh_raw = create_refresh_token(user.id)
    session = UserSession(
        user_id=user.id,
        refresh_token_hash=token_hash(refresh_raw),
        device_name=meta.get("device_name", ""),
        platform=meta.get("platform", ""),
        ip_address=meta.get("ip_address", ""),
        user_agent=meta.get("user_agent", ""),
        status=SessionStatus.Active,
        expires_at=refresh_expiry(),
    )
    db.add(session)
    db.flush()
    return {
        "access_token": create_access_token(user.id),
        "refresh_token": refresh_raw,
        "token_type": "bearer",
        "expires_in": ACCESS_TOKEN_EXPIRE_SECONDS,
        "session_id": session.id,
        "user": user_out(user),
    }


def signup(db: Session, payload: SignupRequest, meta: dict) -> dict:
    ensure_defaults(db)
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    short_code = payload.short_code.strip().upper()
    if db.scalar(select(Team).where(Team.short_code == short_code)):
        raise HTTPException(status_code=409, detail="This team short code is already registered")
    if db.scalar(select(Team).where(Team.name == payload.team_name.strip())):
        raise HTTPException(status_code=409, detail="A team with this name already exists")

    team = Team(
        name=payload.team_name.strip(),
        short_code=short_code,
        color_hex=payload.color_hex,
        city=payload.city,
        state=payload.state,
        home_venue=payload.home_venue,
        category=payload.category,
        age_group=payload.age_group,
        contact_email=payload.contact_email or email,
        contact_phone=payload.contact_phone or payload.phone,
        registered_on=utcnow().date(),
        approval_status=TeamApprovalStatus.Pending,
    )
    db.add(team)
    db.flush()

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        status=UserStatus.Active,
        team_id=team.id,
        last_login_at=utcnow(),
    )
    db.add(user)
    db.flush()
    role = _role(db, AccountRole.TeamAdmin)
    db.add(UserRole(user_id=user.id, role_id=role.id, assigned_by=user.id))
    db.commit()
    db.refresh(user)
    db.refresh(team)

    result_meta = {**meta, "device_name": payload.device_name, "platform": payload.platform}
    tokens = issue_tokens(db, user, result_meta)
    db.commit()
    return tokens


def login(db: Session, payload: LoginRequest, meta: dict) -> dict:
    ensure_defaults(db)
    email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    ok = verify_password(payload.password, user.password_hash if user else _DUMMY_HASH)
    db.add(
        LoginAttempt(
            email=email,
            user_id=user.id if user else None,
            success=bool(ok),
            ip_address=meta.get("ip_address", ""),
            user_agent=meta.get("user_agent", ""),
        )
    )
    if not user or not ok:
        db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if user.status == UserStatus.Suspended:
        db.commit()
        raise HTTPException(status_code=403, detail="Your account has been suspended")
    if user.status == UserStatus.Invited:
        db.commit()
        raise HTTPException(status_code=403, detail="Accept your invite before signing in")
    user.last_login_at = utcnow()
    tokens = issue_tokens(db, user, {**meta, "device_name": payload.device_name, "platform": payload.platform})
    db.commit()
    return tokens


def refresh(db: Session, payload: RefreshRequest, meta: dict) -> dict:
    token = payload.refresh_token
    decoded = decode_token(token, "refresh")
    if not decoded:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    session = db.scalar(select(UserSession).where(UserSession.refresh_token_hash == token_hash(token)))
    if not session or session.status != SessionStatus.Active:
        raise HTTPException(status_code=401, detail="Refresh session is no longer active")
    now = utcnow()
    if session.expires_at <= now:
        session.status = SessionStatus.Expired
        db.commit()
        raise HTTPException(status_code=401, detail="Refresh session has expired")
    user = db.get(User, session.user_id)
    if not user or user.status != UserStatus.Active:
        session.status = SessionStatus.Revoked
        session.revoked_at = now
        session.revoked_reason = "Account unavailable"
        db.commit()
        raise HTTPException(status_code=401, detail="Account is not active")

    session.status = SessionStatus.Revoked
    session.revoked_at = now
    session.revoked_reason = "Rotated"
    tokens = issue_tokens(
        db,
        user,
        {
            **meta,
            "device_name": payload.device_name or session.device_name,
            "platform": payload.platform or session.platform,
        },
    )
    db.commit()
    return tokens


def logout(db: Session, user: User, payload: LogoutRequest) -> dict:
    now = utcnow()
    query = select(UserSession).where(UserSession.user_id == user.id, UserSession.status == SessionStatus.Active)
    if payload.refresh_token:
        query = query.where(UserSession.refresh_token_hash == token_hash(payload.refresh_token))
    for session in db.scalars(query).all():
        session.status = SessionStatus.Revoked
        session.revoked_at = now
        session.revoked_reason = "Logged out"
    db.commit()
    return {"message": "Signed out"}


def forgot_password(db: Session, payload: ForgotPasswordRequest) -> dict:
    user = db.scalar(select(User).where(User.email == payload.email))
    result: dict = {"message": "If the account exists, a reset link has been generated"}
    if user and user.status != UserStatus.Suspended:
        raw = new_opaque_token()
        db.add(
            PasswordResetToken(
                user_id=user.id,
                token_hash=token_hash(raw),
                expires_at=utcnow() + timedelta(minutes=RESET_TOKEN_EXPIRE_MINUTES),
            )
        )
        db.commit()
        # In development the token is returned directly instead of emailing it.
        result["reset_token"] = raw
    return result


def reset_password(db: Session, payload: ResetPasswordRequest) -> dict:
    record = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash(payload.token)))
    if not record or record.used_at or record.expires_at <= utcnow():
        raise HTTPException(status_code=400, detail="Reset token is invalid or expired")
    user = db.get(User, record.user_id)
    if not user or user.status == UserStatus.Suspended:
        raise HTTPException(status_code=400, detail="Account is unavailable")
    user.password_hash = hash_password(payload.new_password)
    record.used_at = utcnow()
    for session in db.scalars(
        select(UserSession).where(UserSession.user_id == user.id, UserSession.status == SessionStatus.Active)
    ).all():
        session.status = SessionStatus.Revoked
        session.revoked_at = utcnow()
        session.revoked_reason = "Password reset"
    db.commit()
    return {"message": "Password updated. Sign in with your new password."}


def create_invite(db: Session, payload: InviteCreate, inviter: User) -> dict:
    ensure_defaults(db)
    role = _role(db, payload.role)
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="A user with this email already exists")
    raw = new_opaque_token()
    invite = UserInvite(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        role_id=role.id,
        team_id=payload.team_id,
        invited_by=inviter.id,
        token_hash=token_hash(raw),
        status=InviteStatus.Pending,
        expires_at=utcnow() + timedelta(days=INVITE_EXPIRE_DAYS),
    )
    db.add(invite)
    db.flush()
    invited_user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(new_opaque_token()),
        status=UserStatus.Invited,
        team_id=payload.team_id,
    )
    db.add(invited_user)
    db.flush()
    db.add(UserRole(user_id=invited_user.id, role_id=role.id, assigned_by=inviter.id))
    db.commit()
    db.refresh(invite)
    return {"invite": invite, "invite_token": raw}


def accept_invite(db: Session, payload: AcceptInviteRequest, meta: dict) -> dict:
    invite = db.scalar(select(UserInvite).where(UserInvite.token_hash == token_hash(payload.token)))
    if not invite or invite.status != InviteStatus.Pending:
        raise HTTPException(status_code=400, detail="Invite is invalid or already used")
    if invite.expires_at <= utcnow():
        invite.status = InviteStatus.Expired
        db.commit()
        raise HTTPException(status_code=400, detail="Invite has expired")
    user = db.scalar(select(User).where(User.email == invite.email))
    if not user:
        user = User(
            email=invite.email,
            full_name=invite.full_name,
            phone=invite.phone,
            password_hash=hash_password(payload.password),
            status=UserStatus.Active,
            team_id=invite.team_id,
        )
        db.add(user)
        db.flush()
    else:
        user.password_hash = hash_password(payload.password)
        user.status = UserStatus.Active
        user.team_id = invite.team_id
    if payload.full_name:
        user.full_name = payload.full_name
    if payload.phone is not None:
        user.phone = payload.phone
    if not any(link.role_id == invite.role_id for link in user.role_links):
        db.add(UserRole(user_id=user.id, role_id=invite.role_id, assigned_by=invite.invited_by))
    invite.status = InviteStatus.Accepted
    invite.accepted_at = utcnow()
    user.last_login_at = utcnow()
    db.commit()
    db.refresh(user)
    tokens = issue_tokens(db, user, {**meta, "device_name": payload.device_name, "platform": payload.platform})
    db.commit()
    return tokens


def revoke_all_sessions(db: Session, user_id: str, reason: str = "Administrative action") -> None:
    for session in db.scalars(
        select(UserSession).where(UserSession.user_id == user_id, UserSession.status == SessionStatus.Active)
    ).all():
        session.status = SessionStatus.Revoked
        session.revoked_at = utcnow()
        session.revoked_reason = reason
