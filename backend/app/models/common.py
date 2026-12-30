from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Enum, String

from app.models.enums import SchemaEnum


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def new_id() -> str:
    return str(uuid.uuid4())


def enum_col(enum_cls: type[SchemaEnum], **kwargs):
    """Portable, non-native enum column using the schema member values."""
    return Column(
        Enum(
            enum_cls,
            native_enum=False,
            length=48,
            values_callable=lambda cls: [member.value for member in cls],
            validate_strings=True,
        ),
        **kwargs,
    )


class Timestamps:
    created_at = Column(DateTime, nullable=False, default=utcnow)
    updated_at = Column(DateTime, nullable=False, default=utcnow, onupdate=utcnow)


class UUIDPrimaryKey:
    id = Column(String(36), primary_key=True, default=new_id)
