import itertools
import os
import subprocess
import sys
import tempfile
from datetime import date, timedelta
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
_tmp = tempfile.mkdtemp(prefix="rollball-test-")
# set before the app is imported; never touches the development database
os.environ.update(DATABASE_URL=f"sqlite:///{Path(_tmp).as_posix()}/test.db", SECRET_KEY="test-only-secret-key-0123456789abcdef",
                  APP_ENV="test", SEED_PASSWORD="rollball", ALLOW_ADMIN_SCORING="false")
# build the schema with the real migrations, which also proves they work on a clean database
subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], cwd=ROOT, check=True, capture_output=True)

import seed  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

_slots = itertools.count(1)


class Api:
    def __init__(self, client, token, user, refresh):
        self.client, self.token, self.user, self.refresh = client, token, user, refresh

    def _call(self, method, url, **kw):
        return self.client.request(method, "/api/v1" + url, headers={"Authorization": f"Bearer {self.token}"}, **kw)

    def get(self, url, **kw): return self._call("GET", url, **kw)
    def post(self, url, json=None): return self._call("POST", url, json=json)
    def put(self, url, json=None): return self._call("PUT", url, json=json)
    def patch(self, url, json=None): return self._call("PATCH", url, json=json)
    def delete(self, url): return self._call("DELETE", url)


@pytest.fixture(scope="session")
def client():
    seed.seed()
    with TestClient(app) as c:
        yield c


def login(client, email, password="rollball"):
    r = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    body = r.json()
    return Api(client, body["accessToken"], body["user"], body["refreshToken"])


@pytest.fixture
def boss(client): return login(client, "superuser@rollball.test")
@pytest.fixture
def admin(client): return login(client, "admin@rollball.test")
@pytest.fixture
def scorer(client): return login(client, "scorer@rollball.test")
@pytest.fixture
def timekeeper(client): return login(client, "timekeeper@rollball.test")


def new_tournament(api, teams=("tn", "del")):
    t = api.post("/tournaments", {"name": f"Test Cup {next(_slots)}", "start": "2027-03-01", "end": "2027-12-30", "status": "active"})
    assert t.status_code == 201, t.text
    tid = t.json()["id"]
    for team in teams:
        assert api.put(f"/tournaments/{tid}/teams/{team}").status_code == 200
    return tid


@pytest.fixture
def make_match(boss, scorer, timekeeper):
    """A fresh match with the scorer and timekeeper assigned, on its own day."""
    def build(assign=True):
        tid = new_tournament(boss)
        day = (date(2027, 3, 1) + timedelta(days=next(_slots))).isoformat()
        r = boss.post("/matches", {"tournamentId": tid, "teamAId": "tn", "teamBId": "del", "date": day, "time": "10:00", "venue": "Test Hall"})
        assert r.status_code == 201, r.text
        mid = r.json()["id"]
        if assign:
            for duty, who in (("scorer", scorer), ("timekeeper", timekeeper)):
                assert boss.put(f"/matches/{mid}/assignments/{duty}", {"userId": who.user["id"]}).status_code == 200
        return mid

    return build


class Log:
    """Builds events with unique ids and rising timestamps."""

    def __init__(self, mid):
        self.mid, self.n, self.ts = mid, 0, 1_800_000_000_000

    def __call__(self, type, **data):
        self.n += 1
        self.ts += 1000
        return {"type": type, "id": f"{self.mid}-{self.n}", "ts": self.ts, **data}

    def setup(self):
        from app.database import SessionLocal
        from app.models import Match
        with SessionLocal() as db:
            return self("SETUP", setup=seed.match_setup(db.get(Match, self.mid)))


def send(api, mid, *actions):
    r = api.post(f"/matches/{mid}/actions", {"actions": list(actions)})
    assert r.status_code == 200, r.text
    return r.json()


def rejected(out):
    return [x["code"] for x in out["rejected"]]
