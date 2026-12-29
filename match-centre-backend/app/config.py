"""Settings come from the environment (or a local .env); no secrets in code."""
import os
import secrets
import warnings

from dotenv import load_dotenv

load_dotenv()

APP_ENV = os.getenv("APP_ENV", "dev")
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./rollball.db")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_SECONDS = int(os.getenv("ACCESS_TTL_S") or int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "15")) * 60)
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", "7"))
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:8081").split(",") if o.strip()]
ALLOW_ADMIN_SCORING = os.getenv("ALLOW_ADMIN_SCORING", "false").lower() == "true"

SECRET_KEY = os.getenv("SECRET_KEY", "")
if not SECRET_KEY:
    if APP_ENV == "production":
        raise RuntimeError("SECRET_KEY must be set in production.")
    SECRET_KEY = secrets.token_urlsafe(48)
    warnings.warn("SECRET_KEY not set: using a random one for this run.")
