from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import _user_permission_codes, get_current_user
from app.models import (
    AccountRole,
    AgeGroup,
    EventStatus,
    EventType,
    Match,
    MatchCategory,
    MatchStage,
    MatchStatus,
    Permission,
    Player,
    Role,
    RulePreset,
    Scoresheet,
    ScoresheetStatus,
    Team,
    TeamApprovalStatus,
    TeamReview,
    Tournament,
    TournamentFormat,
    TournamentStatus,
    User,
    UserStatus,
    Venue,
)
from app.models.common import utcnow
from app.utils.serializers import (
    match_out,
    permission_out,
    player_out,
    role_out,
    rule_preset_out,
    team_out,
    tournament_out,
    user_out,
    venue_out,
)

router = APIRouter(tags=["dashboard"])


def _count(db: Session, model, *conditions) -> int:
    stmt = select(func.count()).select_from(model)
    if conditions:
        stmt = stmt.where(*conditions)
    return int(db.scalar(stmt) or 0)


@router.get("/dashboard", operation_id="dashboard")
def dashboard(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    today = utcnow().date()
    week_ahead = today + timedelta(days=7)
    team_scoped = user.team_id and not any(
        role.code in (AccountRole.Committee, AccountRole.MatchAdmin) for role in user.roles
    )

    team_query = select(Team).where(Team.is_active.is_(True))
    if team_scoped:
        team_query = team_query.where(Team.id == user.team_id)
    teams = db.scalars(team_query).all()

    match_query = select(Match).where(Match.status != MatchStatus.Abandoned)
    if team_scoped:
        from app.models import MatchParticipant

        match_ids = [m_id for (m_id,) in db.execute(select(MatchParticipant.match_id).where(MatchParticipant.team_id == user.team_id)).all()]
        match_query = match_query.where(Match.id.in_(match_ids)) if match_ids else match_query.where(Match.id == "__none__")
    all_matches = db.scalars(match_query).all()
    upcoming = sorted(
        [
            m
            for m in all_matches
            if m.status in (MatchStatus.Scheduled, MatchStatus.Setup)
            and (m.scheduled_date is None or m.scheduled_date >= today)
        ],
        key=lambda m: (m.scheduled_date or today, m.start_time or utcnow().time(), m.match_no),
    )[:10]
    live = [m for m in all_matches if m.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime)]
    completed = [m for m in all_matches if m.status == MatchStatus.Completed]
    recent = sorted(completed, key=lambda m: m.updated_at or m.created_at, reverse=True)[:10]

    players_count = 0
    if team_scoped:
        players_count = _count(db, Player, Player.team_id == user.team_id, Player.is_active.is_(True))
    else:
        players_count = _count(db, Player, Player.is_active.is_(True))

    return {
        "generated_at": utcnow().isoformat(),
        "role": user.primary_role.code.value if user.primary_role else None,
        "team": team_out(user.team, include_players=False) if user.team else None,
        "stats": {
            "teams": len(teams),
            "approved_teams": sum(1 for t in teams if t.approval_status == TeamApprovalStatus.Approved),
            "pending_teams": sum(1 for t in teams if t.approval_status == TeamApprovalStatus.Pending),
            "players": players_count,
            "tournaments": _count(db, Tournament),
            "active_tournaments": _count(db, Tournament, Tournament.status == TournamentStatus.Active),
            "matches": len(all_matches),
            "matches_today": sum(1 for m in all_matches if m.scheduled_date == today),
            "live_matches": len(live),
            "upcoming_matches": len(upcoming),
            "completed_matches": len(completed),
            "results_awaiting_verification": _count(
                db,
                Scoresheet,
                Scoresheet.status != ScoresheetStatus.VerifiedLocked,
            )
            if not team_scoped
            else 0,
            "users": _count(db, User, User.status == UserStatus.Active) if not team_scoped else 0,
            "venues": _count(db, Venue) if not team_scoped else 0,
        },
        "upcoming_matches": [match_out(m) for m in upcoming],
        "live_matches": [match_out(m) for m in live],
        "recent_results": [match_out(m) for m in recent],
        "teams": [team_out(t, include_reviews=False) for t in teams[:20]],
        "team": team_out(user.team, include_players=True) if user.team else None,
    }


