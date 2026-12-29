import logging
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from starlette.exceptions import HTTPException

from app.config import CORS_ORIGINS
from app.database import engine
from app.routers import auth_router, match_router, team_router, tournament_router, user_router, ws_router
from app.utils.errors import ApiError

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
log = logging.getLogger("rollball")

app = FastAPI(title="Roll Ball Match Centre API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])


@app.middleware("http")
async def request_log(request: Request, call_next):
    rid, started = uuid.uuid4().hex[:12], time.perf_counter()
    request.state.rid = rid
    try:
        response = await call_next(request)
    except Exception:
        log.exception("rid=%s unhandled error on %s %s", rid, request.method, request.url.path)
        response = JSONResponse({"message": "Server error.", "code": "server_error", "requestId": rid}, 500)
    response.headers["X-Request-ID"] = rid
    log.info("rid=%s %s %s -> %s %.0fms", rid, request.method, request.url.path, response.status_code,
             (time.perf_counter() - started) * 1000)
    return response


@app.exception_handler(ApiError)
async def api_error(_: Request, e: ApiError):
    return JSONResponse({"message": e.message, "code": e.code}, e.status)


@app.exception_handler(RequestValidationError)
async def validation_error(_: Request, e: RequestValidationError):
    details = [{"field": ".".join(str(p) for p in x["loc"][1:]), "message": x["msg"]} for x in e.errors()]
    return JSONResponse({"message": "Check the highlighted fields.", "code": "invalid", "details": details}, 422)


@app.exception_handler(HTTPException)
async def http_error(_: Request, e: HTTPException):
    return JSONResponse({"message": str(e.detail), "code": "http_error"}, e.status_code)


@app.get("/health", tags=["Health"])
@app.get("/api/v1/health", tags=["Health"])
def health():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
    return {"ok": True, "serverNow": int(time.time() * 1000)}


for module in (auth_router, user_router, tournament_router, team_router, match_router, ws_router):
    app.include_router(module.router, prefix="/api/v1")
