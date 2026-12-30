from __future__ import annotations

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    Time,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base
from app.models.common import Timestamps, UUIDPrimaryKey, enum_col, new_id, utcnow
from app.models.enums import (
    AgeGroup,
    BuzzerStatus,
    EventStatus,
    EventType,
    MatchCategory,
    MatchOfficialRole,
    MatchStage,
    MatchStatus,
    PeriodCode,
    PeriodStatus,
    PlayerStatus,
    ScoresheetStatus,
    SignoffRole,
    SquadRole,
    SuspensionStatus,
    TeamDisplayLabel,
    TeamOfficialRole,
    TeamSide,
    TimeoutStatus,
    TimerStatus,
    TimingPreset,
    TossChoice,
    VerificationCheck,
)


class Match(Base, UUIDPrimaryKey, Timestamps):
    __tablename__ = "matches"

    match_code = Column(String(80), nullable=False, unique=True, index=True)
    match_no = Column(String(40), nullable=False, default="")
    competition_id = Column(String(36), ForeignKey("competitions.id"), nullable=False, index=True)
    tournament_id = Column(String(36), ForeignKey("tournaments.id", ondelete="SET NULL"), nullable=True, index=True)
    tournament_stage_id = Column(
        String(36), ForeignKey("tournament_stages.id", ondelete="SET NULL"), nullable=True, index=True
    )
    tournament_group_id = Column(
        String(36), ForeignKey("tournament_groups.id", ondelete="SET NULL"), nullable=True
    )
    court_id = Column(String(36), ForeignKey("courts.id"), nullable=False, index=True)
    category = enum_col(MatchCategory, nullable=False, default=MatchCategory.Men)
    age_group = enum_col(AgeGroup, nullable=False, default=AgeGroup.Senior_Above17)
    stage = enum_col(MatchStage, nullable=False, default=MatchStage.Group)
    scheduled_date = Column(Date, nullable=True)
    start_time = Column(Time, nullable=True)
    status = enum_col(MatchStatus, nullable=False, default=MatchStatus.Scheduled, index=True)
    toss_won_by_team_id = Column(String(36), ForeignKey("teams.id", ondelete="SET NULL"), nullable=True)
    toss_choice = enum_col(TossChoice, nullable=True)
    winner_team_id = Column(String(36), ForeignKey("teams.id", ondelete="SET NULL"), nullable=True)
    grand_goal_player_id = Column(String(36), ForeignKey("players.id", ondelete="SET NULL"), nullable=True)

    competition = relationship("Competition", lazy="joined")
    tournament = relationship("Tournament", back_populates="matches")
    tournament_stage = relationship("TournamentStage", back_populates="matches")
    tournament_group = relationship("TournamentGroup", back_populates="matches")
    court = relationship("Court", back_populates="matches", lazy="joined")
    toss_winner = relationship("Team", foreign_keys=[toss_won_by_team_id])
    winner = relationship("Team", foreign_keys=[winner_team_id])
    grand_goal_player = relationship("Player", foreign_keys=[grand_goal_player_id])
    rule = relationship("MatchRule", back_populates="match", uselist=False, cascade="all, delete-orphan")
    live_state = relationship("MatchLiveState", back_populates="match", uselist=False, cascade="all, delete-orphan")
    participants = relationship(
        "MatchParticipant", back_populates="match", cascade="all, delete-orphan", order_by="MatchParticipant.side"
    )
    periods = relationship(
        "MatchPeriod", back_populates="match", cascade="all, delete-orphan", order_by="MatchPeriod.sequence_no"
    )
    officials = relationship("MatchOfficial", back_populates="match", cascade="all, delete-orphan")
    events = relationship(
        "MatchEvent", back_populates="match", cascade="all, delete-orphan", order_by="MatchEvent.sequence_no"
    )
    timeouts = relationship("Timeout", back_populates="match", cascade="all, delete-orphan")
    scoresheet = relationship("Scoresheet", back_populates="match", uselist=False, cascade="all, delete-orphan")


class MatchRule(Base, UUIDPrimaryKey):
    __tablename__ = "match_rules"

    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    preset_id = Column(String(36), ForeignKey("rule_presets.id", ondelete="SET NULL"), nullable=True)
    preset_name = enum_col(TimingPreset, nullable=False, default=TimingPreset.Senior)
    half_duration_min = Column(Integer, nullable=False, default=25)
    half_time_interval_min = Column(Integer, nullable=False, default=10)
    timeouts_per_half_per_team = Column(Integer, nullable=False, default=2)
    timeout_duration_sec = Column(Integer, nullable=False, default=60)
    extra_time_enabled = Column(Boolean, nullable=False, default=True)
    extra_time_timeouts_enabled = Column(Boolean, nullable=False, default=True)
    yellow_card_suspension_min = Column(Integer, nullable=False, default=2)
    personal_fouls_send_off = Column(Integer, nullable=False, default=3)
    team_foul_penalty_threshold = Column(Integer, nullable=False, default=5)

    match = relationship("Match", back_populates="rule")
    preset = relationship("RulePreset", lazy="joined")


