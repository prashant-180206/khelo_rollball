from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import APP_ENV, CORS_ORIGINS
from app.database import SessionLocal
from app.routers import access, auth, competitions, dashboard, matches, teams, tournaments
from app.services.bootstrap import ensure_defaults


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db = SessionLocal()
    try:
        ensure_defaults(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Khelo Roll Ball API",
    version="0.1.0",
    description="FastAPI backend for the Khelo Roll Ball match management application.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS if APP_ENV != "production" else CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

API_PREFIX = "/api/v1"
app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(access.router, prefix=API_PREFIX)
app.include_router(teams.router, prefix=API_PREFIX)
app.include_router(competitions.router, prefix=API_PREFIX)
app.include_router(tournaments.router, prefix=API_PREFIX)
app.include_router(matches.router, prefix=API_PREFIX)
app.include_router(dashboard.router, prefix=API_PREFIX)


@app.get("/", operation_id="root")
def root():
    return {
        "name": "Khelo Roll Ball API",
        "version": "0.1.0",
        "docs": "/docs",
        "health": "/health",
        "api": API_PREFIX,
    }


@app.get("/health", operation_id="health")
def health():
    return {"status": "ok"}


def run() -> None:
    import uvicorn

    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=APP_ENV != "production")
