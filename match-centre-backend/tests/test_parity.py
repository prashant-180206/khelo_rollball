"""The server's rules must give the same result as the app's engine."""
import json
from pathlib import Path

from app.scoring import rollball

FIXTURES = Path(__file__).parent / "fixtures"
KEYS = ["id", "type", "team", "period", "mt", "total", "voided", "jersey", "how", "result", "miss", "color", "foul",
        "susp", "assist", "out", "in"]


def snapshot(log):
    s = rollball.replay(log)
    d = rollball.derive(s)
    return {"status": s["status"], "period": s["period"], "clock": s["clock"], "bases": s["bases"],
            "verified": bool(s["verified"]), "timeout": s["timeout"]["id"] if s["timeout"] else None,
            "signed": sorted(s["sign"]), "events": [{k: e.get(k) for k in KEYS} for e in s["events"]],
            "score": d["score"], "teamFouls": d["teamFouls"], "court": d["court"] if s["setup"] else {"A": [], "B": []},
            "winner": d["winner"], "off": {t: sorted(d["off"][t]) for t in "AB"}}


def test_python_rules_match_the_app_engine():
    cases = json.loads((FIXTURES / "parity_cases.json").read_text(encoding="utf8"))
    expected = json.loads((FIXTURES / "parity_expected.json").read_text(encoding="utf8"))
    assert len(cases) == len(expected) == 150
    for i, (log, want) in enumerate(zip(cases, expected)):
        got = snapshot(log)
        for key in want:
            assert got[key] == want[key], f"case {i}: {key} differs"