class MatchParticipant(Base, UUIDPrimaryKey):
    __tablename__ = "match_participants"
    __table_args__ = (
        UniqueConstraint("match_id", "team_id", name="uq_match_participant_team"),
        UniqueConstraint("match_id", "side", name="uq_match_participant_side"),
    )

    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    team_id = Column(String(36), ForeignKey("teams.id"), nullable=False, index=True)
    side = enum_col(TeamSide, nullable=False)
    display_label = enum_col(TeamDisplayLabel, nullable=False)
    score = Column(Integer, nullable=False, default=0)
    team_fouls = Column(Integer, nullable=False, default=0)
    timeouts_used = Column(Integer, nullable=False, default=0)
    timeouts_allowed = Column(Integer, nullable=False, default=2)
    possession_seconds = Column(Integer, nullable=False, default=0)
    possession_pct = Column(Numeric(5, 2), nullable=False, default=0)
    is_winner = Column(Boolean, nullable=False, default=False)

    match = relationship("Match", back_populates="participants")
    team = relationship("Team", lazy="joined")
    players = relationship("MatchPlayer", back_populates="participant", cascade="all, delete-orphan")
    officials = relationship("TeamOfficial", back_populates="participant", cascade="all, delete-orphan")
    timeouts = relationship("Timeout", back_populates="participant")

    @property
    def team_name(self) -> str:
        return self.team.name if self.team else ""


