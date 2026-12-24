from tests.conftest import Log, rejected, send


def start(api, mid):
    log = Log(mid)
    send(api, mid, log.setup(), log("CLOCK_START"))
    return log


def test_goals_change_the_score_and_retries_do_not(scorer, make_match):
    mid = make_match()
    log = start(scorer, mid)
    goal = log("GOAL", team="A", jersey="8", how="pole_in")
    assert send(scorer, mid, goal)["score"] == {"A": 1, "B": 0}
    again = send(scorer, mid, goal)
    assert again["score"] == {"A": 1, "B": 0} and again["seq"] == 3 and again["actions"][0]["seq"] == 3
    assert scorer.get(f"/matches/{mid}").json()["score"] == {"A": 1, "B": 0}


def test_invalid_events_are_rejected_without_blocking_the_rest(scorer, make_match):
    mid = make_match()
    log = start(scorer, mid)
    out = send(scorer, mid, log("GOAL", team="A", jersey="99"), log("CARD", team="B", jersey="11", color="R"),
               log("GOAL", team="B", jersey="11"), log("SUB", team="A", out="99", **{"in": "3"}),
               log("NONSENSE"), log("GOAL", team="A", jersey="8"))
    assert rejected(out) == ["unknown_player", "player_sent_off", "not_on_court", "unknown_event"]
    assert out["score"] == {"A": 1, "B": 0}


def test_corrections_keep_the_original_event(scorer, make_match):
    mid = make_match()
    log = start(scorer, mid)
    goal = log("GOAL", team="A", jersey="8")
    send(scorer, mid, goal)
    assert send(scorer, mid, log("UNDO", target=goal["id"]))["score"] == {"A": 0, "B": 0}
    types = [e["type"] for e in scorer.get(f"/matches/{mid}/events").json()["data"]]
    assert types[-2:] == ["GOAL", "UNDO"]


def test_wrong_teams_and_bad_setup(scorer, make_match):
    mid = make_match()
    action = Log(mid).setup()
    action["setup"]["teams"]["A"]["regId"] = "mah"
    assert rejected(send(scorer, mid, action)) == ["wrong_teams"]
    action = Log(mid).setup()
    action["setup"]["teams"]["A"]["players"] = []
    assert rejected(send(scorer, mid, action)) == ["invalid_setup"]


def test_cancelled_match_takes_no_events(boss, scorer, make_match):
    mid = make_match()
    assert boss.patch(f"/matches/{mid}", {"status": "cancelled"}).status_code == 200
    r = scorer.post(f"/matches/{mid}/actions", {"actions": [Log(mid).setup()]})
    assert r.status_code == 409 and r.json()["code"] == "match_closed"


def test_finalise_lock_and_reopen(scorer, admin, boss, make_match):
    mid = make_match()
    log = start(scorer, mid)
    send(scorer, mid, log("GOAL", team="A", jersey="8"), log("SET_PERIOD", period="END"))
    assert scorer.get(f"/matches/{mid}/result").json()["current"]["status"] == "provisional"

    verify = lambda: log("VERIFY", by_name="D. Verma", code="RB-1")
    assert rejected(send(scorer, mid, verify())) == ["signatures_missing"]
    roles = ["capA", "capB", "table1", "table2", "ref1", "ref2", "line1", "line2", "comm"]
    send(scorer, mid, *[log("SIGN", role=r, name=r) for r in roles])
    assert not send(scorer, mid, verify())["rejected"]
    result = scorer.get(f"/matches/{mid}/result").json()["current"]
    assert result["status"] == "official" and result["winner"] == "A"

    assert rejected(send(scorer, mid, log("GOAL", team="B", jersey="11"))) == ["match_locked"]
    assert rejected(send(scorer, mid, verify())) == ["match_locked"]
    assert rejected(send(scorer, mid, log("UNLOCK"))) == ["forbidden"]
    assert boss.patch(f"/matches/{mid}", {"status": "cancelled"}).json()["code"] == "match_locked"
    assert not send(boss, mid, log("UNLOCK"))["rejected"]
    assert [v["status"] for v in scorer.get(f"/matches/{mid}/result").json()["history"]] == ["provisional", "official", "reopened"]


def test_fractional_device_timestamps_are_accepted(scorer, make_match):
    mid = make_match()
    action = {**Log(mid).setup(), "ts": 1_800_000_000_000.5}
    out = send(scorer, mid, action)
    assert not out["rejected"] and isinstance(out["actions"][0]["ts"], int)


def test_remarks_are_saved_signed_and_limited(scorer, timekeeper, make_match):
    mid = make_match()
    log = start(scorer, mid)
    assert rejected(send(timekeeper, mid, log("REMARKS", text="x"))) == ["forbidden"]
    out = send(scorer, mid, log("REMARKS", text="Protest by Team B"), log("SIGN", role="remarks", name="Coach"),
               log("REMARKS", text="y" * 181))
    assert rejected(out) == ["bad_value"]
    assert [a["type"] for a in out["actions"]] == ["REMARKS", "SIGN"]
