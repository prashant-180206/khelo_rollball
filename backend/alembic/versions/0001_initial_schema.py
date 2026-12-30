"""Initial schema matching docs/database-schema.puml.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-30
"""
from __future__ import annotations

from alembic import op

from app.database import Base
import app.models  # noqa: F401  (registers every table)

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
