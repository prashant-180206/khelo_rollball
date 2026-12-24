"""Roll Ball scoring rules (the sport-specific module).

A Python port of the app's TypeScript engine (match-centre/src/engine). The
server replays the stored event log through `apply` to get the authoritative
score and state, and `check` rejects events that are not allowed.
tests/test_parity.py proves both engines agree; change them together.
"""
from __future__ import annotations

PERIOD_NAMES = {"H1": "1st Half", "HT": "Half-time", "H2": "2nd Half", "ET1": "Extra time 1",
                "ET2": "Extra time 2", "GG": "Grand Goal", "END": "Full time"}
ORDER = list(PERIOD_NAMES)
PLAY = ("H1", "H2", "ET1", "ET2", "GG")
TEAMS = ("A", "B")
GOAL_HOW = ("direct", "pole_in", "rebound", "penalty")
UNDOABLE = {"GOAL", "SHOT", "FOUL", "CARD", "SUB", "SUSPENSION", "TIMEOUT", "OFFICIAL_TO"}
MUTATING = {"GOAL", "SHOT", "FOUL", "CARD", "SUB", "SUSPENSION", "TIMEOUT", "UNDO", "RESTORE", "EDIT", "RELEASE", "REMARKS"}
SIGN_ROLES = ("capA", "capB", "table1", "table2", "ref1", "ref2", "line1", "line2", "comm")
REMARKS_MAX = 180  # the remarks signature is optional, so it is not in SIGN_ROLES
EDITABLE = ("team", "jersey", "assist", "kind", "color", "foul", "how", "result", "miss", "x", "y")
STAFF = ("C", "M")  # coach, manager


def other(team: str) -> str:
    return "B" if team == "A" else "A"


def init_state() -> dict:
    return {"setup": None, "status": "setup", "period": "H1",
            "clock": {"running": False, "base": 0, "startedAt": 0},
            "bases": {}, "events": [], "timeout": None, "sign": {}, "verified": None, "remarks": ""}


# ---------- clock ----------
def period_duration(st: dict, period: str):
    if not st["setup"]:
        return None
    r = st["setup"]["rules"]
    minutes = {"H1": r["halfMin"], "HT": r["breakMin"], "H2": r["halfMin"], "ET1": r["etMin"], "ET2": r["etMin"]}.get(period)
    return None if minutes is None else minutes * 60000


def elapsed_at(st: dict, ts: int):
    c = st["clock"]
    e = c["base"] + (ts - c["startedAt"] if c["running"] else 0)
    d = period_duration(st, st["period"])
    if d is not None:
        e = min(e, d)
    return max(0, e)


def total_play_at(st: dict, ts: int):
    total = sum(st["bases"].get(k, 0) for k in PLAY if k != st["period"])
    if st["period"] in PLAY:
        total += elapsed_at(st, ts)
    return total


def match_time_at(st: dict, ts: int):
    r = st["setup"]["rules"]
    h, e = r["halfMin"] * 60000, r["etMin"] * 60000
    offset = {"H1": 0, "HT": h, "H2": h, "ET1": 2 * h, "ET2": 2 * h + e, "GG": 2 * h + 2 * e, "END": 2 * h}[st["period"]]
    return offset + (elapsed_at(st, ts) if st["period"] in PLAY else 0)


