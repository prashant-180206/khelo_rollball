import pytest
from starlette.websockets import WebSocketDisconnect

from app.utils.jwt_handler import create_token
from tests.conftest import Log, login, send


@pytest.fixture
def join(client):
    """Open sockets for a test and close every one afterwards."""
    opened = []

    def open_socket(mid, token):
        session = client.websocket_connect(f"/api/v1/ws/matches/{mid}")
        ws = session.__enter__()
        opened.append(session)
        ws.send_json({"type": "auth", "token": token})
        return ws

    yield open_socket
    for session in opened:
        session.__exit__(None, None, None)


def closed_with(ws):
    with pytest.raises(WebSocketDisconnect) as e:
        ws.receive_json()
    return e.value.code


def test_socket_needs_a_valid_token(join, make_match):
    mid = make_match()
    assert closed_with(join(mid, "junk")) == 4401
    assert closed_with(join(mid, create_token({"sub": "1"}, ttl=-5))) == 4401


def test_socket_needs_access_to_the_match(client, join, boss, make_match):
    mid = make_match(assign=False)
    boss.post("/users", {"email": "ws@rollball.test", "name": "W", "password": "long-enough-1", "roles": ["scorer"]})
    assert closed_with(join(mid, login(client, "ws@rollball.test", "long-enough-1").token)) == 4403


def test_every_screen_hears_a_change_and_can_catch_up(join, scorer, timekeeper, make_match):
    mid = make_match()
    log = Log(mid)
    one, two = join(mid, scorer.token), join(mid, timekeeper.token)
    assert one.receive_json()["type"] == two.receive_json()["type"] == "match.joined"
    send(scorer, mid, log.setup(), log("CLOCK_START"), log("GOAL", team="A", jersey="8"))
    for ws in (one, two):
        message = ws.receive_json()
        assert message["matchId"] == mid and message["score"] == {"A": 1, "B": 0} and message["seq"] == 3
        assert [e["type"] for e in message["events"]] == ["SETUP", "CLOCK_START", "GOAL"]
        ws.close()
    send(scorer, mid, log("GOAL", team="A", jersey="8"))  # while disconnected
    missed = scorer.get(f"/matches/{mid}/actions?since=3").json()
    assert [a["type"] for a in missed["actions"]] == ["GOAL"] and missed["seq"] == 4
