from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import PermissionCode, User, UserStatus
from app.models.common import utcnow
from app.utils.security import decode_token

bearer = HTTPBearer(auto_error=False)

ROLE_PERMISSION_MAP: dict[str, list[str]] = {
    "TeamAdmin": [
        "TeamView",
        "TeamManage",
        "RosterView",
        "PlayerRegister",
        "MatchView",
    ],
    "Coach": ["TeamView", "RosterView", "PlayerRegister", "MatchView"],
    "Player": ["TeamView", "RosterView", "MatchView"],
    "MatchAdmin": [
        "MatchView",
        "TournamentManage",
        "MatchSchedule",
        "OfficialAssign",
    ],
    "Committee": [
        "TeamView",
        "RosterView",
        "MatchView",
        "TournamentManage",
        "MatchSchedule",
        "OfficialAssign",
        "ResultVerify",
        "TeamApprove",
        "RolesManage",
        "CommitteeDesk",
    ],
}


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    payload = decode_token(credentials.credentials, "access")
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")
    user = db.get(User, payload["sub"])
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    if user.status == UserStatus.Suspended:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is suspended")
    if user.status == UserStatus.Invited:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invite has not been accepted")
    return user


def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User | None:
    if not credentials:
        return None
    payload = decode_token(credentials.credentials, "access")
    if not payload:
        return None
    return db.get(User, payload["sub"])


def require_roles(*role_codes: str) -> Callable:
    normalized = {r.lower() for r in role_codes}

    def dependency(user: User = Depends(get_current_user)) -> User:
        if not any(role.code.value.lower() in normalized for role in user.roles):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient role")
        return user

    return dependency


def _norm_permission(code: str) -> str:
    return code.lower().replace("_", "").replace(".", "").replace("-", "").replace(" ", "")


def _user_permission_codes(user: User) -> set[str]:
    codes: set[str] = set()
    for role in user.roles:
        codes.update(_norm_permission(p.code.value) for p in role.permissions)
        codes.update(_norm_permission(c) for c in ROLE_PERMISSION_MAP.get(role.code.value, []))
    return codes


def require_permission(permission: str | PermissionCode) -> Callable:
    wanted = permission.value if isinstance(permission, PermissionCode) else permission

    def dependency(user: User = Depends(get_current_user)) -> User:
        codes = _user_permission_codes(user)
        if _norm_permission(wanted) not in codes:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing permission: {wanted}",
            )
        return user

    return dependency


def require_any_permission(*permissions: str | PermissionCode) -> Callable:
    wanted = [p.value if isinstance(p, PermissionCode) else p for p in permissions]
    wanted_norm = {_norm_permission(p) for p in wanted}

    def dependency(user: User = Depends(get_current_user)) -> User:
        codes = _user_permission_codes(user)
        if not (codes & wanted_norm):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing one of permissions: {', '.join(sorted(wanted))}",
            )
        return user

    return dependency


def request_meta(request: Request) -> dict:
    return {
        "ip_address": request.client.host if request.client else "",
        "user_agent": (request.headers.get("user-agent") or "")[:250],
    }
