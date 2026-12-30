"""Seed demo data for the Expo app. Run after `alembic upgrade head`.

Usage:  python seed.py
Demo password for every account: rollball
"""
from __future__ import annotations

import sys
from datetime import date, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import select

from app.database import SessionLocal
from app.models import (
    AccountRole,
    AgeGroup,
    Competition,
    Court,
    MatchCategory,
    Player,
    PlayerPosition,
    PlayerStatus,
    Role,
    RulePreset,
    Team,
    TeamApprovalStatus,
    TimingPreset,
    Tournament,
    TournamentFormat,
    TournamentSlot,
    TournamentStatus,
    TournamentTeam,
    TournamentTeamStatus,
    TournamentVenue,
    User,
    UserRole,
    UserStatus,
    Venue,
)
from app.models.common import utcnow
from app.schemas import GenerateFixturesRequest
from app.services.bootstrap import ensure_defaults
from app.services.tournament_service import generate_fixtures
from app.utils.security import hash_password

PASSWORD = "rollball"


def _user(db, email: str, full_name: str, role: AccountRole, team: Team | None = None) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user:
        return user
    user = User(
        email=email,
        full_name=full_name,
        phone="9876543210",
        password_hash=hash_password(PASSWORD),
        status=UserStatus.Active,
        team_id=team.id if team else None,
        last_login_at=utcnow(),
    )
    db.add(user)
    db.flush()
    role_row = db.scalar(select(Role).where(Role.code == role))
    db.add(UserRole(user_id=user.id, role_id=role_row.id, assigned_by=user.id))
    return user


