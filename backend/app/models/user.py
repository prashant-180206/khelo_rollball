from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import Timestamps, UUIDPrimaryKey, enum_col, new_id, utcnow
from app.models.enums import (
    AccountRole,
    InviteStatus,
    PermissionCode,
    SessionStatus,
    TeamDecision,
    UserStatus,
)


class Role(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "roles"

    code = enum_col(AccountRole, nullable=False, unique=True)
    name = Column(String(120), nullable=False)
    description = Column(Text, nullable=False, default="")

    user_roles = relationship("UserRole", back_populates="role", cascade="all, delete-orphan")
    role_permissions = relationship(
        "RolePermission", back_populates="role", cascade="all, delete-orphan", lazy="selectin"
    )
    invites = relationship("UserInvite", back_populates="role")

    @property
    def permissions(self) -> list["Permission"]:
        return [link.permission for link in self.role_permissions]


class Permission(Base, UUIDPrimaryKey):
    __tablename__ = "permissions"

    code = enum_col(PermissionCode, nullable=False, unique=True)
    label = Column(String(190), nullable=False)

    role_permissions = relationship("RolePermission", back_populates="permission", cascade="all, delete-orphan")


class RolePermission(Base):
    __tablename__ = "role_permissions"

    role_id = Column(String(36), ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True)
    permission_id = Column(String(36), ForeignKey("permissions.id", ondelete="CASCADE"), primary_key=True)

    role = relationship("Role", back_populates="role_permissions")
    permission = relationship("Permission", back_populates="role_permissions", lazy="joined")


class User(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "users"

    email = Column(String(190), nullable=False, unique=True, index=True)
    phone = Column(String(40), nullable=False, default="")
    full_name = Column(String(190), nullable=False)
    password_hash = Column(String(255), nullable=False)
    status = enum_col(UserStatus, nullable=False, default=UserStatus.Active, index=True)
    team_id = Column(String(36), ForeignKey("teams.id", ondelete="SET NULL"), nullable=True, index=True)
    last_login_at = Column(DateTime, nullable=True)
    joined_on = Column(DateTime, nullable=False, default=utcnow)

    team = relationship("Team", back_populates="users")
    role_links = relationship(
        "UserRole",
        foreign_keys="UserRole.user_id",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    sessions = relationship("UserSession", back_populates="user", cascade="all, delete-orphan")
    reset_tokens = relationship("PasswordResetToken", back_populates="user", cascade="all, delete-orphan")
    login_attempts = relationship("LoginAttempt", back_populates="user", foreign_keys="LoginAttempt.user_id")

    @property
    def roles(self) -> list[Role]:
        return [link.role for link in self.role_links if link.role is not None]

    @property
    def role_names(self) -> set[AccountRole]:
        return {role.code for role in self.roles}

    @property
    def primary_role(self) -> Role | None:
        return self.roles[0] if self.roles else None


class UserRole(Base):
    __tablename__ = "user_roles"

    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    role_id = Column(String(36), ForeignKey("roles.id", ondelete="CASCADE"), primary_key=True)
    assigned_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    assigned_at = Column(DateTime, nullable=False, default=utcnow)

    user = relationship("User", foreign_keys=[user_id], back_populates="role_links")
    role = relationship("Role", back_populates="user_roles", lazy="joined")


class UserInvite(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "user_invites"

    email = Column(String(190), nullable=False, index=True)
    full_name = Column(String(190), nullable=False)
    phone = Column(String(40), nullable=False, default="")
    role_id = Column(String(36), ForeignKey("roles.id"), nullable=False)
    team_id = Column(String(36), ForeignKey("teams.id", ondelete="SET NULL"), nullable=True)
    invited_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    token_hash = Column(String(128), nullable=False, unique=True)
    status = enum_col(InviteStatus, nullable=False, default=InviteStatus.Pending)
    expires_at = Column(DateTime, nullable=False)
    accepted_at = Column(DateTime, nullable=True)

    role = relationship("Role", back_populates="invites", lazy="joined")
    team = relationship("Team", lazy="joined")
    inviter = relationship("User", foreign_keys=[invited_by])


class TeamReview(Base):
    __tablename__ = "team_reviews"

    id = Column(String(36), primary_key=True, default=new_id)
    team_id = Column(String(36), ForeignKey("teams.id", ondelete="CASCADE"), nullable=False, index=True)
    reviewer_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    decision = enum_col(TeamDecision, nullable=False)
    note = Column(Text, nullable=False, default="")
    reviewed_at = Column(DateTime, nullable=False, default=utcnow)

    team = relationship("Team", back_populates="reviews")
    reviewer = relationship("User", lazy="joined")


class UserSession(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "user_sessions"

    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    refresh_token_hash = Column(String(128), nullable=False, unique=True, index=True)
    device_name = Column(String(190), nullable=False, default="")
    platform = Column(String(80), nullable=False, default="")
    ip_address = Column(String(64), nullable=False, default="")
    user_agent = Column(String(255), nullable=False, default="")
    status = enum_col(SessionStatus, nullable=False, default=SessionStatus.Active)
    last_used_at = Column(DateTime, nullable=False, default=utcnow)
    expires_at = Column(DateTime, nullable=False)
    revoked_at = Column(DateTime, nullable=True)
    revoked_reason = Column(String(190), nullable=True)

    user = relationship("User", back_populates="sessions")


class PasswordResetToken(Base, UUIDPrimaryKey):
    __tablename__ = "password_reset_tokens"

    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(128), nullable=False, unique=True, index=True)
    expires_at = Column(DateTime, nullable=False)
    used_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=utcnow)

    user = relationship("User", back_populates="reset_tokens")


class LoginAttempt(Base, UUIDPrimaryKey):
    __tablename__ = "login_attempts"

    email = Column(String(190), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    success = Column(Boolean, nullable=False, default=False)
    ip_address = Column(String(64), nullable=False, default="")
    user_agent = Column(String(255), nullable=False, default="")
    attempted_at = Column(DateTime, nullable=False, default=utcnow)

    user = relationship("User", back_populates="login_attempts", foreign_keys=[user_id])
