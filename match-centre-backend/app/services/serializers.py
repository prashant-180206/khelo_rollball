"""Database rows to the JSON shapes the app reads (see match-centre/src/types/api.ts)."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Match, Team, Tournament, User


def user_out(u: User) -> dict:
    return {"id": str(u.id), "email": u.email, "name": u.name, "role": u.role}


def team_ref(t: Team) -> dict:
    return {"id": t.id, "name": t.name, "code": t.code, "color": t.color}


def member_out(m) -> dict:
    return {"membershipId": m.id, "jersey": m.jersey, "name": m.player.name,
            "starter": m.is_starter, "gk": m.is_gk, "captain": m.is_captain}


def team_out(t: Team) -> dict:
    return {**team_ref(t), "coach": t.coach, "manager": t.manager, "isActive": t.is_active,
            "players": [member_out(m) for m in t.members if m.active]}


def tournament_out(db: Session, t: Tournament) -> dict:
    count = db.scalar(select(func.count()).select_from(Match).where(Match.tournament_id == t.id))
    return {"id": t.id, "name": t.name, "city": t.city, "start": t.start_date, "end": t.end_date,
            "category": t.category, "ageGroup": t.age_group, "status": t.status, "matches": count}


def match_out(m: Match) -> dict:
    return {"id": m.id, "tournamentId": m.tournament_id, "tournament": m.tournament.name, "matchNo": m.match_no,
            "stage": m.stage.name, "venue": m.venue, "court": m.court, "date": m.date, "time": m.time,
            "category": m.tournament.category, "ageGroup": m.tournament.age_group, "status": m.status,
            "score": {"A": m.score_a, "B": m.score_b}, "teamA": team_ref(m.team("A")), "teamB": team_ref(m.team("B")),
            "seq": m.last_seq}
