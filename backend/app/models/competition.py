from __future__ import annotations

from sqlalchemy import Boolean, Column, Date, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import Timestamps, UUIDPrimaryKey, enum_col
from app.models.enums import (
    AgeGroup,
    MatchCategory,
    PlayerPosition,
    PlayerStatus,
    TeamApprovalStatus,
    TimingPreset,
)


class Competition(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "competitions"

    name = Column(String(190), nullable=False)
    season_year = Column(Integer, nullable=False)
    organizer = Column(String(190), nullable=False, default="")

    tournaments = relationship("Tournament", back_populates="competition")


class Venue(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "venues"

    name = Column(String(190), nullable=False)
    city = Column(String(120), nullable=False, default="")

    courts = relationship("Court", back_populates="venue", cascade="all, delete-orphan", order_by="Court.label")


class Court(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "courts"
    __table_args__ = (UniqueConstraint("venue_id", "label", name="uq_court_venue_label"),)

    venue_id = Column(String(36), ForeignKey("venues.id", ondelete="CASCADE"), nullable=False, index=True)
    label = Column(String(80), nullable=False)

    venue = relationship("Venue", back_populates="courts")
    matches = relationship("Match", back_populates="court")


class Team(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "teams"

    name = Column(String(190), nullable=False, unique=True)
    short_code = Column(String(12), nullable=False, unique=True)
    color_hex = Column(String(9), nullable=False, default="#2563eb")
    city = Column(String(120), nullable=False, default="")
    state = Column(String(120), nullable=False, default="")
    home_venue = Column(String(190), nullable=False, default="")
    category = enum_col(MatchCategory, nullable=False, default=MatchCategory.Men)
    age_group = enum_col(AgeGroup, nullable=False, default=AgeGroup.Senior_Above17)
    contact_email = Column(String(190), nullable=False, default="")
    contact_phone = Column(String(40), nullable=False, default="")
    registered_on = Column(Date, nullable=True)
    approval_status = enum_col(TeamApprovalStatus, nullable=False, default=TeamApprovalStatus.Pending, index=True)
    committee_note = Column(Text, nullable=True)
    # Team profile fields shown on the Expo team screen.  Kept here because the
    # schema has no team-level officials table outside of a match roster.
    coach_name = Column(String(120), nullable=False, default="Not appointed yet")
    manager_name = Column(String(120), nullable=False, default="")
    is_active = Column(Boolean, nullable=False, default=True)

    players = relationship("Player", back_populates="team", cascade="all, delete-orphan")
    reviews = relationship("TeamReview", back_populates="team", cascade="all, delete-orphan")
    users = relationship("User", back_populates="team")
    tournament_teams = relationship("TournamentTeam", back_populates="team", cascade="all, delete-orphan")


class Player(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "players"
    __table_args__ = (UniqueConstraint("team_id", "jersey_no", name="uq_player_team_jersey"),)

    team_id = Column(String(36), ForeignKey("teams.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    jersey_no = Column(String(12), nullable=False)
    full_name = Column(String(190), nullable=False)
    display_name = Column(String(190), nullable=False, default="")
    position = enum_col(PlayerPosition, nullable=False, default=PlayerPosition.AllRounder)
    date_of_birth = Column(Date, nullable=True)
    phone = Column(String(40), nullable=False, default="")
    email = Column(String(190), nullable=False, default="")
    guardian_name = Column(String(190), nullable=False, default="")
    guardian_phone = Column(String(40), nullable=False, default="")
    status = enum_col(PlayerStatus, nullable=False, default=PlayerStatus.Active, index=True)
    is_captain = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)
    registered_on = Column(Date, nullable=True)
    notes = Column(Text, nullable=False, default="")

    team = relationship("Team", back_populates="players")
    user = relationship("User", foreign_keys=[user_id])


class RulePreset(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "rule_presets"

    name = enum_col(TimingPreset, nullable=False, unique=True)
    age_group = enum_col(AgeGroup, nullable=False)
    half_duration_min = Column(Integer, nullable=False, default=25)
    half_time_interval_min = Column(Integer, nullable=False, default=10)
    timeouts_per_half = Column(Integer, nullable=False, default=2)
    timeout_duration_sec = Column(Integer, nullable=False, default=60)
    note = Column(String(255), nullable=False, default="")
