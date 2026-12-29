"""WebSocket rooms, one per match. Messages only announce a change; the event
log in the database stays the source of truth and clients read it over REST."""
import asyncio
from collections import defaultdict

from fastapi import WebSocket


class Hub:
    def __init__(self):
        self.rooms: dict[str, set[WebSocket]] = defaultdict(set)

    def join(self, match_id: str, ws: WebSocket) -> None:
        self.rooms[match_id].add(ws)

    def leave(self, match_id: str, ws: WebSocket) -> None:
        self.rooms[match_id].discard(ws)
        if not self.rooms[match_id]:
            del self.rooms[match_id]

    async def broadcast(self, match_id: str, message: dict) -> None:
        async def send(ws: WebSocket):
            try:
                await asyncio.wait_for(ws.send_json(message), timeout=3)
            except Exception:  # a dead or stuck client must not block the others
                self.leave(match_id, ws)

        await asyncio.gather(*(send(ws) for ws in list(self.rooms.get(match_id, ()))))


hub = Hub()