# ---------- reducer ----------
def apply(st: dict, a: dict) -> dict:
    kind, ts = a.get("type"), a.get("ts", 0)
    if kind == "RESET":
        st.clear()
        st.update(init_state())
        return st
    if kind == "SETUP":
        st["setup"] = a["setup"]
        if st["status"] == "setup":
            st["status"] = "ready"
        return st
    if not st["setup"] or (st["verified"] and kind in MUTATING):
        return st
    rules, clock = st["setup"]["rules"], st["clock"]
    target = a.get("target") or a.get("tid")
    ev = next((e for e in st["events"] if e["id"] == target), None)

    def mk(**extra):
        return {"id": a["id"], "type": kind, "team": a.get("team"), "period": st["period"],
                "mt": match_time_at(st, ts), "total": total_play_at(st, ts), "voided": False, **extra}

    def stop_clock():
        if st["clock"]["running"]:
            st["clock"]["base"] = elapsed_at(st, ts)
            st["clock"]["running"] = False

    if kind == "CLOCK_START":
        d = period_duration(st, st["period"])
        if not (st["period"] == "END" or clock["running"] or (d is not None and clock["base"] >= d)):
            clock["running"], clock["startedAt"] = True, ts
            st["timeout"] = None
            if st["status"] == "ready":
                st["status"] = "live"
    elif kind == "CLOCK_PAUSE":
        stop_clock()
    elif kind == "CLOCK_EXPIRE":
        d = period_duration(st, st["period"])
        if clock["running"] and a.get("period") == st["period"] and d is not None:
            clock["base"], clock["running"] = d, False
    elif kind == "CLOCK_RESET":
        st["clock"] = {"running": False, "base": 0, "startedAt": ts}
    elif kind == "CLOCK_ADJUST":
        d, current, delta = period_duration(st, st["period"]), elapsed_at(st, ts), a.get("sec", 0) * 1000
        value = current - delta if d is not None else current + delta
        value = max(0, min(d, value) if d is not None else value)
        clock["base"] = value
        if clock["running"]:
            clock["startedAt"] = ts
    elif kind == "SET_PERIOD":
        period = a.get("period")
        if period != st["period"]:
            if st["period"] != "END":
                st["bases"][st["period"]] = elapsed_at(st, ts)
            st["period"] = period
            running = period == "HT"
            st["clock"] = {"running": running, "base": 0 if running else st["bases"].get(period, 0), "startedAt": ts}
            st["timeout"] = None
            if period == "END":
                st["status"] = "final"
            elif st["status"] == "final":
                st["status"] = "live"
    elif kind == "GOAL":
        how = a.get("how") or ("penalty" if a.get("kind") == "penalty" else "direct")
        st["events"].append(mk(jersey=a.get("jersey"), how=how, assist=None))
        if st["period"] == "GG":
            st["bases"]["GG"] = elapsed_at(st, ts)
            st["clock"] = {"running": False, "base": st["bases"]["GG"], "startedAt": ts}
            st["period"], st["status"] = "END", "final"
    elif kind == "SHOT":
        result = a.get("result") if a.get("result") in ("pole", "miss") else "saved"
        miss = ("close" if a.get("miss") == "close" else "wide") if result == "miss" else None
        st["events"].append(mk(jersey=a.get("jersey"), result=result, miss=miss))
    elif kind == "FOUL":
        st["events"].append(mk(jersey=a.get("jersey"), kind=a.get("kind") or "personal"))
    elif kind == "CARD":
        susp = rules["suspMin"] * 60000 if a.get("color") == "Y" and rules["suspMin"] > 0 else 0
        st["events"].append(mk(jersey=a.get("jersey"), color=a.get("color"), foul=bool(a.get("foul")), susp=susp))
    elif kind == "SUB":
        st["events"].append(mk(out=a.get("out"), **{"in": a.get("in")}))
    elif kind == "SUSPENSION":
        st["events"].append(mk(jersey=a.get("jersey"), susp=(a.get("sec") or 120) * 1000))
    elif kind == "TIMEOUT":
        if not st["timeout"]:
            stop_clock()
            st["events"].append(mk())
            st["timeout"] = {"id": a["id"], "team": a.get("team"), "startedAt": ts, "dur": rules["toSec"] * 1000}
    elif kind == "TIMEOUT_END":
        if st["timeout"] and (not a.get("tid") or st["timeout"]["id"] == a["tid"]):
            st["timeout"] = None
    elif kind == "OFFICIAL_TO":
        stop_clock()
        st["events"].append({**mk(), "team": None})
    elif kind == "RELEASE":
        if ev:
            ev["released"] = ts
    elif kind == "UNDO":
        if ev:
            ev["voided"] = True
            if st["timeout"] and st["timeout"]["id"] == ev["id"]:
                st["timeout"] = None
    elif kind == "RESTORE":
        if ev:
            ev["voided"] = False
    elif kind == "EDIT":
        if ev:
            patch = a.get("patch") or {}
            for key in EDITABLE:
                if key in patch:
                    ev[key] = patch[key]
            if ev["type"] == "GOAL" and "kind" in patch and "how" not in patch:
                ev["how"] = "penalty" if ev["kind"] == "penalty" else ("direct" if ev.get("how") == "penalty" else ev.get("how") or "direct")
    elif kind == "SIGN":
        st["sign"][a.get("role")] = {"name": a.get("name"), "ts": ts}
    elif kind == "UNSIGN":
        st["sign"].pop(a.get("role"), None)
    elif kind == "REMARKS":
        text = str(a.get("text") or "").strip()[:REMARKS_MAX]
        if text != st["remarks"]:
            st["sign"].pop("remarks", None)  # a signature only covers the wording it was given
        st["remarks"] = text
    elif kind == "VERIFY":
        st["verified"] = {"ts": ts, "by": a.get("by_name"), "code": a.get("code")}
    elif kind == "UNLOCK":
        st["verified"] = None
    return st


