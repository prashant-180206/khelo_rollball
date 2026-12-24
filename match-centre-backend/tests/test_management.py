from tests.conftest import Log, new_tournament, send


def test_tournament_dates_and_completed_lock(boss, admin):
    assert boss.post("/tournaments", {"name": "Bad", "start": "2027-02-02", "end": "2027-01-01"}).status_code == 422
    tid = new_tournament(admin)
    assert admin.patch(f"/tournaments/{tid}", {"status": "completed"}).status_code == 200
    assert admin.put(f"/tournaments/{tid}/teams/mah").json()["code"] == "tournament_locked"
    assert admin.patch(f"/tournaments/{tid}", {"city": "x"}).status_code == 409
    assert boss.patch(f"/tournaments/{tid}", {"status": "active"}).status_code == 200


def test_duplicate_registrations(boss):
    tid = new_tournament(boss)
    assert boss.put(f"/tournaments/{tid}/teams/tn").json()["code"] == "duplicate_registration"
    team = boss.post("/teams", {"name": "Goa", "code": "goa", "color": "#123456"}).json()
    assert boss.post("/teams", {"name": "goa", "code": "XYZ", "color": "#123456"}).status_code == 409
    url = f"/teams/{team['id']}/players"
    assert boss.post(url, {"name": "One", "jersey": "1", "registrationNo": "R1", "captain": True}).status_code == 201
    assert boss.post(url, {"name": "Two", "jersey": "1"}).json()["code"] == "duplicate_jersey"
    assert boss.post(url, {"name": "Two", "jersey": "2", "registrationNo": "R1"}).json()["code"] == "duplicate_registration"


def test_roster_changes_do_not_rewrite_past_matches(boss, scorer, make_match):
    mid = make_match()
    out = send(scorer, mid, Log(mid).setup())
    assert not out["rejected"], out["rejected"]
    member = next(p for t in boss.get("/teams").json()["data"] if t["id"] == "del" for p in t["players"] if p["jersey"] == "22")
    assert boss.delete(f"/teams/del/players/{member['membershipId']}").status_code == 204
    setup = scorer.get(f"/matches/{mid}/actions").json()["actions"][0]["setup"]
    assert any(p["name"] == member["name"] for p in setup["teams"]["B"]["players"])


def test_match_rules(boss):
    tid = new_tournament(boss)
    base = {"tournamentId": tid, "teamAId": "tn", "teamBId": "del", "date": "2027-09-09", "time": "09:00", "venue": "Hall", "court": "1"}
    assert boss.post("/matches", {**base, "teamBId": "tn"}).json()["code"] == "bad_participants"
    assert boss.post("/matches", {**base, "teamBId": "mah"}).json()["code"] == "bad_participants"
    other_stage = boss.get(f"/tournaments/{new_tournament(boss)}/stages").json()["data"][0]["id"]
    assert boss.post("/matches", {**base, "stageId": other_stage}).json()["code"] == "bad_stage"
    assert boss.post("/matches", base).status_code == 201
    assert boss.post("/matches", base).json()["code"] == "schedule_conflict"


def test_assignment_eligibility_history_and_clash(boss, scorer, admin, make_match):
    mid = make_match()
    assert boss.put(f"/matches/{mid}/assignments/scorer", {"userId": admin.user["id"]}).json()["code"] == "not_eligible"
    assert boss.put(f"/matches/{mid}/assignments/scorer", {"userId": scorer.user["id"]}).status_code == 200
    history = boss.get(f"/matches/{mid}/assignments").json()["data"]
    assert [bool(a["removedAt"]) for a in history if a["duty"] == "scorer"] == [True, False]

    match = boss.get(f"/matches/{mid}").json()
    tid = new_tournament(boss, teams=("mah", "kar"))
    clash = boss.post("/matches", {"tournamentId": tid, "teamAId": "mah", "teamBId": "kar", "date": match["date"], "time": match["time"]}).json()
    assert boss.put(f"/matches/{clash['id']}/assignments/scorer", {"userId": scorer.user["id"]}).json()["code"] == "assignment_conflict"


def test_lists_are_paginated_and_searchable(boss):
    page = boss.get("/matches?page=2&limit=5").json()
    assert page["page"] == 2 and len(page["data"]) == 5 and page["total"] >= 36
    found = boss.get("/search?q=tamil").json()
    assert found["teams"][0]["code"] == "TN" and found["matches"]
    assert boss.get("/search?q=%25%25").json()["matches"] == []
