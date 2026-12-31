from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import (
    _user_permission_codes,
    get_current_user,
    require_permission,
)
from app.models import (
    AccountRole,
    InviteStatus,
    Permission,
    PermissionCode,
    Role,
    RolePermission,
    Team,
    User,
    UserInvite,
    UserRole,
    UserStatus,
)
from app.models.common import utcnow
from app.schemas import InviteCreate, RoleAssignRequest, RoleCreate, RolePermissionsUpdate, RoleUpdate, UserCreate, UserUpdate
from app.services import auth_service
from app.services.bootstrap import ensure_defaults
from app.utils.security import hash_password
from app.utils.serializers import invite_out, permission_out, role_out, user_out

router = APIRouter(tags=["users-roles"])


# ── Roles & permissions ────────────────────────────────────────────────────

@router.get("/permissions", operation_id="listPermissions")
def list_permissions(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    perms = db.scalars(select(Permission).order_by(Permission.code)).all()
    return {"permissions": [permission_out(p) for p in perms]}


@router.get("/roles", operation_id="listRoles")
def list_roles(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ensure_defaults(db)
    roles = db.scalars(select(Role).order_by(Role.code)).all()
    return {"roles": [role_out(r) for r in roles]}


@router.post("/roles", status_code=status.HTTP_201_CREATED, operation_id="createRole")
def create_role(
    payload: RoleCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    if db.scalar(select(Role).where(Role.code == payload.code)):
        raise HTTPException(status_code=409, detail="Role already exists")
    role = Role(code=payload.code, name=payload.name, description=payload.description)
    db.add(role)
    db.flush()
    for raw in payload.permissions:
        try:
            code = PermissionCode(raw)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=f"Unknown permission: {raw}") from exc
        perm = db.scalar(select(Permission).where(Permission.code == code))
        if perm:
            db.add(RolePermission(role_id=role.id, permission_id=perm.id))
    db.commit()
    db.refresh(role)
    return role_out(role)


@router.patch("/roles/{role_id}", operation_id="updateRole")
def update_role(
    role_id: str,
    payload: RoleUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    role = db.get(Role, role_id)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if payload.name is not None:
        role.name = payload.name
    if payload.description is not None:
        role.description = payload.description
    if payload.permissions is not None:
        _set_role_permissions(db, role, payload.permissions)
    db.commit()
    db.refresh(role)
    return role_out(role)


@router.put("/roles/{role_id}/permissions", operation_id="setRolePermissions")
def set_role_permissions(
    role_id: str,
    payload: RolePermissionsUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    role = db.get(Role, role_id)
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    _set_role_permissions(db, role, payload.permissions)
    db.commit()
    db.refresh(role)
    return role_out(role)


def _set_role_permissions(db: Session, role: Role, raw_permissions: list[str]) -> None:
    wanted = []
    for raw in raw_permissions:
        try:
            wanted.append(PermissionCode(raw))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=f"Unknown permission: {raw}") from exc
    permissions = db.scalars(select(Permission).where(Permission.code.in_(wanted))).all()
    existing = {link.permission_id: link for link in role.role_permissions}
    wanted_ids = {p.id for p in permissions}
    for pid, link in existing.items():
        if pid not in wanted_ids:
            db.delete(link)
    for p in permissions:
        if p.id not in existing:
            db.add(RolePermission(role_id=role.id, permission_id=p.id))


# ── Users ─────────────────────────────────────────────────────────────────

@router.get("/users", operation_id="listUsers")
def list_users(
    q: str | None = None,
    role: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    team_id: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(User).order_by(User.created_at.desc(), User.id)
    if q:
        needle = f"%{q.lower()}%"
        stmt = stmt.where(or_(User.email.ilike(needle), User.full_name.ilike(needle), User.phone.ilike(needle)))
    if status_filter:
        try:
            stmt = stmt.where(User.status == UserStatus(status_filter))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid user status") from exc
    if team_id:
        stmt = stmt.where(User.team_id == team_id)
    if role:
        try:
            wanted = AccountRole(role)
        except ValueError:
            wanted = role
        stmt = stmt.where(User.role_links.any(UserRole.role.has(Role.code == wanted)))
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery())) or 0
    users = db.scalars(stmt.offset(offset).limit(limit)).all()
    return {"users": [user_out(u) for u in users], "total": total}


@router.post("/users", status_code=status.HTTP_201_CREATED, operation_id="createUser")
def create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    ensure_defaults(db)
    email = payload.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=409, detail="Email already exists")
    if payload.team_id and not db.get(Team, payload.team_id):
        raise HTTPException(status_code=404, detail="Team not found")
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        status=payload.status,
        team_id=payload.team_id,
    )
    db.add(user)
    db.flush()
    for code in payload.roles:
        role = db.scalar(select(Role).where(Role.code == code))
        if role:
            db.add(UserRole(user_id=user.id, role_id=role.id, assigned_by=actor.id))
    db.commit()
    db.refresh(user)
    return user_out(user)