def replay(log) -> dict:
    st = init_state()
    for action in log:
        apply(st, action)
    return st


# ---------- derived data ----------
def derive(st: dict) -> dict:
    d = {"score": {"A": 0, "B": 0}, "teamFouls": {"A": 0, "B": 0}, "court": {"A": [], "B": []},
         "bench": {"A": [], "B": []}, "off": {"A": set(), "B": set()}, "timeouts": {"A": [], "B": []},
         "goals": {}, "assists": {}, "winner": None}
    setup = st["setup"]
    if not setup:
        return d
    rules = setup["rules"]
    stats: dict = {}
    grand_goal = None
    for t in TEAMS:
        d["court"][t] = [p["jersey"] for p in setup["teams"][t]["players"] if p.get("starter")]
    known = {t: {p["jersey"] for p in setup["teams"][t]["players"]} | set(STAFF) for t in TEAMS}
    for e in st["events"]:
        if e["voided"]:
            continue
        t = e.get("team")
        if e["type"] == "OFFICIAL_TO" or t not in TEAMS:
            continue
        who = stats.setdefault((t, str(e.get("jersey"))), {"pf": 0, "y": 0})
        if e["type"] == "GOAL":
            d["score"][t] += 1
            key = f'{t}:{e.get("jersey")}'
            d["goals"][key] = d["goals"].get(key, 0) + 1
            if e.get("assist"):
                akey = f'{t}:{e["assist"]}'
                d["assists"][akey] = d["assists"].get(akey, 0) + 1
            if e["period"] == "GG":
                grand_goal = t
        elif e["type"] == "FOUL":
            d["teamFouls"][t] += 1
            if e.get("kind") == "personal":
                who["pf"] += 1
            if who["pf"] >= rules["pfLimit"]:
                d["off"][t].add(str(e.get("jersey")))
        elif e["type"] == "CARD":
            if e.get("color") == "Y":
                who["y"] += 1
                if who["y"] >= 2 and rules["secondYellowRed"]:
                    d["off"][t].add(str(e.get("jersey")))
            else:
                d["off"][t].add(str(e.get("jersey")))
            if e.get("foul"):
                d["teamFouls"][t] += 1
        elif e["type"] == "SUB":
            court = d["court"][t]
            if e.get("out") in court:
                court[court.index(e["out"])] = e.get("in")
            else:
                court.append(e.get("in"))
        elif e["type"] == "TIMEOUT":
            d["timeouts"][t].append(e)
    for t in TEAMS:
        d["off"][t] &= known[t]  # a correction can leave an event on a jersey the team does not have
        d["court"][t] = [j for j in d["court"][t] if j not in d["off"][t]]
        d["bench"][t] = [p["jersey"] for p in setup["teams"][t]["players"] if p["jersey"] not in d["court"][t]]
    if st["status"] == "final":
        a, b = d["score"]["A"], d["score"]["B"]
        d["winner"] = grand_goal or ("A" if a > b else "B" if b > a else "draw")
    return d


