from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user, require_any_permission, require_permission
from app.models import (
    Competition,
    Court,
    PermissionCode,
    RulePreset,
    TimingPreset,
    Tournament,
    User,
    Venue,
)
from app.schemas import (
    CompetitionCreate,
    CompetitionUpdate,
    CourtCreate,
    CourtUpdate,
    RulePresetCreate,
    RulePresetUpdate,
    VenueCreate,
    VenueUpdate,
)
from app.utils.serializers import competition_out, court_out, rule_preset_out, venue_out

router = APIRouter(tags=["competitions-venues"])


@router.get("/competitions", operation_id="listCompetitions")
def list_competitions(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.scalars(select(Competition).order_by(Competition.season_year.desc(), Competition.name)).all()
    return {"competitions": [competition_out(c) for c in rows]}


@router.post("/competitions", status_code=status.HTTP_201_CREATED, operation_id="createCompetition")
def create_competition(
    payload: CompetitionCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("TournamentManage", "MatchSchedule")),
):
    competition = Competition(name=payload.name.strip(), season_year=payload.season_year, organizer=payload.organizer)
    db.add(competition)
    db.commit()
    db.refresh(competition)
    return competition_out(competition)


@router.get("/competitions/{competition_id}", operation_id="getCompetition")
def get_competition(
    competition_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    competition = db.get(Competition, competition_id)
    if not competition:
        raise HTTPException(status_code=404, detail="Competition not found")
    data = competition_out(competition)
    data["tournaments"] = [
        {"id": t.id, "name": t.name, "status": t.status.value, "format": t.format.value}
        for t in competition.tournaments
    ]
    return data


@router.patch("/competitions/{competition_id}", operation_id="updateCompetition")
def update_competition(
    competition_id: str,
    payload: CompetitionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("TournamentManage", "MatchSchedule")),
):
    competition = db.get(Competition, competition_id)
    if not competition:
        raise HTTPException(status_code=404, detail="Competition not found")
    for field in ("name", "season_year", "organizer"):
        value = getattr(payload, field)
        if value is not None:
            setattr(competition, field, value)
    db.commit()
    db.refresh(competition)
    return competition_out(competition)


@router.delete("/competitions/{competition_id}", operation_id="deleteCompetition")
def delete_competition(
    competition_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(PermissionCode.TournamentManage)),
):
    competition = db.get(Competition, competition_id)
    if not competition:
        raise HTTPException(status_code=404, detail="Competition not found")
    from app.models import Match

    has_usage = (
        db.scalar(select(Tournament).where(Tournament.competition_id == competition.id).limit(1))
        or db.scalar(select(Match).where(Match.competition_id == competition.id).limit(1))
    )
    if has_usage:
        raise HTTPException(status_code=409, detail="Competition has tournaments or matches and cannot be deleted")
    db.delete(competition)
    db.commit()
    return {"message": "Competition deleted"}


# ── Venues & courts ────────────────────────────────────────────────────────

@router.get("/venues", operation_id="listVenues")
def list_venues(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    venues = db.scalars(select(Venue).order_by(Venue.name)).all()
    return {"venues": [venue_out(v) for v in venues]}


@router.post("/venues", status_code=status.HTTP_201_CREATED, operation_id="createVenue")
def create_venue(
    payload: VenueCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("TournamentManage", "MatchSchedule")),
):
    venue = Venue(name=payload.name.strip(), city=payload.city.strip())
    db.add(venue)
    db.flush()
    for idx, label in enumerate(payload.courts or ["Court 1"], start=1):
        label = label.strip() or f"Court {idx}"
        db.add(Court(venue_id=venue.id, label=label))
    db.commit()
    db.refresh(venue)
    return venue_out(venue)


@router.get("/venues/{venue_id}", operation_id="getVenue")
def get_venue(
    venue_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    venue = db.get(Venue, venue_id)
    if not venue:
        raise HTTPException(status_code=404, detail="Venue not found")
    return venue_out(venue)


@router.patch("/venues/{venue_id}", operation_id="updateVenue")
def update_venue(
    venue_id: str,
    payload: VenueUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("TournamentManage", "MatchSchedule")),
):
    venue = db.get(Venue, venue_id)
    if not venue:
        raise HTTPException(status_code=404, detail="Venue not found")
    if payload.name is not None:
        venue.name = payload.name.strip()
    if payload.city is not None:
        venue.city = payload.city.strip()
    db.commit()
    db.refresh(venue)
    return venue_out(venue)


