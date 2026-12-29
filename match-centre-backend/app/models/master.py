from sqlalchemy import Boolean, Column, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import Timestamps


class Tournament(Base, Timestamps):
    __tablename__ = "tournaments"
    id = Column(String(40), primary_key=True)
    name = Column(String(190), nullable=False)
    city = Column(String(120), nullable=False, default="")
    start_date = Column(String(10), nullable=False, default="")  # ISO yyyy-mm-dd
    end_date = Column(String(10), nullable=False, default="")
    category = Column(String(20), nullable=False, default="Men")
    age_group = Column(String(30), nullable=False, default="Senior")
    status = Column(String(20), nullable=False, default="active", index=True)  # draft | active | completed
    created_by = Column(ForeignKey("users.id"))


class AdminTournament(Base):
    """Which tournaments an Admin manages (their assigned scope)."""
    __tablename__ = "admin_tournaments"
    user_id = Column(ForeignKey("users.id"), primary_key=True)
    tournament_id = Column(ForeignKey("tournaments.id"), primary_key=True)


class Team(Base, Timestamps):
    __tablename__ = "teams"
    id = Column(String(40), primary_key=True)
    name = Column(String(120), nullable=False, unique=True)
    code = Column(String(8), nullable=False, unique=True)
    color = Column(String(9), nullable=False, default="#1F2937")
    coach = Column(String(120), nullable=False, default="")
    manager = Column(String(120), nullable=False, default="")
    is_active = Column(Boolean, nullable=False, default=True)
    members = relationship("TeamPlayer", back_populates="team", order_by="TeamPlayer.id")


class Player(Base, Timestamps):
    __tablename__ = "players"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)
    registration_no = Column(String(40), unique=True)


class TeamPlayer(Base, Timestamps):
    """Membership. Rows are closed (active=False) rather than deleted."""
    __tablename__ = "team_players"
    id = Column(Integer, primary_key=True)
    team_id = Column(ForeignKey("teams.id"), nullable=False, index=True)
    player_id = Column(ForeignKey("players.id"), nullable=False, index=True)
    jersey = Column(String(4), nullable=False)
    is_starter = Column(Boolean, nullable=False, default=False)
    is_gk = Column(Boolean, nullable=False, default=False)
    is_captain = Column(Boolean, nullable=False, default=False)
    active = Column(Boolean, nullable=False, default=True)
    team = relationship(Team, back_populates="members")
    player = relationship(Player, lazy="joined")


class TournamentTeam(Base):
    __tablename__ = "tournament_teams"
    tournament_id = Column(ForeignKey("tournaments.id"), primary_key=True)
    team_id = Column(ForeignKey("teams.id"), primary_key=True)


class Stage(Base, Timestamps):
    __tablename__ = "tournament_stages"
    __table_args__ = (UniqueConstraint("tournament_id", "name"),)
    id = Column(Integer, primary_key=True)
    tournament_id = Column(ForeignKey("tournaments.id"), nullable=False, index=True)
    name = Column(String(80), nullable=False)
    position = Column(Integer, nullable=False, default=0)