@router.get("/committee", operation_id="committeeDesk")
def committee_desk(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    codes = _user_permission_codes(user)
    if not (codes & {"committeedesk", "teamapprove", "resultverify", "rolesmanage"}):
        from fastapi import HTTPException

        raise HTTPException(status_code=403, detail="Committee access required")
    teams = db.scalars(select(Team).order_by(Team.created_at.desc())).all()
    pending_teams = [t for t in teams if t.approval_status == TeamApprovalStatus.Pending]
    completed_matches = db.scalars(
        select(Match).where(Match.status == MatchStatus.Completed).order_by(Match.updated_at.desc())
    ).all()
    awaiting_verification = []
    for m in completed_matches:
        if not m.scoresheet:
            # A completed match without a scoresheet still needs committee attention.
            awaiting_verification.append(m)
        elif m.scoresheet.status != ScoresheetStatus.VerifiedLocked:
            awaiting_verification.append(m)
    reviews = db.scalars(
        select(TeamReview).order_by(TeamReview.reviewed_at.desc()).limit(25)
    ).all()
    return {
        "stats": {
            "total_teams": len(teams),
            "approved_teams": sum(1 for t in teams if t.approval_status == TeamApprovalStatus.Approved),
            "pending_teams": len(pending_teams),
            "changes_requested": sum(1 for t in teams if t.approval_status == TeamApprovalStatus.ChangesRequested),
            "total_users": _count(db, User),
            "active_users": _count(db, User, User.status == UserStatus.Active),
            "suspended_users": _count(db, User, User.status == UserStatus.Suspended),
            "invited_users": _count(db, User, User.status == UserStatus.Invited),
            "awaiting_verification": len(awaiting_verification),
            "verified_results": _count(db, Scoresheet, Scoresheet.status == ScoresheetStatus.VerifiedLocked),
        },
        "pending_teams": [team_out(t, include_players=True) for t in pending_teams],
        "teams": [team_out(t) for t in teams],
        "awaiting_verification": [match_out(m, detail=True) for m in awaiting_verification[:25]],
        "recent_reviews": [
            {
                "id": r.id,
                "team_id": r.team_id,
                "team_name": r.team.name if r.team else "",
                "reviewer_id": r.reviewer_id,
                "reviewer_name": r.reviewer.full_name if r.reviewer else "",
                "decision": r.decision.value,
                "note": r.note,
                "reviewed_at": r.reviewed_at.isoformat() if r.reviewed_at else None,
            }
            for r in reviews
        ],
    }


@router.get("/search", operation_id="globalSearch")
def global_search(
    q: str = Query(min_length=1),
    limit: int = Query(default=10, le=50),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    needle = f"%{q.strip().lower()}%"
    teams = db.scalars(
        select(Team).where(or_(Team.name.ilike(needle), Team.short_code.ilike(needle), Team.city.ilike(needle))).limit(limit)
    ).all()
    players = db.scalars(
        select(Player).where(
            or_(Player.full_name.ilike(needle), Player.display_name.ilike(needle), Player.jersey_no.ilike(needle))
        ).limit(limit)
    ).all()
    matches = db.scalars(
        select(Match).where(or_(Match.match_code.ilike(needle), Match.match_no.ilike(needle))).limit(limit)
    ).all()
    tournaments = db.scalars(select(Tournament).where(Tournament.name.ilike(needle)).limit(limit)).all()
    venues = db.scalars(
        select(Venue).where(or_(Venue.name.ilike(needle), Venue.city.ilike(needle))).limit(limit)
    ).all()
    users = []
    if not user.team_id or _user_permission_codes(user) & {"rolesmanage", "committeedesk"}:
        users = db.scalars(
            select(User).where(or_(User.full_name.ilike(needle), User.email.ilike(needle))).limit(limit)
        ).all()
    return {
        "query": q,
        "teams": [team_out(t, include_players=False) for t in teams],
        "players": [{**player_out(p), "team_name": p.team.name if p.team else ""} for p in players],
        "matches": [match_out(m) for m in matches],
        "tournaments": [tournament_out(t) for t in tournaments],
        "venues": [venue_out(v) for v in venues],
        "users": [user_out(u) for u in users],
    }


@router.get("/lookups", operation_id="lookups")
def lookups(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    roles = db.scalars(select(Role).order_by(Role.code)).all()
    permissions = db.scalars(select(Permission).order_by(Permission.code)).all()
    presets = db.scalars(select(RulePreset).order_by(RulePreset.name)).all()
    venues = db.scalars(select(Venue).order_by(Venue.name)).all()
    teams = db.scalars(select(Team).where(Team.is_active.is_(True)).order_by(Team.name)).all()
    competitions = db.scalars(select(Tournament).order_by(Tournament.created_at.desc()).limit(100)).all()
    return {
        "enums": {
            "categories": [e.value for e in MatchCategory],
            "age_groups": [e.value for e in AgeGroup],
            "stages": [e.value for e in MatchStage],
            "match_statuses": [e.value for e in MatchStatus],
            "tournament_formats": [e.value for e in TournamentFormat],
            "tournament_statuses": [e.value for e in TournamentStatus],
            "team_approval_statuses": [e.value for e in TeamApprovalStatus],
            "account_roles": [e.value for e in AccountRole],
            "event_types": [e.value for e in EventType],
            "scoresheet_statuses": [e.value for e in ScoresheetStatus],
        },
        "roles": [role_out(r) for r in roles],
        "permissions": [permission_out(p) for p in permissions],
        "rule_presets": [rule_preset_out(p) for p in presets],
        "venues": [venue_out(v) for v in venues],
        "teams": [team_out(t, include_players=False, include_reviews=False) for t in teams],
        "tournaments": [tournament_out(t) for t in competitions],
    }