@router.delete("/venues/{venue_id}", operation_id="deleteVenue")
def delete_venue(
    venue_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(PermissionCode.TournamentManage)),
):
    venue = db.get(Venue, venue_id)
    if not venue:
        raise HTTPException(status_code=404, detail="Venue not found")
    used = db.scalar(select(Tournament).where(Tournament.primary_venue_id == venue.id).limit(1))
    if used:
        raise HTTPException(status_code=409, detail="Venue is used by a tournament")
    from app.models import Match

    if any(c.matches for c in venue.courts):
        raise HTTPException(status_code=409, detail="Venue has matches and cannot be deleted")
    db.delete(venue)
    db.commit()
    return {"message": "Venue deleted"}


@router.post("/venues/{venue_id}/courts", status_code=status.HTTP_201_CREATED, operation_id="createCourt")
def create_court(
    venue_id: str,
    payload: CourtCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("TournamentManage", "MatchSchedule")),
):
    venue = db.get(Venue, venue_id)
    if not venue:
        raise HTTPException(status_code=404, detail="Venue not found")
    label = payload.label.strip()
    if any(c.label.lower() == label.lower() for c in venue.courts):
        raise HTTPException(status_code=409, detail="Court label already exists at this venue")
    court = Court(venue_id=venue.id, label=label)
    db.add(court)
    db.commit()
    db.refresh(court)
    return court_out(court)


@router.patch("/venues/{venue_id}/courts/{court_id}", operation_id="updateCourt")
def update_court(
    venue_id: str,
    court_id: str,
    payload: CourtUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_any_permission("TournamentManage", "MatchSchedule")),
):
    court = db.get(Court, court_id)
    if not court or court.venue_id != venue_id:
        raise HTTPException(status_code=404, detail="Court not found")
    label = payload.label.strip()
    if any(c.label.lower() == label.lower() and c.id != court.id for c in court.venue.courts):
        raise HTTPException(status_code=409, detail="Court label already exists at this venue")
    court.label = label
    db.commit()
    db.refresh(court)
    return court_out(court)


@router.delete("/venues/{venue_id}/courts/{court_id}", operation_id="deleteCourt")
def delete_court(
    venue_id: str,
    court_id: str,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(PermissionCode.TournamentManage)),
):
    court = db.get(Court, court_id)
    if not court or court.venue_id != venue_id:
        raise HTTPException(status_code=404, detail="Court not found")
    if court.matches:
        raise HTTPException(status_code=409, detail="Court has matches and cannot be deleted")
    db.delete(court)
    db.commit()
    return {"message": "Court deleted"}


@router.get("/rule-presets", operation_id="listRulePresets")
def list_rule_presets(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    presets = db.scalars(select(RulePreset).order_by(RulePreset.name)).all()
    return {"presets": [rule_preset_out(p) for p in presets]}


@router.post("/rule-presets", status_code=status.HTTP_201_CREATED, operation_id="createRulePreset")
def create_rule_preset(
    payload: RulePresetCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(PermissionCode.TournamentManage)),
):
    existing = db.scalar(select(RulePreset).where(RulePreset.name == payload.name))
    if existing:
        raise HTTPException(status_code=409, detail="A preset with this name already exists")
    preset = RulePreset(**payload.model_dump())
    db.add(preset)
    db.commit()
    db.refresh(preset)
    return rule_preset_out(preset)


@router.patch("/rule-presets/{preset_id}", operation_id="updateRulePreset")
def update_rule_preset(
    preset_id: str,
    payload: RulePresetUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission(PermissionCode.TournamentManage)),
):
    preset = db.get(RulePreset, preset_id)
    if not preset:
        raise HTTPException(status_code=404, detail="Preset not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(preset, field, value)
    db.commit()
    db.refresh(preset)
    return rule_preset_out(preset)
