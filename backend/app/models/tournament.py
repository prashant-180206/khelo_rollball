from __future__ import annotations

from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, String, Time, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import Timestamps, UUIDPrimaryKey, enum_col, utcnow
from app.models.enums import (
    AgeGroup,
    MatchCategory,
    TournamentFormat,
    TournamentStatus,
    TournamentTeamStatus,
)


class Tournament(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "tournaments"

    competition_id = Column(String(36), ForeignKey("competitions.id", ondelete="SET NULL"), nullable=True, index=True)
    name = Column(String(190), nullable=False)
    category = enum_col(MatchCategory, nullable=False, default=MatchCategory.Men)
    age_group = enum_col(AgeGroup, nullable=False, default=AgeGroup.Senior_Above17)
    format = enum_col(TournamentFormat, nullable=False, default=TournamentFormat.Knockout)
    organizer = Column(String(190), nullable=False, default="Match Handling Committee")
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    primary_venue_id = Column(String(36), ForeignKey("venues.id", ondelete="SET NULL"), nullable=True)
    primary_venue_city = Column(String(120), nullable=False, default="")
    court_count = Column(Integer, nullable=False, default=1)
    rules_preset_id = Column(String(36), ForeignKey("rule_presets.id", ondelete="SET NULL"), nullable=True)
    status = enum_col(TournamentStatus, nullable=False, default=TournamentStatus.Draft, index=True)
    generated_on = Column(Date, nullable=True)
    created_by = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    competition = relationship("Competition", back_populates="tournaments")
    primary_venue = relationship("Venue", lazy="joined")
    rules_preset = relationship("RulePreset", lazy="joined")
    creator = relationship("User", foreign_keys=[created_by])
    teams = relationship("TournamentTeam", back_populates="tournament", cascade="all, delete-orphan")
    stages = relationship(
        "TournamentStage",
        back_populates="tournament",
        cascade="all, delete-orphan",
        order_by="TournamentStage.position",
    )
    venues = relationship("TournamentVenue", back_populates="tournament", cascade="all, delete-orphan")
    slots = relationship(
        "TournamentSlot", back_populates="tournament", cascade="all, delete-orphan", order_by="TournamentSlot.start_time"
    )
    matches = relationship("Match", back_populates="tournament")


class TournamentTeam(Base):
    __tablename__ = "tournament_teams"

    tournament_id = Column(String(36), ForeignKey("tournaments.id", ondelete="CASCADE"), primary_key=True)
    team_id = Column(String(36), ForeignKey("teams.id", ondelete="CASCADE"), primary_key=True)
    seed_no = Column(Integer, nullable=True)
    group_label = Column(String(40), nullable=True)
    status = enum_col(TournamentTeamStatus, nullable=False, default=TournamentTeamStatus.Registered)
    registered_at = Column(DateTime, nullable=False, default=utcnow)

    tournament = relationship("Tournament", back_populates="teams")
    team = relationship("Team", back_populates="tournament_teams", lazy="joined")


class TournamentStage(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "tournament_stages"

    tournament_id = Column(String(36), ForeignKey("tournaments.id", ondelete="CASCADE"), nullable=False, index=True)
    parent_stage_id = Column(String(36), ForeignKey("tournament_stages.id", ondelete="SET NULL"), nullable=True)
    name = Column(String(120), nullable=False)
    position = Column(Integer, nullable=False, default=0)

    tournament = relationship("Tournament", back_populates="stages")
    parent = relationship("TournamentStage", remote_side="TournamentStage.id")
    groups = relationship("TournamentGroup", back_populates="stage", cascade="all, delete-orphan")
    matches = relationship("Match", back_populates="tournament_stage")


class TournamentGroup(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "tournament_groups"

    tournament_stage_id = Column(
        String(36), ForeignKey("tournament_stages.id", ondelete="CASCADE"), nullable=False, index=True
    )
    label = Column(String(40), nullable=False)

    stage = relationship("TournamentStage", back_populates="groups")
    matches = relationship("Match", back_populates="tournament_group")


class TournamentVenue(Base):
    __tablename__ = "tournament_venues"

    tournament_id = Column(String(36), ForeignKey("tournaments.id", ondelete="CASCADE"), primary_key=True)
    venue_id = Column(String(36), ForeignKey("venues.id", ondelete="CASCADE"), primary_key=True)

    tournament = relationship("Tournament", back_populates="venues")
    venue = relationship("Venue", lazy="joined")


class TournamentSlot(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "tournament_slots"
    __table_args__ = (UniqueConstraint("tournament_id", "start_time", name="uq_tournament_slot_time"),)

    tournament_id = Column(String(36), ForeignKey("tournaments.id", ondelete="CASCADE"), nullable=False, index=True)
    start_time = Column(Time, nullable=False)

    tournament = relationship("Tournament", back_populates="slots")
