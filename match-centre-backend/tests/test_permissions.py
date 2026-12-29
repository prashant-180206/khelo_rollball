from tests.conftest import login, new_tournament, send, rejected, Log


def test_only_superuser_manages_users(admin, scorer):
    assert admin.get("/users").status_code == 403
    assert scorer.get("/users").status_code == 403


def test_scorer_cannot_change_competition_setup(scorer):
    body = {"name": "x", "start": "2027-01-01", "end": "2027-01-02"}
    assert scorer.post("/tournaments", body).status_code == 403
    assert scorer.post("/teams", {"name": "X", "code": "XX", "color": "#000000"}).status_code == 403
    assert scorer.put("/matches/m001/assignments/scorer", {"userId": "1"}).status_code == 403


def test_admin_is_limited_to_their_tournaments(boss, admin):
    tid = new_tournament(boss)
    assert admin.get(f"/tournaments/{tid}").status_code == 403
    assert admin.patch(f"/tournaments/{tid}", {"city": "Pune"}).status_code == 403
    own = new_tournament(admin)
    assert admin.patch(f"/tournaments/{own}", {"city": "Pune"}).status_code == 200


def test_scorer_sees_and_scores_only_assigned_matches(client, boss, scorer, make_match):
    mid = make_match(assign=False)
    assert scorer.get(f"/matches/{mid}").status_code == 403
    assert scorer.post(f"/matches/{mid}/actions", {"actions": [Log(mid).setup()]}).status_code == 403
    boss.post("/users", {"email": "other@rollball.test", "name": "Other", "password": "long-enough-1", "roles": ["scorer"]})
    other = login(client, "other@rollball.test", "long-enough-1")
    assert other.get("/matches").json()["total"] == 0
    assert other.get("/search?q=tamil").json()["matches"] == []


def test_admin_cannot_score_by_default(admin, make_match, boss, scorer):
    mid = make_match()
    log = Log(mid)
    send(scorer, mid, log.setup())
    out = send(boss, mid, log("CLOCK_START"), log("GOAL", team="A", jersey="8"))
    assert rejected(out) == ["forbidden", "forbidden"]


def test_timekeeper_runs_the_clock_but_cannot_score(scorer, timekeeper, make_match):
    mid = make_match()
    log = Log(mid)
    send(scorer, mid, log.setup())
    out = send(timekeeper, mid, log("CLOCK_START"), log("GOAL", team="A", jersey="8"), log("TIMEOUT", team="A"))
    assert rejected(out) == ["forbidden"] and out["score"] == {"A": 0, "B": 0}
