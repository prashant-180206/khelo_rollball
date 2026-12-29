"""Accepts match events: permission, validation, storage, score and result."""
import json
import threading
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import ALLOW_ADMIN_SCORING
from app.dependencies import can_manage_tournament, duties
from app.models import Match, MatchEvent, MatchResult, User
from app.scoring import rollball
from app.utils.errors import conflict

CLOCK_EVENTS = {"CLOCK_START", "CLOCK_PAUSE", "CLOCK_EXPIRE", "CLOCK_RESET", "CLOCK_ADJUST", "SET_PERIOD", "TIMEOUT",
                "TIMEOUT_END", "OFFICIAL_TO", "BUZZER", "POSSESSION", "RELEASE", "SIGN", "UNSIGN"}
MANAGER_EVENTS = {"SIGN", "UNSIGN", "REMARKS", "VERIFY", "UNLOCK", "RESET"}
MAX_PAYLOAD = 200_000

# one writer per match inside this process; the row lock below covers several processes
_locks: dict[str, threading.Lock] = defaultdict(threading.Lock)


def load_log(db: Session, match_id: str, since: int = 0) -> list[dict]:
    rows = db.scalars(select(MatchEvent).where(MatchEvent.match_id == match_id, MatchEvent.seq > since).order_by(MatchEvent.seq))
    return [{**json.loads(r.payload), "seq": r.seq} for r in rows]


def allowed(a: dict, state: dict, my_duties: set[str], manager: bool) -> bool:
    kind = a["type"]
    if kind in ("UNLOCK", "RESET"):  # reopening or wiping a match is a manager's decision
        return manager
    if manager and (kind in MANAGER_EVENTS or ALLOW_ADMIN_SCORING):
        return True
    if "scorer" in my_duties:
        return True
    if "timekeeper" in my_duties:
        if kind in ("UNDO", "RESTORE"):
            target = next((e for e in state["events"] if e["id"] == a.get("target")), None)
            return bool(target) and target["type"] in ("TIMEOUT", "OFFICIAL_TO")
        return kind in CLOCK_EVENTS
    return False


def teams_match_fixture(match: Match, setup: dict) -> bool:
    try:
        return all(setup["teams"][side]["regId"] == match.team(side).id for side in ("A", "B"))
    except (KeyError, TypeError):
        return False


def record_result(db: Session, match: Match, state: dict, user: User, status: str) -> None:
    derived = rollball.derive(state)
    db.add(MatchResult(match_id=match.id, score_a=derived["score"]["A"], score_b=derived["score"]["B"],
                       winner=derived["winner"] or "draw", status=status, changed_by=user.id,
                       code=(state["verified"] or {}).get("code")))


def submit(db: Session, match_id: str, user: User, actions: list[dict]) -> dict:
    """Append events in order. Returns accepted events and, separately, rejected ones."""
    with _locks[match_id]:
        match = db.scalars(select(Match).where(Match.id == match_id).with_for_update(of=Match)
                           .execution_options(populate_existing=True)).unique().one()
        if match.status in ("cancelled", "abandoned"):
            raise conflict(f"This match is {match.status}.", "match_closed")
        log = load_log(db, match_id)
        known = {a["id"]: a for a in log}
        state = rollball.replay(log)
        my_duties = duties(db, user, match_id)
        manager = can_manage_tournament(db, user, match.tournament_id)
        accepted, rejected = [], []
        seq = match.last_seq

        for a in actions:
            if a["id"] in known:  # a retry after a dropped connection
                accepted.append(known[a["id"]])
                continue
            problem = None
            payload = json.dumps(a, separators=(",", ":"))
            if len(payload) > MAX_PAYLOAD:
                problem = ("too_large", "Event is too large.")
            elif not allowed(a, state, my_duties, manager):
                problem = ("forbidden", "You are not assigned to make this change.")
            elif a["type"] == "SETUP" and not teams_match_fixture(match, a.get("setup") or {}):
                problem = ("wrong_teams", "The teams do not match this fixture.")
            else:
                try:
                    problem = rollball.check(state, a)
                except (KeyError, TypeError, ValueError, AttributeError):
                    problem = ("malformed", "Event data is malformed.")
            if problem:
                rejected.append({"id": a["id"], "type": a["type"], "code": problem[0], "message": problem[1]})
                continue

            was_final = state["status"] == "final"
            rollball.apply(state, a)
            seq += 1
            db.add(MatchEvent(match_id=match_id, seq=seq, action_id=a["id"], type=a["type"], ts=a["ts"],
                              payload=payload, actor_id=user.id))
            record = {**a, "seq": seq}
            known[a["id"]] = record
            accepted.append(record)
            if a["type"] == "VERIFY":
                record_result(db, match, state, user, "official")
            elif a["type"] == "UNLOCK":
                record_result(db, match, state, user, "reopened")
            elif not was_final and state["status"] == "final":
                record_result(db, match, state, user, "provisional")

        derived = rollball.derive(state)
        match.last_seq = seq
        match.score_a, match.score_b = derived["score"]["A"], derived["score"]["B"]
        match.status = {"setup": "scheduled", "ready": "ready", "live": "live", "final": "final"}[state["status"]]
        db.commit()
        return {"actions": accepted, "rejected": rejected, "seq": seq,
                "score": derived["score"], "status": match.status}
