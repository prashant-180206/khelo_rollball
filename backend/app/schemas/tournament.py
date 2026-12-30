from __future__ import annotations

from pydantic import Field

from app.models.enums import AgeGroup, MatchCategory, MatchStage, TournamentFormat, TournamentStatus
from app.schemas.auth import BaseSchema


class TournamentCreate(BaseSchema):
    name: str
    competition_id: str | None = None
    category: MatchCategory = MatchCategory.Men
    age_group: AgeGroup = AgeGroup.Senior_Above17
    format: TournamentFormat = TournamentFormat.Knockout
    organizer: str = "Match Handling Committee"
    start_date: str | None = None
    end_date: str | None = None
    primary_venue_id: str | None = None
    primary_venue_city: str = ""
    court_count: int = 1
    rules_preset_id: str | None = None
    status: TournamentStatus = TournamentStatus.Draft
    team_ids: list[str] = Field(default_factory=list)
    venue_ids: list[str] = Field(default_factory=list)
    slots: list[str] = Field(default_factory=list)


class TournamentUpdate(BaseSchema):
    name: str | None = None
    competition_id: str | None = None
    category: MatchCategory | None = None
    age_group: AgeGroup | None = None
    format: TournamentFormat | None = None
    organizer: str | None = None
    start_date: str | None = None
    end_date: str | None = None
    primary_venue_id: str | None = None
    primary_venue_city: str | None = None
    court_count: int | None = None
    rules_preset_id: str | None = None
    status: TournamentStatus | None = None


class TournamentTeamAdd(BaseSchema):
    team_id: str
    seed_no: int | None = None
    group_label: str | None = None


class TournamentTeamsSet(BaseSchema):
    team_ids: list[str]


class TournamentVenuesSet(BaseSchema):
    venue_ids: list[str]


class TournamentSlotsSet(BaseSchema):
    slots: list[str]


class TournamentStageCreate(BaseSchema):
    name: str
    position: int = 0
    parent_stage_id: str | None = None


class TournamentGroupCreate(BaseSchema):
    label: str


class GenerateFixturesRequest(BaseSchema):
    start_date: str | None = None
    end_date: str | None = None
    venue_ids: list[str] = Field(default_factory=list)
    slots: list[str] = Field(default_factory=list)
    court_count: int | None = None
    randomize: bool = True


class FixtureScheduleRequest(BaseSchema):
    court_id: str | None = None
    venue_id: str | None = None
    scheduled_date: str | None = None
    start_time: str | None = None
    stage: MatchStage | None = None
