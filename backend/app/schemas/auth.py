from __future__ import annotations

from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import AgeGroup, MatchCategory


class BaseSchema(BaseModel):
    model_config = ConfigDict(extra="ignore", use_enum_values=False)


class SignupRequest(BaseSchema):
    email: str
    password: str = Field(min_length=4)
    full_name: str
    phone: str = ""
    team_name: str
    short_code: str
    city: str = ""
    state: str = ""
    home_venue: str = ""
    category: MatchCategory = MatchCategory.Men
    age_group: AgeGroup = AgeGroup.Senior_Above17
    color_hex: str = "#2563eb"
    contact_email: str = ""
    contact_phone: str = ""
    device_name: str = ""
    platform: str = ""
    user_agent: str = ""

    @field_validator("email", "contact_email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()


class LoginRequest(BaseSchema):
    email: str
    password: str
    device_name: str = ""
    platform: str = ""

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()


class RefreshRequest(BaseSchema):
    refresh_token: str
    device_name: str = ""
    platform: str = ""


class LogoutRequest(BaseSchema):
    refresh_token: str | None = None
    all_devices: bool = False


class ForgotPasswordRequest(BaseSchema):
    email: str

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()


class ResetPasswordRequest(BaseSchema):
    token: str
    new_password: str = Field(min_length=4)


class AcceptInviteRequest(BaseSchema):
    token: str
    password: str = Field(min_length=4)
    full_name: str | None = None
    phone: str | None = None
    device_name: str = ""
    platform: str = ""


class UpdateMeRequest(BaseSchema):
    full_name: str | None = None
    phone: str | None = None


class ChangePasswordRequest(BaseSchema):
    current_password: str
    new_password: str = Field(min_length=4)
