from datetime import timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import ACCESS_TOKEN_EXPIRE_SECONDS, REFRESH_TOKEN_EXPIRE_DAYS
from app.models import RefreshToken, User
from app.models.common import utcnow
from app.utils.errors import ApiError
from app.utils.hashing import hash_password, verify_password
from app.utils.jwt_handler import create_token, new_refresh_token, token_hash

_DUMMY = hash_password("unused-timing-equaliser")


def issue(db: Session, user: User) -> dict:
    refresh = new_refresh_token()
    db.add(RefreshToken(token_hash=token_hash(refresh), user_id=user.id,
                        expires_at=utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)))
    db.commit()
    return {"accessToken": create_token({"sub": str(user.id), "role": user.role}),
            "refreshToken": refresh, "expiresIn": ACCESS_TOKEN_EXPIRE_SECONDS}


def login(db: Session, email: str, password: str) -> tuple[dict, User]:
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    # always run one hash check, so response time does not reveal which emails exist
    ok = verify_password(password, user.password_hash if user else _DUMMY)
    if not user or not ok or not user.is_active:
        raise ApiError(401, "bad_credentials", "Wrong email or password.")
    return issue(db, user), user


def refresh(db: Session, token: str) -> dict:
    """Rotate: the old refresh token stops working as soon as a new one is issued."""
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == token_hash(token)))
    user = db.get(User, row.user_id) if row else None
    if not row or row.revoked_at or row.expires_at < utcnow() or not user or not user.is_active:
        raise ApiError(401, "refresh_expired", "Refresh token expired.")
    claimed = db.execute(update(RefreshToken).where(RefreshToken.id == row.id, RefreshToken.revoked_at.is_(None))
                         .values(revoked_at=utcnow()))
    if claimed.rowcount != 1:
        raise ApiError(401, "refresh_expired", "Refresh token expired.")
    return issue(db, user)


def logout(db: Session, token: str) -> None:
    db.execute(update(RefreshToken).where(RefreshToken.token_hash == token_hash(token), RefreshToken.revoked_at.is_(None))
               .values(revoked_at=utcnow()))
    db.commit()


def revoke_all(db: Session, user_id: int) -> None:
    db.execute(update(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
               .values(revoked_at=utcnow()))
