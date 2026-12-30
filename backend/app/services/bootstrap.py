from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.dependencies import ROLE_PERMISSION_MAP
from app.models import AgeGroup, Permission, PermissionCode, Role, RolePermission, RulePreset, TimingPreset

PERMISSION_LABELS = {
    PermissionCode.TeamView: "View teams",
    PermissionCode.TeamManage: "Manage team profile",
    PermissionCode.RosterView: "View player roster",
    PermissionCode.PlayerRegister: "Register and edit players",
    PermissionCode.MatchView: "View matches",
    PermissionCode.TournamentManage: "Create and manage tournaments",
    PermissionCode.MatchSchedule: "Schedule fixtures and matches",
    PermissionCode.OfficialAssign: "Assign match officials",
    PermissionCode.ResultVerify: "Verify and lock results",
    PermissionCode.TeamApprove: "Approve team registrations",
    PermissionCode.RolesManage: "Manage roles and permissions",
    PermissionCode.CommitteeDesk: "Access committee desk",
}

ROLE_META = {
    "TeamAdmin": ("Team administrator", "Manages a team profile, roster and staff invites."),
    "Coach": ("Coach", "Manages roster readiness and match preparation."),
    "Player": ("Player", "Views team, roster and match information."),
    "MatchAdmin": ("Match administrator", "Schedules matches, assigns officials and runs match operations."),
    "Committee": ("Match handling committee", "Approves teams, manages roles and verifies results."),
}

PRESETS = [
    ("Senior", AgeGroup.Senior_Above17, 25, 10, 2, 60, "Senior open-age matches"),
    ("Junior", AgeGroup.Junior_Under17, 20, 10, 2, 60, "Under-17 matches"),
    ("SubJunior", AgeGroup.SubJunior_Under14, 15, 5, 2, 60, "Under-14 matches"),
    ("Mini", AgeGroup.Mini_Under11, 10, 5, 2, 60, "Under-11 matches"),
    ("Custom", AgeGroup.Senior_Above17, 25, 10, 2, 60, "Custom match rules"),
]


def ensure_defaults(db: Session) -> None:
    """Create reference roles, permissions and timing presets when missing."""
    permissions = {p.code: p for p in db.scalars(select(Permission)).all()}
    for code in PermissionCode:
        if code not in permissions:
            permission = Permission(code=code, label=PERMISSION_LABELS.get(code, code.value))
            db.add(permission)
            permissions[code] = permission
    db.flush()

    roles = {r.code.value: r for r in db.scalars(select(Role)).all()}
    for code in ("TeamAdmin", "Coach", "Player", "MatchAdmin", "Committee"):
        if code not in roles:
            name, description = ROLE_META[code]
            from app.models.enums import AccountRole

            role = Role(code=AccountRole(code), name=name, description=description)
            db.add(role)
            db.flush()
            for perm_code in ROLE_PERMISSION_MAP[code]:
                permission = permissions[PermissionCode(perm_code)]
                db.add(RolePermission(role_id=role.id, permission_id=permission.id))
            roles[role.code.value] = role

    existing_presets = {p.name.value for p in db.scalars(select(RulePreset)).all()}
    for name, age_group, half, half_time, timeouts, timeout_sec, note in PRESETS:
        preset_name = TimingPreset(name)
        if preset_name.value not in existing_presets:
            db.add(
                RulePreset(
                    name=preset_name,
                    age_group=age_group,
                    half_duration_min=half,
                    half_time_interval_min=half_time,
                    timeouts_per_half=timeouts,
                    timeout_duration_sec=timeout_sec,
                    note=note,
                )
            )
    db.commit()
