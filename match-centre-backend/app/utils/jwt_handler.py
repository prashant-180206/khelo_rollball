import hashlib
import secrets
import time

from jose import JWTError, jwt

from app.config import ACCESS_TOKEN_EXPIRE_SECONDS, ALGORITHM, SECRET_KEY


def create_token(data: dict, ttl: int = ACCESS_TOKEN_EXPIRE_SECONDS) -> str:
    now = int(time.time())
    return jwt.encode({**data, "iat": now, "exp": now + ttl}, SECRET_KEY, algorithm=ALGORITHM)


def verify_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        return None


def new_refresh_token() -> str:
    return secrets.token_urlsafe(32)


def token_hash(token: str) -> str:
    """Refresh tokens are stored hashed, so a leaked database cannot replay them."""
    return hashlib.sha256(token.encode()).hexdigest()