@router.get("/users/{user_id}", operation_id="getUser")
def get_user(
    user_id: str,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user_out(user)


@router.patch("/users/{user_id}", operation_id="updateUser")
def update_user(
    user_id: str,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if payload.email is not None:
        email = payload.email.strip().lower()
        clash = db.scalar(select(User).where(User.email == email, User.id != user.id))
        if clash:
            raise HTTPException(status_code=409, detail="Email already exists")
        user.email = email
    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone
    if payload.team_id is not None:
        if payload.team_id and not db.get(Team, payload.team_id):
            raise HTTPException(status_code=404, detail="Team not found")
        user.team_id = payload.team_id or None
    if payload.status is not None:
        user.status = payload.status
        if payload.status == UserStatus.Suspended:
            auth_service.revoke_all_sessions(db, user.id, "Account suspended")
    db.commit()
    db.refresh(user)
    return user_out(user)


@router.post("/users/{user_id}/roles", operation_id="assignRole")
def assign_role(
    user_id: str,
    payload: RoleAssignRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    role = None
    if payload.role_id:
        role = db.get(Role, payload.role_id)
    elif payload.role is not None:
        role = db.scalar(select(Role).where(Role.code == payload.role))
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    if not any(link.role_id == role.id for link in user.role_links):
        db.add(UserRole(user_id=user.id, role_id=role.id, assigned_by=actor.id))
        db.commit()
    db.refresh(user)
    return user_out(user)


@router.delete("/users/{user_id}/roles/{role_id}", operation_id="removeRole")
def remove_role(
    user_id: str,
    role_id: str,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    link = next((l for l in user.role_links if l.role_id == role_id), None)
    if not link:
        raise HTTPException(status_code=404, detail="Role assignment not found")
    if len(user.role_links) <= 1:
        raise HTTPException(status_code=409, detail="A user must keep at least one role")
    if user.id == actor.id and link.role and link.role.code == AccountRole.TeamAdmin and len(user.role_links) <= 1:
        raise HTTPException(status_code=409, detail="Cannot remove your last role")
    db.delete(link)
    db.commit()
    db.refresh(user)
    return user_out(user)


@router.post("/users/{user_id}/suspend", operation_id="suspendUser")
def suspend_user(
    user_id: str,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == actor.id:
        raise HTTPException(status_code=409, detail="You cannot suspend your own account")
    user.status = UserStatus.Suspended
    auth_service.revoke_all_sessions(db, user.id, "Account suspended")
    db.commit()
    db.refresh(user)
    return user_out(user)


@router.post("/users/{user_id}/activate", operation_id="activateUser")
def activate_user(
    user_id: str,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission(PermissionCode.RolesManage)),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    user.status = UserStatus.Active
    db.commit()
    db.refresh(user)
    return user_out(user)


# ── Invites ───────────────────────────────────────────────────────────────

def _can_manage_invites(user: User) -> tuple[bool, bool]:
    """Returns (can_manage_all, can_manage_team)."""
    codes = _user_permission_codes(user)
    can_all = "rolesmanage" in codes or "committeedesk" in codes
    can_team = can_all or "teammanage" in codes or any(
        role.code in (AccountRole.TeamAdmin, AccountRole.MatchAdmin) for role in user.roles
    )
    return can_all, can_team


@router.get("/invites", operation_id="listInvites")
def list_invites(
    team_id: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    can_all, can_team = _can_manage_invites(user)
    if not can_team:
        raise HTTPException(status_code=403, detail="Not allowed to view invites")
    stmt = select(UserInvite).order_by(UserInvite.created_at.desc())
    if not can_all:
        stmt = stmt.where(UserInvite.team_id == user.team_id)
    elif team_id:
        stmt = stmt.where(UserInvite.team_id == team_id)
    if status_filter:
        try:
            stmt = stmt.where(UserInvite.status == InviteStatus(status_filter))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid invite status") from exc
    return {"invites": [invite_out(i) for i in db.scalars(stmt).all()]}


@router.post("/invites", status_code=status.HTTP_201_CREATED, operation_id="createInvite")
def create_invite(
    payload: InviteCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    can_all, can_team = _can_manage_invites(user)
    if not can_team:
        raise HTTPException(status_code=403, detail="Not allowed to create invites")
    if not can_all:
        if payload.team_id and payload.team_id != user.team_id:
            raise HTTPException(status_code=403, detail="You can only invite users to your own team")
        payload.team_id = payload.team_id or user.team_id
        if payload.role in (AccountRole.Committee, AccountRole.MatchAdmin):
            raise HTTPException(status_code=403, detail="Only the committee can invite administrative roles")
    result = auth_service.create_invite(db, payload, user)
    return {"invite": invite_out(result["invite"]), "invite_token": result["invite_token"]}


@router.post("/invites/{invite_id}/revoke", operation_id="revokeInvite")
def revoke_invite(
    invite_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    invite = db.get(UserInvite, invite_id)
    if not invite:
        raise HTTPException(status_code=404, detail="Invite not found")
    can_all, can_team = _can_manage_invites(user)
    if not can_all and (not can_team or invite.team_id != user.team_id):
        raise HTTPException(status_code=403, detail="Not allowed to revoke this invite")
    if invite.status != InviteStatus.Pending:
        raise HTTPException(status_code=409, detail="Only pending invites can be revoked")
    invite.status = InviteStatus.Revoked
    db.commit()
    db.refresh(invite)
    return invite_out(invite)
