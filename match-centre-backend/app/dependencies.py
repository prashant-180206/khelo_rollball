"""Authentication and permission checks. Authorization is enforced here and in
the services, never only in the app."""
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminTournament, Assignment, Match, User
from app.utils.errors import ApiError, forbidden, not_found
from app.utils.jwt_handler import verify_token

security = HTTPBearer(auto_error=False)


def user_from_token(db: Session, token: str) -> User | None:
    claims = verify_token(token)
    user = db.get(User, int(claims["sub"])) if claims else None
    return user if user and user.is_active else None


def get_current_user(credentials: HTTPAuthorizationCredentials | None = Depends(security), db: Session = Depends(get_db)) -> User:
    user = user_from_token(db, credentials.credentials) if credentials else None
    if not user:
        raise ApiError(401, "token_expired", "Token missing or expired.")
    return user


def require_roles(*roles: str):
    def check(user: User = Depends(get_current_user)) -> User:
        if not user.role_names & set(roles):
            raise forbidden()
        return user
    return check


require_superuser = require_roles("superuser")
require_manager = require_roles("superuser", "admin")


def admin_tournament_ids(db: Session, user: User) -> list[str]:
    return list(db.scalars(select(AdminTournament.tournament_id).where(AdminTournament.user_id == user.id)))


def can_manage_tournament(db: Session, user: User, tournament_id: str) -> bool:
    if "superuser" in user.role_names:
        return True
    return "admin" in user.role_names and tournament_id in admin_tournament_ids(db, user)


def ensure_manage_tournament(db: Session, user: User, tournament_id: str) -> None:
    if not can_manage_tournament(db, user, tournament_id):
        raise forbidden("This tournament is outside your scope.")


def duties(db: Session, user: User, match_id: str) -> set[str]:
    return set(db.scalars(select(Assignment.duty).where(
        Assignment.match_id == match_id, Assignment.user_id == user.id, Assignment.removed_at.is_(None))))


def visible_matches(db: Session, user: User):
    """A select() of the matches this user may see."""
    query = select(Match)
    if "superuser" in user.role_names:
        return query
    mine = select(Assignment.match_id).where(Assignment.user_id == user.id, Assignment.removed_at.is_(None))
    if "admin" in user.role_names:
        return query.where(Match.tournament_id.in_(admin_tournament_ids(db, user)) | Match.id.in_(mine))
    return query.where(Match.id.in_(mine))


def get_match_for(db: Session, user: User, match_id: str) -> Match:
    match = db.scalars(visible_matches(db, user).where(Match.id == match_id)).unique().first()
    if not match:
        if db.get(Match, match_id):
            raise forbidden("This match is not assigned to you.")
        raise not_found("Match")
    return match