def seed() -> None:
    db = SessionLocal()
    try:
        ensure_defaults(db)
        if db.scalar(select(User).limit(1)):
            print("Database already contains users; skipping seed.")
            return

        sen = db.scalar(select(RulePreset).where(RulePreset.name == TimingPreset.Senior))

        pune = Venue(name="Shree Shiv Chhatrapati Sports Complex", city="Pune")
        ahmedabad = Venue(name="EKA Arena", city="Ahmedabad")
        db.add_all([pune, ahmedabad])
        db.flush()
        db.add_all(
            [
                Court(venue_id=pune.id, label="Court 1"),
                Court(venue_id=pune.id, label="Court 2"),
                Court(venue_id=ahmedabad.id, label="Court 1"),
            ]
        )

        maha = Team(
            name="Maharashtra",
            short_code="MAH",
            color_hex="#2563eb",
            city="Pune",
            state="Maharashtra",
            home_venue=pune.name,
            category=MatchCategory.Men,
            age_group=AgeGroup.Senior_Above17,
            contact_email="teamadmin@rollball.test",
            contact_phone="9876543210",
            registered_on=date(2026, 11, 2),
            approval_status=TeamApprovalStatus.Approved,
            coach_name="Rajesh Patil",
            manager_name="Suresh Kulkarni",
        )
        karnataka = Team(
            name="Karnataka",
            short_code="KAR",
            color_hex="#dc2626",
            city="Bengaluru",
            state="Karnataka",
            home_venue="Bengaluru Indoor Stadium",
            category=MatchCategory.Men,
            age_group=AgeGroup.Senior_Above17,
            registered_on=date(2026, 11, 3),
            approval_status=TeamApprovalStatus.Approved,
            coach_name="Anil Kumar",
            manager_name="Prakash Rao",
        )
        delhi = Team(
            name="Delhi",
            short_code="DEL",
            color_hex="#16a34a",
            city="New Delhi",
            state="Delhi",
            home_venue="Thyagaraj Sports Complex",
            category=MatchCategory.Men,
            age_group=AgeGroup.Senior_Above17,
            registered_on=date(2026, 11, 5),
            approval_status=TeamApprovalStatus.Pending,
        )
        kerala = Team(
            name="Kerala",
            short_code="KER",
            color_hex="#7c3aed",
            city="Kochi",
            state="Kerala",
            home_venue="Rajiv Gandhi Indoor Stadium",
            category=MatchCategory.Men,
            age_group=AgeGroup.Senior_Above17,
            registered_on=date(2026, 11, 6),
            approval_status=TeamApprovalStatus.Pending,
        )
        db.add_all([maha, karnataka, delhi, kerala])
        db.flush()

        maha_players = [
            ("1", "Arjun Deshmukh", PlayerPosition.Goalkeeper, True),
            ("4", "Rohit Jadhav", PlayerPosition.Defender, False),
            ("7", "Siddharth Pawar", PlayerPosition.AllRounder, False),
            ("9", "Omkar Shinde", PlayerPosition.Attacker, False),
            ("11", "Yash Patil", PlayerPosition.Attacker, False),
            ("13", "Nikhil More", PlayerPosition.AllRounder, False),
            ("15", "Pratik Sawant", PlayerPosition.Defender, False),
            ("18", "Kunal Joshi", PlayerPosition.AllRounder, False),
        ]
        for jersey, name, pos, captain in maha_players:
            db.add(
                Player(
                    team_id=maha.id,
                    jersey_no=jersey,
                    full_name=name,
                    display_name=name.split()[0],
                    position=pos,
                    status=PlayerStatus.Active,
                    is_captain=captain,
                    registered_on=date(2026, 11, 10),
                )
            )
        for idx, (jersey, name) in enumerate(
            [("1", "Kiran Hegde"), ("5", "Manoj Shetty"), ("8", "Rahul Nair"), ("10", "Vikram Rao"), ("12", "Sagar Bhat"), ("17", "Darshan Gowda")],
            start=1,
        ):
            db.add(
                Player(
                    team_id=karnataka.id,
                    jersey_no=jersey,
                    full_name=name,
                    display_name=name.split()[0],
                    position=PlayerPosition.Goalkeeper if idx == 1 else PlayerPosition.AllRounder,
                    is_captain=idx == 1,
                    registered_on=date(2026, 11, 11),
                )
            )

        _user(db, "teamadmin@rollball.test", "Aarav Deshmukh", AccountRole.TeamAdmin, maha)
        _user(db, "coach@rollball.test", "Rajesh Patil", AccountRole.Coach, maha)
        _user(db, "player@rollball.test", "Arjun Deshmukh", AccountRole.Player, maha)
        _user(db, "matchadmin@rollball.test", "Neha Kulkarni", AccountRole.MatchAdmin)
        _user(db, "committee@rollball.test", "Dr. Meera Joshi", AccountRole.Committee)

        competition = Competition(
            name="National Roll Ball Championship 2026",
            season_year=2026,
            organizer="National Roll Ball Federation",
        )
        db.add(competition)
        db.flush()

        tournament = Tournament(
            competition_id=competition.id,
            name="National Roll Ball Championship 2026",
            category=MatchCategory.Men,
            age_group=AgeGroup.Senior_Above17,
            format=TournamentFormat.GroupKnockout,
            organizer="National Roll Ball Federation",
            start_date=date(2026, 12, 18),
            end_date=date(2026, 12, 20),
            primary_venue_id=pune.id,
            primary_venue_city="Pune",
            court_count=2,
            rules_preset_id=sen.id if sen else None,
            status=TournamentStatus.Active,
            created_by=db.scalar(select(User).where(User.email == "committee@rollball.test")).id,
        )
        db.add(tournament)
        db.flush()
        for idx, team in enumerate([maha, karnataka, delhi, kerala], start=1):
            db.add(
                TournamentTeam(
                    tournament_id=tournament.id,
                    team_id=team.id,
                    seed_no=idx,
                    status=TournamentTeamStatus.Registered,
                )
            )
        db.add_all(
            [
                TournamentVenue(tournament_id=tournament.id, venue_id=pune.id),
                TournamentVenue(tournament_id=tournament.id, venue_id=ahmedabad.id),
            ]
        )
        for slot in [time(9, 0), time(10, 0), time(11, 0), time(14, 0), time(15, 0), time(16, 0)]:
            db.add(TournamentSlot(tournament_id=tournament.id, start_time=slot))
        db.commit()
        db.refresh(tournament)

        generate_fixtures(
            db,
            tournament,
            GenerateFixturesRequest(
                start_date="2026-12-18",
                end_date="2026-12-20",
                venue_ids=[pune.id],
                slots=["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"],
                court_count=2,
                randomize=True,
            ),
            user_id=tournament.created_by,
        )
        print("Seed complete.")
        print("Demo logins (password: rollball):")
        for email in [
            "teamadmin@rollball.test",
            "coach@rollball.test",
            "player@rollball.test",
            "matchadmin@rollball.test",
            "committee@rollball.test",
        ]:
            print(f"  - {email}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
