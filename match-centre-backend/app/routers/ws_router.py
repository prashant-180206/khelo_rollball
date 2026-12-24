"""Live updates: ws://host/api/v1/ws/matches/{id}

The client sends {"type": "auth", "token": "<access token>"} as its first
message, so the token never appears in a URL or a server log.
"""
import asyncio
import time

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.database import SessionLocal
from app.dependencies import get_match_for, user_from_token
from app.services.realtime import hub
from app.utils.errors import ApiError
from app.utils.jwt_handler import verify_token

router = APIRouter()


@router.websocket("/ws/matches/{match_id}")
async def match_socket(ws: WebSocket, match_id: str):
    await ws.accept()
    try:
        first = await asyncio.wait_for(ws.receive_json(), timeout=10)
        token = str(first.get("token", "")) if first.get("type") == "auth" else ""
        with SessionLocal() as db:
            user = user_from_token(db, token)
            if not user:
                return await ws.close(code=4401, reason="token_expired")
            match = get_match_for(db, user, match_id)
            hello = {"type": "match.joined", "matchId": match.id, "seq": match.last_seq, "status": match.status,
                     "score": {"A": match.score_a, "B": match.score_b}, "serverNow": int(time.time() * 1000)}
    except ApiError:
        return await ws.close(code=4403, reason="forbidden")
    except (asyncio.TimeoutError, ValueError, AttributeError, KeyError):
        return await ws.close(code=4400, reason="bad_auth_message")
    except WebSocketDisconnect:
        return

    hub.join(match_id, ws)
    expires = verify_token(token)["exp"]
    try:
        await ws.send_json(hello)
        while True:  # incoming messages are only keep-alives
            await asyncio.wait_for(ws.receive_text(), timeout=max(0.0, expires - time.time()))
    except asyncio.TimeoutError:
        await ws.close(code=4401, reason="token_expired")
    except (WebSocketDisconnect, RuntimeError):
        pass
    finally:
        hub.leave(match_id, ws)
