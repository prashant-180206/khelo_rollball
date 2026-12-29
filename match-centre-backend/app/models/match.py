from sqlalchemy import BigInteger, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import Timestamps, utcnow


class Match(Base, Timestamps):
    __tablename__ = "matches"
    id = Column(String(40), primary_key=True)
    tournament_id = Column(ForeignKey("tournaments.id"), nullable=False, index=True)
    stage_id = Column(ForeignKey("tournament_stages.id"), nullable=False, index=True)
    match_no = Column(String(12), nullable=False)
    venue = Column(String(190), nullable=False, default="")
    court = Column(String(20), nullable=False, default="1")
    date = Column(String(10), nullable=False, index=True)
    time = Column(String(5), nullable=False)
    # scheduled | ready | live | final | cancelled | abandoned
    status = Column(String(20), nullable=False, default="scheduled", index=True)
    score_a = Column(Integer, nullable=False, default=0)
    score_b = Column(Integer, nullable=False, default=0)
    last_seq = Column(Integer, nullable=False, default=0)
    created_by = Column(ForeignKey("users.id"))
    tournament = relationship("Tournament", lazy="joined")
    stage = relationship("Stage", lazy="joined")
    participants = relationship("MatchParticipant", lazy="selectin", cascade="all, delete-orphan")

    def team(self, side: str):
        return next(p.team for p in self.participants if p.side == side)


class MatchParticipant(Base):
    __tablename__ = "match_participants"
    __table_args__ = (UniqueConstraint("match_id", "team_id"),)
    match_id = Column(ForeignKey("matches.id"), primary_key=True)
    side = Column(String(1), primary_key=True)  # A | B
    team_id = Column(ForeignKey("teams.id"), nullable=False, index=True)
    team = relationship("Team", lazy="joined")


class Assignment(Base):
    """Scorer / timekeeper assignment. Removed rows stay as history."""
    __tablename__ = "scorer_assignments"
    id = Column(Integer, primary_key=True)
    match_id = Column(ForeignKey("matches.id"), nullable=False, index=True)
    user_id = Column(ForeignKey("users.id"), nullable=False, index=True)
    duty = Column(String(20), nullable=False)  # scorer | timekeeper
    assigned_by = Column(ForeignKey("users.id"), nullable=False)
    assigned_at = Column(DateTime, nullable=False, default=utcnow)
    removed_by = Column(ForeignKey("users.id"))
    removed_at = Column(DateTime)
    user = relationship("User", foreign_keys=[user_id], lazy="joined")


class MatchEvent(Base):
    """Append-only event log. Corrections are new events (UNDO, EDIT)."""
    __tablename__ = "match_events"
    __table_args__ = (UniqueConstraint("match_id", "seq"), UniqueConstraint("match_id", "action_id"))
    id = Column(Integer, primary_key=True)
    match_id = Column(ForeignKey("matches.id"), nullable=False, index=True)
    seq = Column(Integer, nullable=False)
    action_id = Column(String(64), nullable=False)
    type = Column(String(30), nullable=False)
    ts = Column(BigInteger, nullable=False)  # device time in ms, server-aligned
    payload = Column(Text(16_000_000), nullable=False)  # JSON
    actor_id = Column(ForeignKey("users.id"))
    created_at = Column(DateTime, nullable=False, default=utcnow)


class MatchResult(Base):
    """One row per result change, so the history of a result is kept."""
    __tablename__ = "match_results"
    id = Column(Integer, primary_key=True)
    match_id = Column(ForeignKey("matches.id"), nullable=False, index=True)
    score_a = Column(Integer, nullable=False)
    score_b = Column(Integer, nullable=False)
    winner = Column(String(4), nullable=False)  # A | B | draw
    status = Column(String(20), nullable=False)  # provisional | official | reopened
    code = Column(String(40))
    changed_by = Column(ForeignKey("users.id"))
    changed_at = Column(DateTime, nullable=False, default=utcnow)
