from math import ceil

from sqlalchemy import func, select
from sqlalchemy.orm import Session


def paginate(db: Session, query, page: int, limit: int, serialise):
    total = db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
    total_pages = max(1, ceil(total / limit))
    page = min(page, total_pages)
    rows = db.scalars(query.offset((page - 1) * limit).limit(limit)).unique().all()
    return {"data": [serialise(r) for r in rows], "page": page, "limit": limit, "total": total, "totalPages": total_pages}


def like(text: str) -> str:
    """A contains-pattern with the user's % and _ treated literally."""
    return "%" + text.strip().lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
