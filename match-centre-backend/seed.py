"""Demo data for development. Run after `alembic upgrade head`:  python seed.py

Creates the dev logins, the team register, four tournaments and 36 matches, some
already played. Refuses to run in production or on a database that has users.
"""
import json
import math
import os
import random
import sys
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import select

from app.config import APP_ENV
from app.database import SessionLocal
from app.models import (AdminTournament, Assignment, Match, MatchParticipant, Player, Role, Stage, Team, TeamPlayer,
                        Tournament, TournamentTeam, User)
from app.services import scoring_service
from app.utils.hashing import hash_password

TEAMS = json.loads((Path(__file__).parent / "seed_data" / "teams.json").read_text(encoding="utf8"))
PASSWORD = os.getenv("SEED_PASSWORD", "rollball")
STAGES = ["League / Pool", "Pre-Quarter Final", "Quarter Final", "Semi Final", "Third Place", "Final"]
TOURNAMENTS = [
    ("t1", "National Roll Ball Championship 2026", "Pune", "2026-12-10", "2026-12-20", "Men", "Senior"),
    ("t2", "Western Zone Cup", "Ahmedabad", "2027-01-05", "2027-01-09", "Men", "Senior"),
    ("t3", "Junior Nationals 2026", "Bengaluru", "2026-11-02", "2026-11-08", "Men", "Junior"),
    ("t4", "Inter-State Women's League", "Chennai", "2027-01-12", "2027-01-18", "Women", "Senior"),
]
USERS = [("superuser", "Platform Owner", "superuser"), ("admin", "Association Admin", "admin"),
         ("scorer", "N. Kulkarni", "scorer"), ("timekeeper", "M. Fernandes", "scorer")]
OFFICIALS = {"ref1": "S. Menon", "ref2": "A. Khan", "line1": "P. Sharma", "line2": "R. Das",
             "scorer": "N. Kulkarni", "timekeeper": "M. Fernandes", "commissioner": "D. Verma"}


def match_setup(match: Match) -> dict:
    def team(side):
        t = next(x for x in TEAMS if x["id"] == match.team(side).id)
        players = [dict(p) for p in t["players"]]
        return {"regId": t["id"], "name": t["name"], "code": t["code"], "color": t["color"], "coach": t["coach"],
                "manager": t["manager"], "players": players}

    senior = match.tournament.age_group == "Senior"
    return {
        "tournament": match.tournament.name, "category": match.tournament.category, "ageGroup": match.tournament.age_group,
        "stage": match.stage.name, "matchNo": match.match_no, "venue": match.venue, "court": match.court,
        "date": match.date, "time": match.time, "toss": {"team": "B", "choice": "Ball possession"},
        "teams": {"A": team("A"), "B": team("B")}, "officials": OFFICIALS, "mode": "independent",
        "rules": {"preset": match.tournament.age_group, "halfMin": 25 if senior else 15, "breakMin": 10 if senior else 5,
                  "toPerHalf": 2 if senior else 1, "toSec": 60, "toInET": False,
                  "extraTime": match.stage.name != "League / Pool", "etMin": 5, "grandGoal": True, "suspMin": 2,
                  "pfLimit": 3, "teamFoulPenalty": 5, "secondYellowRed": True},
    }


def played_log(match: Match, seed: int) -> list[dict]:
    r = random.Random(seed)
    setup = match_setup(match)
    half = setup["rules"]["halfMin"] * 60000
    start = int(datetime.fromisoformat(f"{match.date}T{match.time}:00").replace(tzinfo=timezone.utc).timestamp() * 1000)
    log: list[dict] = []

    def add(kind, ts, **extra):
        log.append({"type": kind, "id": f"{match.id}-a{len(log) + 1}", "ts": ts, **extra})

    def period(begin):
        for ts in sorted(begin + math.floor((0.04 + 0.9 * r.random()) * half) for _ in range(18)):
            team, roll = r.choice("AB"), r.random()
            jersey = r.choice([p["jersey"] for p in setup["teams"][team]["players"] if not p["gk"]])
            where = {"x": round(min(40, max(20, 39 - abs(r.gauss(0, 1)) * 5.5)), 1),
                     "y": round(min(20, max(0, 10 + r.gauss(0, 1) * 3.6)), 1)}
            who = {"team": team, "jersey": jersey, **where}
            if roll < 0.22:
                add("GOAL", ts, how="direct" if roll < 0.12 else "pole_in" if roll < 0.16 else "rebound" if roll < 0.2 else "penalty", **who)
            elif roll < 0.5:
                add("SHOT", ts, result="saved", **who)
            elif roll < 0.62:
                add("SHOT", ts, result="pole", **who)
            else:
                add("SHOT", ts, result="miss", miss="close" if roll < 0.8 else "wide", **who)

    add("SETUP", start - 60000, setup=setup)
    add("CLOCK_START", start)
    period(start)
    add("SET_PERIOD", start + half, period="HT")
    second = start + half + setup["rules"]["breakMin"] * 60000
    add("SET_PERIOD", second, period="H2")
    add("CLOCK_START", second + 1000)
    period(second + 1000)
    add("SET_PERIOD", second + half + 1000, period="END")
    return log


