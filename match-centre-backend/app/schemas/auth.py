from pydantic import BaseModel, Field


class LoginIn(BaseModel):
    email: str = Field(max_length=190)
    password: str = Field(min_length=1, max_length=200)


class RefreshIn(BaseModel):
    refreshToken: str = Field(max_length=200)


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    role: str


class TokenOut(BaseModel):
    accessToken: str
    refreshToken: str
    expiresIn: int


class LoginOut(TokenOut):
    user: UserOut
