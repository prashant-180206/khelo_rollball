from __future__ import annotations

from pydantic import Field

from app.models.enums import AgeGroup, TimingPreset
from app.schemas.auth import BaseSchema


class CompetitionCreate(BaseSchema):
    name: str
    season_year: int
    organizer: str = ""


class CompetitionUpdate(BaseSchema):
    name: str | None = None
    season_year: int | None = None
    organizer: str | None = None


class VenueCreate(BaseSchema):
    name: str
    city: str = ""
    courts: list[str] = Field(default_factory=list)


class VenueUpdate(BaseSchema):
    name: str | None = None
    city: str | None = None


class CourtCreate(BaseSchema):
    label: str


class CourtUpdate(BaseSchema):
    label: str


class RulePresetCreate(BaseSchema):
    name: TimingPreset
    age_group: AgeGroup
    half_duration_min: int = 25
    half_time_interval_min: int = 10
    timeouts_per_half: int = 2
    timeout_duration_sec: int = 60
    note: str = ""


class RulePresetUpdate(BaseSchema):
    age_group: AgeGroup | None = None
    half_duration_min: int | None = None
    half_time_interval_min: int | None = None
    timeouts_per_half: int | None = None
    timeout_duration_sec: int | None = None
    note: str | None = None