class MatchPlayer(Base, UUIDPrimaryKey):
    __tablename__ = "match_players"
    __table_args__ = (
        UniqueConstraint("match_participant_id", "player_id", name="uq_match_player_participant_player"),
    )

    match_participant_id = Column(
        String(36), ForeignKey("match_participants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    player_id = Column(String(36), ForeignKey("players.id"), nullable=False, index=True)
    jersey_no = Column(String(12), nullable=False)
    name_snapshot = Column(String(190), nullable=False)
    squad_role = enum_col(SquadRole, nullable=False, default=SquadRole.StartingSix)
    is_captain = Column(Boolean, nullable=False, default=False)
    is_goalkeeper = Column(Boolean, nullable=False, default=False)
    status = enum_col(PlayerStatus, nullable=False, default=PlayerStatus.Active)
    suspension_remaining_secs = Column(Integer, nullable=False, default=0)

    participant = relationship("MatchParticipant", back_populates="players")
    player = relationship("Player", lazy="joined")
    stat = relationship("PlayerMatchStat", back_populates="match_player", uselist=False, cascade="all, delete-orphan")
    suspensions = relationship("PlayerSuspension", back_populates="match_player", cascade="all, delete-orphan")
    events = relationship("MatchEvent", foreign_keys="MatchEvent.match_player_id", back_populates="match_player")
    assist_events = relationship(
        "MatchEvent", foreign_keys="MatchEvent.assist_match_player_id", back_populates="assist_match_player"
    )
    signoffs = relationship("ScoresheetSignoff", back_populates="match_player")


class PlayerMatchStat(Base, UUIDPrimaryKey):
    __tablename__ = "player_match_stats"

    match_player_id = Column(
        String(36), ForeignKey("match_players.id", ondelete="CASCADE"), nullable=False, unique=True, index=True
    )
    goals_p1 = Column(Integer, nullable=False, default=0)
    goals_p2 = Column(Integer, nullable=False, default=0)
    goals_p3 = Column(Integer, nullable=False, default=0)
    goals_p4 = Column(Integer, nullable=False, default=0)
    assists = Column(Integer, nullable=False, default=0)
    personal_fouls = Column(Integer, nullable=False, default=0)
    other_fouls = Column(Integer, nullable=False, default=0)
    yellow_cards = Column(Integer, nullable=False, default=0)
    red_cards = Column(Integer, nullable=False, default=0)

    match_player = relationship("MatchPlayer", back_populates="stat")

    @property
    def total_goals(self) -> int:
        return self.goals_p1 + self.goals_p2 + self.goals_p3 + self.goals_p4


class TeamOfficial(Base, UUIDPrimaryKey):
    __tablename__ = "team_officials"

    match_participant_id = Column(
        String(36), ForeignKey("match_participants.id", ondelete="CASCADE"), nullable=False, index=True
    )
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    role = enum_col(TeamOfficialRole, nullable=False)
    name = Column(String(190), nullable=False)

    participant = relationship("MatchParticipant", back_populates="officials")
    user = relationship("User", lazy="joined")


class MatchOfficial(Base, UUIDPrimaryKey):
    __tablename__ = "match_officials"

    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    role = enum_col(MatchOfficialRole, nullable=False)
    name = Column(String(190), nullable=False)

    match = relationship("Match", back_populates="officials")
    user = relationship("User", lazy="joined")
    signoffs = relationship("ScoresheetSignoff", back_populates="match_official")


class MatchPeriod(Base, UUIDPrimaryKey):
    __tablename__ = "match_periods"
    __table_args__ = (UniqueConstraint("match_id", "sequence_no", name="uq_match_period_sequence"),)

    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    sequence_no = Column(Integer, nullable=False)
    code = enum_col(PeriodCode, nullable=False)
    label = Column(String(80), nullable=False)
    short_code = Column(String(20), nullable=False)
    duration_min = Column(Integer, nullable=False, default=25)
    is_extra_time = Column(Boolean, nullable=False, default=False)
    status = enum_col(PeriodStatus, nullable=False, default=PeriodStatus.Pending)
    home_goals = Column(Integer, nullable=False, default=0)
    away_goals = Column(Integer, nullable=False, default=0)
    started_at = Column(DateTime, nullable=True)
    ended_at = Column(DateTime, nullable=True)

    match = relationship("Match", back_populates="periods")
    events = relationship("MatchEvent", back_populates="period")
    timeouts = relationship("Timeout", back_populates="period")


class MatchLiveState(Base):
    __tablename__ = "match_live_states"

    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), primary_key=True)
    current_period_id = Column(String(36), ForeignKey("match_periods.id", ondelete="SET NULL"), nullable=True)
    timer_status = enum_col(TimerStatus, nullable=False, default=TimerStatus.Ready)
    clock_remaining_secs = Column(Integer, nullable=False, default=0)
    clock_elapsed_secs = Column(Integer, nullable=False, default=0)
    period_label = Column(String(80), nullable=False, default="")
    period_short = Column(String(20), nullable=False, default="")
    active_possession_participant_id = Column(
        String(36), ForeignKey("match_participants.id", ondelete="SET NULL"), nullable=True
    )
    buzzer_status = enum_col(BuzzerStatus, nullable=False, default=BuzzerStatus.Ready)
    last_event_id = Column(
        String(36),
        ForeignKey("match_events.id", ondelete="SET NULL", name="fk_live_state_last_event"),
        nullable=True,
    )
    updated_at = Column(DateTime, nullable=False, default=utcnow, onupdate=utcnow)

    match = relationship("Match", back_populates="live_state")
    current_period = relationship("MatchPeriod", foreign_keys=[current_period_id], lazy="joined")
    active_possession = relationship("MatchParticipant", foreign_keys=[active_possession_participant_id])
    last_event = relationship("MatchEvent", foreign_keys=[last_event_id], post_update=True)


class MatchEvent(Base, UUIDPrimaryKey):
    __tablename__ = "match_events"
    __table_args__ = (UniqueConstraint("match_id", "sequence_no", name="uq_match_event_sequence"),)

    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    match_period_id = Column(
        String(36), ForeignKey("match_periods.id", ondelete="CASCADE"), nullable=False, index=True
    )
    sequence_no = Column(Integer, nullable=False)
    game_clock_secs = Column(Integer, nullable=False, default=0)
    event_type = enum_col(EventType, nullable=False)
    match_participant_id = Column(
        String(36), ForeignKey("match_participants.id", ondelete="SET NULL"), nullable=True
    )
    match_player_id = Column(String(36), ForeignKey("match_players.id", ondelete="SET NULL"), nullable=True)
    assist_match_player_id = Column(
        String(36), ForeignKey("match_players.id", ondelete="SET NULL"), nullable=True
    )
    title = Column(String(190), nullable=False)
    detail = Column(String(255), nullable=False, default="")
    result_text = Column(String(190), nullable=False, default="")
    home_score_after = Column(Integer, nullable=False, default=0)
    away_score_after = Column(Integer, nullable=False, default=0)
    suspension_secs = Column(Integer, nullable=False, default=0)
    status = enum_col(EventStatus, nullable=False, default=EventStatus.Active)
    created_at = Column(DateTime, nullable=False, default=utcnow)

    match = relationship("Match", back_populates="events")
    period = relationship("MatchPeriod", back_populates="events")
    participant = relationship("MatchParticipant", foreign_keys=[match_participant_id])
    match_player = relationship("MatchPlayer", foreign_keys=[match_player_id], back_populates="events")
    assist_match_player = relationship(
        "MatchPlayer", foreign_keys=[assist_match_player_id], back_populates="assist_events"
    )
    suspension = relationship("PlayerSuspension", back_populates="trigger_event", uselist=False)