def timeout_refusal(st: dict, d: dict, team: str) -> str:
    """Empty string when a time-out is allowed, else the reason."""
    rules, p = st["setup"]["rules"], st["period"]
    half = p if p in ("H1", "H2") else "ET" if p in ("ET1", "ET2") else None
    if st["status"] == "final":
        return "Match finished"
    if not half:
        return "Only during a playing half"
    limit = (1 if rules["toInET"] else 0) if half == "ET" else rules["toPerHalf"]
    used = sum(1 for e in d["timeouts"][team] if (e["period"].startswith("ET") if half == "ET" else e["period"] == half))
    if limit == 0:
        return "Not allowed in extra time"
    if used >= limit:
        return "All used this half"
    return "Time-out in progress" if st["timeout"] else ""


# ---------- validation ----------
def validate_setup(s: dict) -> list[str]:
    errors: list[str] = []
    try:
        for field, label in (("tournament", "championship name"), ("matchNo", "match number"), ("venue", "venue")):
            if not str(s[field]).strip():
                errors.append(f"Enter the {label}")
        r = s["rules"]
        if not r["halfMin"] > 0:
            errors.append("Half duration must be at least 1 minute")
        if r["extraTime"] and not r["etMin"] > 0:
            errors.append("Extra time must be at least 1 minute")
        for key in ("breakMin", "toPerHalf", "toSec", "suspMin", "pfLimit", "teamFoulPenalty"):
            if not isinstance(r[key], (int, float)) or r[key] < 0:
                errors.append(f"Rule {key} must be a number, 0 or more")
        for t in TEAMS:
            team, label = s["teams"][t], f"Team {t}"
            players = [p for p in team["players"] if str(p["jersey"]).strip() and p["name"].strip()]
            if len(players) < 4:
                errors.append(f"{label}: at least 4 players needed (rule 5.8)")
            jerseys = [str(p["jersey"]).strip() for p in players]
            if len(jerseys) != len(set(jerseys)):
                errors.append(f"{label}: duplicate jersey (rule 5.8.9)")
            starters = [p for p in players if p["starter"]]
            if not 4 <= len(starters) <= 6:
                errors.append(f"{label}: 4 to 6 starters required")
            if sum(1 for p in starters if p["gk"]) != 1:
                errors.append(f"{label}: one starting goalkeeper required")
            if sum(1 for p in players if p["captain"]) != 1:
                errors.append(f"{label}: choose a captain")
        if s["teams"]["A"]["color"].lower() == s["teams"]["B"]["color"].lower():
            errors.append("Kit colours must contrast (rule 5.8.11)")
        for key in ("ref1", "ref2", "scorer", "timekeeper", "commissioner"):
            if not s["officials"][key].strip():
                errors.append(f"Enter the official: {key}")
    except (KeyError, TypeError, AttributeError):
        errors.append("Setup is incomplete or malformed")
    return errors


def signer_names(setup: dict) -> dict:
    o = setup["officials"]

    def captain(t):
        return next((p["name"] for p in setup["teams"][t]["players"] if p.get("captain")), "")

    return {"capA": captain("A"), "capB": captain("B"), "table1": o.get("scorer"), "table2": o.get("timekeeper"),
            "ref1": o.get("ref1"), "ref2": o.get("ref2"), "line1": o.get("line1"), "line2": o.get("line2"),
            "comm": o.get("commissioner")}


