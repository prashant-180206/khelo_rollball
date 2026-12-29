from sqlalchemy import select

from app.database import SessionLocal
from app.models import RefreshToken, User
from app.utils.jwt_handler import create_token
from tests.conftest import login


def test_login_returns_tokens_and_user(client):
    r = client.post("/api/v1/auth/login", json={"email": " Scorer@RollBall.test ", "password": "rollball"})
    assert r.status_code == 200
    assert r.json()["user"]["role"] == "scorer" and r.json()["expiresIn"] == 900


def test_wrong_password_and_unknown_email_look_the_same(client):
    a = client.post("/api/v1/auth/login", json={"email": "scorer@rollball.test", "password": "nope"})
    b = client.post("/api/v1/auth/login", json={"email": "nobody@rollball.test", "password": "nope"})
    assert a.status_code == b.status_code == 401 and a.json() == b.json()


def test_missing_and_expired_tokens_are_rejected(client):
    assert client.get("/api/v1/matches").status_code == 401
    expired = create_token({"sub": "1"}, ttl=-5)
    r = client.get("/api/v1/matches", headers={"Authorization": f"Bearer {expired}"})
    assert r.status_code == 401 and r.json()["code"] == "token_expired"


def test_refresh_rotates_and_logout_revokes(client, scorer):
    first = scorer.refresh
    r = client.post("/api/v1/auth/refresh", json={"refreshToken": first})
    assert r.status_code == 200
    second = r.json()["refreshToken"]
    assert second != first
    assert client.post("/api/v1/auth/refresh", json={"refreshToken": first}).status_code == 401
    assert client.post("/api/v1/auth/logout", json={"refreshToken": second}).status_code == 204
    assert client.post("/api/v1/auth/refresh", json={"refreshToken": second}).status_code == 401


def test_secrets_are_not_stored_in_plain_text(scorer):
    with SessionLocal() as db:
        assert all(h.startswith("$2b$") for h in db.scalars(select(User.password_hash)))
        assert scorer.refresh not in set(db.scalars(select(RefreshToken.token_hash)))


def test_deactivated_user_loses_access(client, boss):
    made = boss.post("/users", {"email": "temp@rollball.test", "name": "Temp", "password": "long-enough-1", "roles": ["scorer"]})
    assert made.status_code == 201 and "password" not in made.text.lower().replace('"isactive"', "")
    temp = login(client, "temp@rollball.test", "long-enough-1")
    assert boss.patch(f"/users/{made.json()['id']}", {"isActive": False}).status_code == 200
    assert temp.get("/me").status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refreshToken": temp.refresh}).status_code == 401
