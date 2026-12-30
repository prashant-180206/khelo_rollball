from __future__ import annotations

from pydantic import Field

from app.models.enums import AccountRole, AgeGroup, MatchCategory, TeamApprovalStatus, TeamDecision, UserStatus
from app.schemas.auth import BaseSchema


class RoleCreate(BaseSchema):
    code: AccountRole
    name: str
    description: str = ""
    permissions: list[str] = Field(default_factory=list)


class RoleUpdate(BaseSchema):
    name: str | None = None
    description: str | None = None
    permissions: list[str] | None = None


class RolePermissionsUpdate(BaseSchema):
    permissions: list[str] = Field(default_factory=list)


class RoleAssignRequest(BaseSchema):
    role_id: str | None = None
    role: AccountRole | None = None


class UserCreate(BaseSchema):
    email: str
    full_name: str
    phone: str = ""
    password: str = Field(min_length=4)
    status: UserStatus = UserStatus.Active
    team_id: str | None = None
    roles: list[AccountRole] = Field(default_factory=list)


class UserUpdate(BaseSchema):
    full_name: str | None = None
    phone: str | None = None
    email: str | None = None
    status: UserStatus | None = None
    team_id: str | None = None


class InviteCreate(BaseSchema):
    email: str
    full_name: str
    phone: str = ""
    role: AccountRole
    team_id: str | None = None


class TeamReviewCreate(BaseSchema):
    decision: TeamDecision
    note: str = ""


class TeamCreate(BaseSchema):
    name: str
    short_code: str
    color_hex: str = "#2563eb"
    city: str = ""
    state: str = ""
    home_venue: str = ""
    category: MatchCategory = MatchCategory.Men
    age_group: AgeGroup = AgeGroup.Senior_Above17
    contact_email: str = ""
    contact_phone: str = ""
    approval_status: TeamApprovalStatus = TeamApprovalStatus.Pending
    committee_note: str | None = None
    coach_name: str = "Not appointed yet"
    manager_name: str = ""


class TeamUpdate(BaseSchema):
    name: str | None = None
    short_code: str | None = None
    color_hex: str | None = None
    city: str | None = None
    state: str | None = None
    home_venue: str | None = None
    category: MatchCategory | None = None
    age_group: AgeGroup | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    approval_status: TeamApprovalStatus | None = None
    committee_note: str | None = None
    coach_name: str | None = None
    manager_name: str | None = None
    is_active: bool | None = None


class PlayerCreate(BaseSchema):
    jersey_no: str
    full_name: str
    display_name: str = ""
    position: str = "AllRounder"
    date_of_birth: str | None = None
    phone: str = ""
    email: str = ""
    guardian_name: str = ""
    guardian_phone: str = ""
    status: str = "Active"
    is_captain: bool = False
    is_active: bool = True
    notes: str = ""


class PlayerUpdate(BaseSchema):
    jersey_no: str | None = None
    full_name: str | None = None
    display_name: str | None = None
    position: str | None = None
    date_of_birth: str | None = None
    phone: str | None = None
    email: str | None = None
    guardian_name: str | None = None
    guardian_phone: str | None = None
    status: str | None = None
    is_captain: bool | None = None
    is_active: bool | None = None
    notes: str | None = None