def check(st: dict, a: dict) -> tuple[str, str] | None:
    """Why this event is not allowed in this state: (code, message), or None."""
    kind = a.get("type")
    if kind == "SETUP":
        if st["verified"]:
            return "match_locked", "The scoresheet is verified and locked."
        errors = validate_setup(a.get("setup") or {})
        return ("invalid_setup", "; ".join(errors)) if errors else None
    if kind == "RESET":
        return ("match_locked", "The scoresheet is verified and locked.") if st["verified"] else None
    if not st["setup"]:
        return "not_set_up", "The match has not been set up yet."
    if kind == "UNLOCK":
        return None if st["verified"] else ("not_locked", "The scoresheet is not locked.")
    if st["verified"]:
        return "match_locked", "The scoresheet is verified and locked. An admin must reopen it."

    d = derive(st)
    team, jersey = a.get("team"), str(a.get("jersey"))

    def on_roster(j):
        return any(str(p["jersey"]) == j for p in st["setup"]["teams"][team]["players"] if str(p["jersey"]).strip())

    if kind in ("GOAL", "SHOT", "FOUL", "CARD", "SUB", "SUSPENSION", "TIMEOUT"):
        if team not in TEAMS:
            return "bad_team", "Team must be A or B."
    if kind in ("GOAL", "SHOT"):
        if st["status"] == "final" or st["period"] not in PLAY:
            return "not_in_play", "Goals and shots can only be recorded during play."
        if not on_roster(jersey):
            return "unknown_player", f"No player #{jersey} in team {team}."
        if jersey in d["off"][team]:
            return "player_sent_off", f"Player #{jersey} has been sent off."
        if kind == "GOAL" and a.get("how") not in (None, *GOAL_HOW):
            return "bad_goal_type", "Unknown goal type."
    elif kind in ("FOUL", "CARD", "SUSPENSION"):
        if jersey not in STAFF and not on_roster(jersey):
            return "unknown_player", f"No player #{jersey} in team {team}."
        if kind == "CARD" and a.get("color") not in ("Y", "R"):
            return "bad_card", "Card must be yellow or red."
    elif kind == "SUB":
        out, in_ = str(a.get("out")), str(a.get("in"))
        if out not in d["court"][team]:
            return "not_on_court", f"#{out} is not on court."
        if in_ not in d["bench"][team] or in_ in d["off"][team] or not on_roster(in_):
            return "not_available", f"#{in_} cannot come on."
    elif kind == "TIMEOUT":
        why = timeout_refusal(st, d, str(team))
        if why:
            return "timeout_not_allowed", why
    elif kind in ("UNDO", "RESTORE", "EDIT", "RELEASE"):
        ev = next((e for e in st["events"] if e["id"] == a.get("target")), None)
        if not ev:
            return "no_such_event", "The event to correct was not found."
        if kind in ("UNDO", "RESTORE") and ev["type"] not in UNDOABLE:
            return "not_undoable", "That event cannot be undone."
        patch = a.get("patch") or {}
        if kind == "EDIT" and ("team" in patch and patch["team"] not in TEAMS):
            return "bad_team", "Team must be A or B."
    elif kind == "SET_PERIOD":
        if a.get("period") not in ORDER:
            return "bad_period", "Unknown period."
    elif kind in ("CLOCK_START", "CLOCK_PAUSE", "CLOCK_RESET"):
        if st["status"] == "final":
            return "match_finished", "The match has finished."
    elif kind == "CLOCK_ADJUST":
        if not isinstance(a.get("sec"), (int, float)):
            return "bad_value", "Adjustment needs a number of seconds."
    elif kind in ("SIGN", "UNSIGN"):
        if a.get("role") not in (*SIGN_ROLES, "remarks"):
            return "bad_role", "Unknown signature role."
    elif kind == "REMARKS":
        if not isinstance(a.get("text"), str) or len(a["text"]) > REMARKS_MAX:
            return "bad_value", f"Remarks must be text of at most {REMARKS_MAX} characters."
    elif kind == "VERIFY":
        if st["status"] != "final":
            return "not_final", "The match is not finished."
        if st["timeout"]:
            return "timeout_running", "A time-out is still running."
        needed = [k for k, name in signer_names(st["setup"]).items() if name]
        missing = [k for k in needed if k not in st["sign"]]
        if not needed or missing:
            return "signatures_missing", f"{len(missing)} signature(s) missing."
    elif kind not in ("CLOCK_EXPIRE", "TIMEOUT_END", "OFFICIAL_TO", "POSSESSION", "BUZZER"):
        return "unknown_event", f"Unknown event type {kind}."
    return None
