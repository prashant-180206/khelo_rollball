from __future__ import annotations

from pydantic import Field

from app.models.enums import (
    AgeGroup,
    EventType,
    MatchCategory,
    MatchOfficialRole,
    MatchStage,
    MatchStatus,
    PlayerStatus,
    ScoresheetStatus,
    SignoffRole,
    SquadRole,
    TeamDisplayLabel,
    TeamOfficialRole,
    TeamSide,
    TimingPreset,
)
from app.schemas.auth import BaseSchema


class MatchCreate(BaseSchema):
    match_code: str | None = None
    match_no: str = ""
    competition_id: str
    tournament_id: str | None = None
    tournament_stage_id: str | None = None
    tournament_group_id: str | None = None
    court_id: str
    category: MatchCategory = MatchCategory.Men
    age_group: AgeGroup = AgeGroup.Senior_Above17
    stage: MatchStage = MatchStage.Group
    scheduled_date: str | None = None
    start_time: str | None = None
    status: MatchStatus = MatchStatus.Scheduled
    home_team_id: str | None = None
    away_team_id: str | None = None
    rules_preset_id: str | None = None


class MatchUpdate(BaseSchema):
    match_no: str | None = None
    court_id: str | None = None
    category: MatchCategory | None = None
    age_group: AgeGroup | None = None
    stage: MatchStage | None = None
    scheduled_date: str | None = None
    start_time: str | None = None
    status: MatchStatus | None = None
    tournament_id: str | None = None
    tournament_stage_id: str | None = None
    tournament_group_id: str | None = None


class MatchSetupRequest(BaseSchema):
    court_id: str | None = None
    scheduled_date: str | None = None
    start_time: str | None = None
    home_team_id: str | None = None
    away_team_id: str | None = None
    toss_won_by_team_id: str | None = None
    toss_choice: str | None = None
    status: MatchStatus | None = None
    grand_goal_player_id: str | None = None


class MatchRuleUpdate(BaseSchema):
    preset_id: str | None = None
    preset_name: TimingPreset | None = None
    half_duration_min: int | None = None
    half_time_interval_min: int | None = None
    timeouts_per_half_per_team: int | None = None
    timeout_duration_sec: int | None = None
    extra_time_enabled: bool | None = None
    extra_time_timeouts_enabled: bool | None = None
    yellow_card_suspension_min: int | None = None
    personal_fouls_send_off: int | None = None
    team_foul_penalty_threshold: int | None = None


class ParticipantUpdate(BaseSchema):
    side: TeamSide | None = None
    display_label: TeamDisplayLabel | None = None
    timeouts_allowed: int | None = None
    team_id: str | None = None


class MatchPlayerCreate(BaseSchema):
    player_id: str
    squad_role: SquadRole = SquadRole.StartingSix
    is_captain: bool = False
    is_goalkeeper: bool = False


class MatchPlayerBulk(BaseSchema):
    player_ids: list[str] = Field(default_factory=list)
    starting_player_ids: list[str] = Field(default_factory=list)
    captain_player_id: str | None = None
    goalkeeper_player_id: str | None = None


class MatchPlayerUpdate(BaseSchema):
    squad_role: SquadRole | None = None
    is_captain: bool | None = None
    is_goalkeeper: bool | None = None
    status: PlayerStatus | None = None
    suspension_remaining_secs: int | None = None


class TeamOfficialCreate(BaseSchema):
    role: TeamOfficialRole
    name: str
    user_id: str | None = None


class MatchOfficialCreate(BaseSchema):
    role: MatchOfficialRole
    name: str = ""
    user_id: str | None = None


class MatchOfficialUpdate(BaseSchema):
    role: MatchOfficialRole | None = None
    name: str | None = None
    user_id: str | None = None


class LiveStateUpdate(BaseSchema):
    timer_status: str | None = None
    clock_remaining_secs: int | None = None
    clock_elapsed_secs: int | None = None
    active_possession_participant_id: str | None = None
    buzzer_status: str | None = None


class MatchEventCreate(BaseSchema):
    event_type: EventType
    match_period_id: str | None = None
    match_participant_id: str | None = None
    match_player_id: str | None = None
    assist_match_player_id: str | None = None
    title: str = ""
    detail: str = ""
    result_text: str = ""
    suspension_secs: int = 0
    game_clock_secs: int | None = None


class TimeoutStartRequest(BaseSchema):
    match_participant_id: str
    match_period_id: str | None = None
    duration_sec: int | None = None


class UndoRequest(BaseSchema):
    event_id: str | None = None


class SignoffUpdate(BaseSchema):
    is_signed: bool = True
    signer_name: str = ""
    signature_svg: str = ""


class ScoresheetUpdate(BaseSchema):
    remarks: str | None = None
    status: ScoresheetStatus | None = None


class VerifyScoresheetRequest(BaseSchema):
    pass


class ScoresheetSignoffSetup(BaseSchema):
    role_code: SignoffRole
    role_label: str = ""
    signer_name: str = ""
    match_player_id: str | None = None
    match_official_id: str | None = None