class Timeout(Base, UUIDPrimaryKey):
    __tablename__ = "timeouts"

    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, index=True)
    match_participant_id = Column(
        String(36), ForeignKey("match_participants.id", ondelete="CASCADE"), nullable=False
    )
    match_period_id = Column(String(36), ForeignKey("match_periods.id", ondelete="CASCADE"), nullable=False)
    started_clock_secs = Column(Integer, nullable=False, default=0)
    duration_sec = Column(Integer, nullable=False, default=60)
    status = enum_col(TimeoutStatus, nullable=False, default=TimeoutStatus.Running)
    ended_at = Column(DateTime, nullable=True)

    match = relationship("Match", back_populates="timeouts")
    participant = relationship("MatchParticipant", back_populates="timeouts")
    period = relationship("MatchPeriod", back_populates="timeouts")


class PlayerSuspension(Base, UUIDPrimaryKey):
    __tablename__ = "player_suspensions"

    match_player_id = Column(
        String(36), ForeignKey("match_players.id", ondelete="CASCADE"), nullable=False, index=True
    )
    trigger_event_id = Column(String(36), ForeignKey("match_events.id", ondelete="CASCADE"), nullable=False)
    started_clock_secs = Column(Integer, nullable=False, default=0)
    duration_sec = Column(Integer, nullable=False, default=0)
    ends_clock_secs = Column(Integer, nullable=False, default=0)
    status = enum_col(SuspensionStatus, nullable=False, default=SuspensionStatus.Active)

    match_player = relationship("MatchPlayer", back_populates="suspensions")
    trigger_event = relationship("MatchEvent", back_populates="suspension")


class Scoresheet(Base, UUIDPrimaryKey):
    __tablename__ = "scoresheets"

    match_id = Column(String(36), ForeignKey("matches.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    match_code = Column(String(80), nullable=False, default="")
    status = enum_col(ScoresheetStatus, nullable=False, default=ScoresheetStatus.Draft)
    remarks = Column(String(500), nullable=False, default="")
    generated_at = Column(DateTime, nullable=False, default=utcnow)
    verified_at = Column(DateTime, nullable=True)

    match = relationship("Match", back_populates="scoresheet")
    signoffs = relationship("ScoresheetSignoff", back_populates="scoresheet", cascade="all, delete-orphan")
    verifications = relationship(
        "ScoresheetVerification", back_populates="scoresheet", cascade="all, delete-orphan"
    )


class ScoresheetSignoff(Base, UUIDPrimaryKey):
    __tablename__ = "scoresheet_signoffs"
    __table_args__ = (UniqueConstraint("scoresheet_id", "role_code", name="uq_scoresheet_signoff_role"),)

    scoresheet_id = Column(
        String(36), ForeignKey("scoresheets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    role_code = enum_col(SignoffRole, nullable=False)
    role_label = Column(String(120), nullable=False, default="")
    signer_name = Column(String(190), nullable=False, default="")
    match_player_id = Column(String(36), ForeignKey("match_players.id", ondelete="SET NULL"), nullable=True)
    match_official_id = Column(String(36), ForeignKey("match_officials.id", ondelete="SET NULL"), nullable=True)
    is_signed = Column(Boolean, nullable=False, default=False)
    signed_at = Column(DateTime, nullable=True)
    signature_svg = Column(Text, nullable=False, default="")

    scoresheet = relationship("Scoresheet", back_populates="signoffs")
    match_player = relationship("MatchPlayer", back_populates="signoffs")
    match_official = relationship("MatchOfficial", back_populates="signoffs")


class ScoresheetVerification(Base, UUIDPrimaryKey):
    __tablename__ = "scoresheet_verifications"
    __table_args__ = (UniqueConstraint("scoresheet_id", "check_code", name="uq_scoresheet_verification_check"),)

    scoresheet_id = Column(
        String(36), ForeignKey("scoresheets.id", ondelete="CASCADE"), nullable=False, index=True
    )
    check_code = enum_col(VerificationCheck, nullable=False)
    label = Column(String(190), nullable=False, default="")
    value_text = Column(String(190), nullable=False, default="")
    passed = Column(Boolean, nullable=False, default=False)
    checked_at = Column(DateTime, nullable=False, default=utcnow)

    scoresheet = relationship("Scoresheet", back_populates="verifications")