def seed() -> None:
    if APP_ENV == "production":
        sys.exit("Refusing to seed demo data in production.")
    with SessionLocal() as db:
        if db.scalar(select(User.id).limit(1)):
            print("Database already has users; nothing to do.")
            return
        roles = {name: Role(name=name) for name in ("superuser", "admin", "scorer")}
        db.add_all(roles.values())
        users = {key: User(email=f"{key}@rollball.test", name=name, password_hash=hash_password(PASSWORD), roles=[roles[role]])
                 for key, name, role in USERS}
        db.add_all(users.values())
        for t in TEAMS:
            db.add(Team(id=t["id"], name=t["name"], code=t["code"], color=t["color"], coach=t["coach"], manager=t["manager"]))
            for p in t["players"]:
                db.add(TeamPlayer(team_id=t["id"], player=Player(name=p["name"]), jersey=p["jersey"],
                                  is_starter=p["starter"], is_gk=p["gk"], is_captain=p["captain"]))
        db.flush()
        stages = {}
        for tid, name, city, first, last, category, age in TOURNAMENTS:
            db.add(Tournament(id=tid, name=name, city=city, start_date=first, end_date=last, category=category, age_group=age))
            db.flush()
            db.add(AdminTournament(user_id=users["admin"].id, tournament_id=tid))
            for i, stage_name in enumerate(STAGES):
                stages[tid, stage_name] = Stage(tournament_id=tid, name=stage_name, position=i)
            db.add_all(TournamentTeam(tournament_id=tid, team_id=t["id"]) for t in TEAMS)
        db.add_all(stages.values())
        db.flush()

        ids = [t["id"] for t in TEAMS]
        rotation = ["League / Pool", "League / Pool", "Quarter Final", "Semi Final", "Final"]
        matches = []
        for i in range(1, 37):
            tid = "t1" if i <= 14 else "t3" if i <= 22 else "t2" if i <= 30 else "t4"
            date = f"2026-12-{10 + i % 10:02d}" if tid == "t1" else {"t3": "2026-11-05", "t2": "2027-01-06", "t4": "2027-01-13"}[tid]
            a, b = ids[i % len(ids)], ids[(i + 1 + i % 3) % len(ids)]
            if a == b:
                b = ids[(ids.index(a) + 1) % len(ids)]
            m = Match(id=f"m{i:03d}", tournament_id=tid, stage_id=stages[tid, rotation[i % 5]].id, match_no=str(i),
                      venue="Shree Shiv Chhatrapati Sports Complex, Pune" if tid == "t1" else "District Sports Arena",
                      court=str(1 + i % 2), date=date, time=["09:00", "11:30", "14:00", "16:30"][i % 4],
                      participants=[MatchParticipant(side="A", team_id=a), MatchParticipant(side="B", team_id=b)])
            db.add(m)
            db.flush()
            for duty in ("scorer", "timekeeper"):
                db.add(Assignment(match_id=m.id, user_id=users[duty].id, duty=duty, assigned_by=users["admin"].id))
            matches.append(m.id)
        db.commit()

        scorer = users["scorer"]
        for number, seed_value in ((9, 69), (10, 58), (11, 47), (12, 33), (13, 21), (14, 14), (15, 81), (16, 92)):
            match = db.get(Match, f"m{number:03d}")
            out = scoring_service.submit(db, match.id, scorer, played_log(match, seed_value))
            assert not out["rejected"], out["rejected"][:3]
        for number in (17, 18, 19):
            match = db.get(Match, f"m{number:03d}")
            out = scoring_service.submit(db, match.id, scorer, [{"type": "SETUP", "id": f"{match.id}-s", "ts": 1, "setup": match_setup(match)}])
            assert not out["rejected"], out["rejected"][:3]
        print(f"Seeded {len(matches)} matches. Dev logins (password \"{PASSWORD}\"): " + ", ".join(u.email for u in users.values()))


if __name__ == "__main__":
    seed()
