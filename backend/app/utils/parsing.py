from __future__ import annotations

import math
from datetime import date, datetime, time, timedelta

from fastapi import HTTPException


def parse_date(value: str | date | None) -> date | None:
    if value is None or value == "":
        return None
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Invalid date: {value}") from exc


def parse_time(value: str | time | None) -> time | None:
    if value is None or value == "":
        return None
    if isinstance(value, time):
        return value
    text = str(value).strip()
    for fmt in ("%H:%M", "%H:%M:%S", "%I:%M %p", "%I %p"):
        try:
            return datetime.strptime(text, fmt).time().replace(second=0, microsecond=0)
        except ValueError:
            continue
    raise HTTPException(status_code=422, detail=f"Invalid time: {value}")


def date_range(start: date, end: date) -> list[date]:
    if end < start:
        raise HTTPException(status_code=422, detail="End date cannot be before start date")
    days = (end - start).days + 1
    if days > 120:
        raise HTTPException(status_code=422, detail="Tournament date range is too long")
    return [start + timedelta(days=i) for i in range(days)]


def next_power_of_two(n: int) -> int:
    if n <= 1:
        return 1
    return 2 ** math.ceil(math.log2(n))
