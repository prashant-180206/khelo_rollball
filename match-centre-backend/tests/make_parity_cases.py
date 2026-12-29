"""Writes random match logs to fixtures/parity_cases.json. Then run
`node tests/regenerate_parity.mjs` to record what the app's engine computes."""
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEAMS = json.loads((ROOT / "seed_data" / "teams.json").read_text(encoding="utf8"))


def setup(r):
    def team(t):
        return {"regId": t["id"], "name": t["name"], "code": t["code"], "color": t["color"], "coach": "c", "manager": "m",
                "players": t["players"]}

    return {"tournament": "Cup", "category": "Men", "ageGroup": "Senior", "stage": "Final", "matchNo": "1", "venue": "v",
            "court": "1", "date": "2027-01-01", "time": "10:00", "toss": {"team": "A", "choice": "x"},
            "teams": {"A": team(TEAMS[0]), "B": team(TEAMS[1])},
            "officials": {k: "n" for k in ("ref1", "ref2", "line1", "line2", "scorer", "timekeeper", "commissioner")},
            "mode": "independent",
            "rules": {"preset": "Senior", "halfMin": 2, "breakMin": 1, "toPerHalf": 2, "toSec": 60, "toInET": r.random() < 0.5,
                      "extraTime": True, "etMin": 1, "grandGoal": True, "suspMin": r.choice([0, 2]), "pfLimit": 3,
                      "teamFoulPenalty": 5, "secondYellowRed": r.random() < 0.8}}


def case(seed):
    r = random.Random(seed)
    s = setup(r)
    log, ts = [{"type": "SETUP", "id": "s", "ts": 1000, "setup": s}], 1000
    events = []
    kinds = {"GOAL": 14, "SHOT": 10, "FOUL": 14, "CARD": 8, "SUB": 8, "SUSPENSION": 3, "TIMEOUT": 5, "TIMEOUT_END": 3,
             "OFFICIAL_TO": 2, "CLOCK_START": 16, "CLOCK_PAUSE": 8, "CLOCK_EXPIRE": 6, "CLOCK_RESET": 1, "CLOCK_ADJUST": 5,
             "SET_PERIOD": 4, "UNDO": 7, "RESTORE": 4, "EDIT": 6, "RELEASE": 2, "SIGN": 2, "UNSIGN": 1, "VERIFY": 1,
             "UNLOCK": 1, "RESET": 0.1}
    period = "H1"
    for i in range(r.randint(40, 220)):
        ts += r.randint(100, 15000)
        kind = r.choices(list(kinds), list(kinds.values()))[0]
        a = {"type": kind, "id": f"a{i}", "ts": ts}
        team = r.choice("AB")
        jerseys = [p["jersey"] for p in s["teams"][team]["players"]]
        if kind in ("GOAL", "SHOT", "FOUL", "CARD", "SUSPENSION", "SUB", "TIMEOUT"):
            a["team"] = team
        if kind in ("GOAL", "SHOT", "SUSPENSION"):
            a["jersey"] = r.choice(jerseys[:6])
        if kind in ("FOUL", "CARD"):
            a["jersey"] = r.choice(jerseys[:5] + ["C"])
        if kind == "GOAL":
            a["how"] = r.choice(["direct", "pole_in", "rebound", "penalty"])
        if kind == "SHOT":
            a.update(result=r.choice(["saved", "pole", "miss"]), miss=r.choice(["close", "wide"]))
        if kind == "FOUL":
            a["kind"] = r.choice(["personal", "personal", "technical"])
        if kind == "CARD":
            a.update(color=r.choice(["Y", "Y", "R"]), foul=r.random() < 0.5)
        if kind == "SUB":
            a.update(out=r.choice(jerseys), **{"in": r.choice(jerseys)})
        if kind == "CLOCK_EXPIRE":
            a["period"] = period
        if kind == "CLOCK_ADJUST":
            a["sec"] = r.choice([-10, -1, 1, 10])
        if kind == "SET_PERIOD":
            order = ["H1", "HT", "H2", "ET1", "ET2", "GG", "END"]
            period = a["period"] = order[min(6, order.index(period) + 1)] if r.random() < 0.8 else r.choice(order)
        if kind in ("UNDO", "RESTORE", "RELEASE", "EDIT") and events:
            a["target"] = r.choice(events)
        if kind == "EDIT":
            a["patch"] = r.choice([{"jersey": r.choice(jerseys[:5])}, {"team": r.choice("AB")}, {"how": "rebound"},
                                   {"assist": r.choice(jerseys[:6])}, {"result": "pole"}, {"color": "R"}])
        if kind in ("SIGN", "UNSIGN"):
            a.update(role=r.choice(["capA", "ref1", "comm"]), name="n")
        if kind == "VERIFY":
            a.update(by_name="c", code="RB-1")
        if kind in ("GOAL", "SHOT", "FOUL", "CARD", "SUB", "SUSPENSION", "TIMEOUT", "OFFICIAL_TO"):
            events.append(a["id"])
        log.append(a)
    return log


if __name__ == "__main__":
    out = ROOT / "tests" / "fixtures" / "parity_cases.json"
    out.write_text(json.dumps([case(i) for i in range(150)], separators=(",", ":")), encoding="utf8")
    print("wrote", out)
