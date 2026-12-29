"""Request bodies for the management APIs. Field names match the JSON."""
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Role = Literal["superuser", "admin", "scorer"]
Date = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
Time = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
Colour = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
Email = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=190)


class UserIn(BaseModel):
    email: str = Email
    name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=8, max_length=200)
    roles: list[Role] = Field(min_length=1)
    tournamentIds: list[str] = []


class UserPatch(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=120)
    password: str | None = Field(None, min_length=8, max_length=200)
    isActive: bool | None = None
    roles: list[Role] | None = Field(None, min_length=1)
    tournamentIds: list[str] | None = None


class TournamentIn(BaseModel):
    name: str = Field(min_length=1, max_length=190)
    city: str = Field("", max_length=120)
    start: str = Date
    end: str = Date
    category: Literal["Men", "Women"] = "Men"
    ageGroup: Literal["Senior", "Junior", "Sub-Junior", "Mini"] = "Senior"
    status: Literal["draft", "active", "completed"] = "draft"


class TournamentPatch(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=190)
    city: str | None = Field(None, max_length=120)
    start: str | None = Field(None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    end: str | None = Field(None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    category: Literal["Men", "Women"] | None = None
    ageGroup: Literal["Senior", "Junior", "Sub-Junior", "Mini"] | None = None
    status: Literal["draft", "active", "completed"] | None = None


class StageIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    position: int = 0


class TeamIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    code: str = Field(min_length=2, max_length=8)
    color: str = Colour
    coach: str = Field("", max_length=120)
    manager: str = Field("", max_length=120)


class TeamPatch(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=120)
    code: str | None = Field(None, min_length=2, max_length=8)
    color: str | None = Field(None, pattern=r"^#[0-9A-Fa-f]{6}$")
    coach: str | None = Field(None, max_length=120)
    manager: str | None = Field(None, max_length=120)
    isActive: bool | None = None


class PlayerIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    jersey: str = Field(pattern=r"^\d{1,3}$")
    starter: bool = False
    gk: bool = False
    captain: bool = False
    registrationNo: str | None = Field(None, max_length=40)


class PlayerPatch(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=120)
    jersey: str | None = Field(None, pattern=r"^\d{1,3}$")
    starter: bool | None = None
    gk: bool | None = None
    captain: bool | None = None


class MatchIn(BaseModel):
    tournamentId: str
    teamAId: str
    teamBId: str
    stage: str = "League / Pool"
    stageId: int | None = None
    matchNo: str = Field("", max_length=12)
    venue: str = Field("", max_length=190)
    court: str = Field("1", max_length=20)
    date: str = Date
    time: str = Time


class MatchPatch(BaseModel):
    stageId: int | None = None
    matchNo: str | None = Field(None, max_length=12)
    venue: str | None = Field(None, max_length=190)
    court: str | None = Field(None, max_length=20)
    date: str | None = Field(None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    time: str | None = Field(None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    status: Literal["cancelled", "abandoned", "scheduled"] | None = None


class AssignIn(BaseModel):
    userId: str


class ActionIn(BaseModel):
    """One match event. Extra fields are the event's own data."""
    model_config = {"extra": "allow"}
    id: str = Field(min_length=1, max_length=64)
    type: str = Field(min_length=1, max_length=30)
    ts: int

    @field_validator("ts", mode="before")
    @classmethod
    def whole_milliseconds(cls, value):
        # a device's clock correction can leave a fraction of a millisecond
        return round(value) if isinstance(value, float) and value == value and abs(value) != float("inf") else value


class ActionsIn(BaseModel):
    actions: list[ActionIn] = Field(max_length=200)
