from __future__ import annotations

import random
import uuid
from datetime import date, time

from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import (
    AgeGroup,
    Competition,
    Court,
    Match,
    MatchCategory,
    MatchLiveState,
    MatchParticipant,
    MatchRule,
    MatchStage,
    MatchStatus,
    PeriodCode,
    PeriodStatus,
    RulePreset,
    Team,
    TeamDisplayLabel,
    TeamSide,
    TimingPreset,
    Tournament,
    TournamentFormat,
    TournamentGroup,
    TournamentSlot,
    TournamentStage,
    TournamentStatus,
    TournamentTeam,
    TournamentTeamStatus,
    TournamentVenue,
    Venue,
)
from app.models.common import utcnow
from app.models.match import MatchPeriod
from app.schemas import FixtureScheduleRequest, GenerateFixturesRequest
from app.utils.parsing import date_range, next_power_of_two, parse_date, parse_time

STAGE_NAMES = {
    2: [("Final", MatchStage.Final)],
    4: [("Semi-final", MatchStage.SemiFinal), ("Final", MatchStage.Final)],
    8: [
        ("Quarter-final", MatchStage.QuarterFinal),
        ("Semi-final", MatchStage.SemiFinal),
        ("Final", MatchStage.Final),
    ],
    16: [
        ("Round of 16", MatchStage.RoundOf16),
        ("Quarter-final", MatchStage.QuarterFinal),
        ("Semi-final", MatchStage.SemiFinal),
        ("Final", MatchStage.Final),
    ],
    32: [
        ("Round of 32", MatchStage.RoundOf16),
        ("Round of 16", MatchStage.RoundOf16),
        ("Quarter-final", MatchStage.QuarterFinal),
        ("Semi-final", MatchStage.SemiFinal),
        ("Final", MatchStage.Final),
    ],
}
DEFAULT_SLOTS = ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00"]


def _best_slot_for_preset(name: TimingPreset) -> int:
    return {
        TimingPreset.Senior: 60,
        TimingPreset.Junior: 50,
        TimingPreset.SubJunior: 40,
        TimingPreset.Mini: 30,
        TimingPreset.Custom: 60,
    }.get(name, 60)


def _stage_match_type(name: str) -> MatchStage:
    lowered = name.lower()
    if "round of 16" in lowered or "round of 32" in lowered:
        return MatchStage.RoundOf16
    if "quarter" in lowered:
        return MatchStage.QuarterFinal
    if "semi" in lowered:
        return MatchStage.SemiFinal
    if "final" in lowered:
        return MatchStage.Final
    return MatchStage.Group


def _solve_courts(db: Session, tournament: Tournament, venue_ids: list[str], court_count: int | None) -> list[Court]:
    ids = venue_ids or [tv.venue_id for tv in tournament.venues]
    if not ids and tournament.primary_venue_id:
        ids = [tournament.primary_venue_id]
    venues = [db.get(Venue, vid) for vid in ids]
    venues = [v for v in venues if v]
    if not venues and tournament.primary_venue_id:
        v = db.get(Venue, tournament.primary_venue_id)
        if v:
            venues = [v]
    if not venues:
        raise HTTPException(status_code=422, detail="Select at least one venue before generating fixtures")
    courts: list[Court] = []
    for venue in venues:
        if not venue.courts:
            court = Court(venue_id=venue.id, label="Court 1")
            db.add(court)
            db.flush()
            courts.append(court)
        else:
            courts.extend(venue.courts)
    limit = court_count or tournament.court_count or len(courts)
    return courts[: max(1, limit)]


def _ensure_competition(db: Session, tournament: Tournament) -> Competition:
    if tournament.competition_id:
        competition = db.get(Competition, tournament.competition_id)
        if competition:
            return competition
    year = (tournament.start_date or utcnow().date()).year
    competition = db.scalar(select(Competition).where(Competition.name == tournament.name))
    if not competition:
        competition = Competition(
            name=tournament.name,
            season_year=year,
            organizer=tournament.organizer,
        )
        db.add(competition)
        db.flush()
    tournament.competition_id = competition.id
    return competition


def _ensure_court(db: Session) -> Court:
    court = db.scalar(select(Court).limit(1))
    if court:
        return court
    venue = Venue(name="Main Venue", city="")
    db.add(venue)
    db.flush()
    court = Court(venue_id=venue.id, label="Court 1")
    db.add(court)
    db.flush()
    return court


def initialise_match_children(db: Session, match: Match, preset: RulePreset | None = None) -> None:
    if not match.rule:
        preset_name = preset.name if preset else TimingPreset.Senior
        half = preset.half_duration_min if preset else 25
        interval = preset.half_time_interval_min if preset else 10
        timeouts = preset.timeouts_per_half if preset else 2
        timeout_sec = preset.timeout_duration_sec if preset else 60
        rule = MatchRule(
            match_id=match.id,
            preset_id=preset.id if preset else None,
            preset_name=preset_name,
            half_duration_min=half,
            half_time_interval_min=interval,
            timeouts_per_half_per_team=timeouts,
            timeout_duration_sec=timeout_sec,
        )
        db.add(rule)
        match.rule = rule
    if not match.live_state:
        state = MatchLiveState(match_id=match.id, clock_remaining_secs=0, clock_elapsed_secs=0)
        db.add(state)
        match.live_state = state
    if not match.periods:
        rule = match.rule
        duration = rule.half_duration_min if rule else 25
        db.add_all(
            [
                MatchPeriod(
                    match_id=match.id,
                    sequence_no=1,
                    code=PeriodCode.FirstHalf,
                    label="1st Half",
                    short_code="1H",
                    duration_min=duration,
                    status=PeriodStatus.Pending,
                ),
                MatchPeriod(
                    match_id=match.id,
                    sequence_no=2,
                    code=PeriodCode.SecondHalf,
                    label="2nd Half",
                    short_code="2H",
                    duration_min=duration,
                    status=PeriodStatus.Pending,
                ),
            ]
        )


def attach_team_to_match(db: Session, match: Match, team_id: str, side: TeamSide) -> MatchParticipant:
    existing_same_side = next((p for p in match.participants if p.side == side), None)
    if existing_same_side:
        if existing_same_side.team_id != team_id:
            raise HTTPException(status_code=409, detail=f"{side.value} team is already set for this match")
        return existing_same_side
    existing_team = next((p for p in match.participants if p.team_id == team_id), None)
    if existing_team:
        raise HTTPException(status_code=409, detail="Team is already assigned to the other side of this match")
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    rule = match.rule
    timeouts_allowed = rule.timeouts_per_half_per_team * 2 if rule else 4
    participant = MatchParticipant(
        match_id=match.id,
        team_id=team.id,
        side=side,
        display_label=TeamDisplayLabel.TeamA if side == TeamSide.Home else TeamDisplayLabel.TeamB,
        timeouts_allowed=timeouts_allowed,
    )
    db.add(participant)
    match.participants.append(participant)
    db.flush()
    for player in team.players:
        if not player.is_active or player.status.value != "Active":
            continue
        from app.models import MatchPlayer, PlayerMatchStat, SquadRole

        mp = MatchPlayer(
            match_participant_id=participant.id,
            player_id=player.id,
            jersey_no=player.jersey_no,
            name_snapshot=player.full_name,
            squad_role=SquadRole.StartingSix,
            is_captain=player.is_captain,
            is_goalkeeper=player.position.value == "Goalkeeper",
        )
        db.add(mp)
        db.flush()
        db.add(PlayerMatchStat(match_player_id=mp.id))
    return participant


def create_standalone_match(db: Session, payload, user_id: str | None, preset: RulePreset | None) -> Match:
    court = db.get(Court, payload.court_id)
    if not court:
        raise HTTPException(status_code=404, detail="Court not found")
    competition = db.get(Competition, payload.competition_id)
    if not competition:
        raise HTTPException(status_code=404, detail="Competition not found")
    selected_preset = preset or db.get(RulePreset, payload.rules_preset_id) if payload.rules_preset_id else preset
    match_code = payload.match_code or f"M-{uuid.uuid4().hex[:8].upper()}"
    if db.scalar(select(Match).where(Match.match_code == match_code)):
        raise HTTPException(status_code=409, detail="Match code already exists")
    match = Match(
        match_code=match_code,
        match_no=payload.match_no,
        competition_id=competition.id,
        tournament_id=payload.tournament_id,
        tournament_stage_id=payload.tournament_stage_id,
        tournament_group_id=payload.tournament_group_id,
        court_id=court.id,
        category=payload.category,
        age_group=payload.age_group,
        stage=payload.stage,
        scheduled_date=parse_date(payload.scheduled_date),
        start_time=parse_time(payload.start_time),
        status=payload.status,
    )
    db.add(match)
    db.flush()
    initialise_match_children(db, match, selected_preset)
    db.flush()
    if payload.home_team_id:
        attach_team_to_match(db, match, payload.home_team_id, TeamSide.Home)
    if payload.away_team_id:
        attach_team_to_match(db, match, payload.away_team_id, TeamSide.Away)
    return match


def add_fixture_match(
    db: Session,
    tournament: Tournament,
    competition: Competition,
    stage: TournamentStage,
    group: TournamentGroup | None,
    match_stage: MatchStage,
    home_team_id: str | None,
    away_team_id: str | None,
    match_no: str,
    scheduled_date: date,
    start_time: time,
    court: Court,
    preset: RulePreset | None,
) -> Match:
    code = f"T-{tournament.id[:6]}-{match_no}-{uuid.uuid4().hex[:4].upper()}"
    match = Match(
        match_code=code,
        match_no=match_no,
        competition_id=competition.id,
        tournament_id=tournament.id,
        tournament_stage_id=stage.id,
        tournament_group_id=group.id if group else None,
        court_id=court.id,
        category=tournament.category,
        age_group=tournament.age_group,
        stage=match_stage,
        scheduled_date=scheduled_date,
        start_time=start_time,
        status=MatchStatus.Scheduled,
    )
    db.add(match)
    db.flush()
    initialise_match_children(db, match, preset)
    db.flush()
    if home_team_id:
        attach_team_to_match(db, match, home_team_id, TeamSide.Home)
    if away_team_id:
        attach_team_to_match(db, match, away_team_id, TeamSide.Away)
    return match


def generate_fixtures(
    db: Session,
    tournament: Tournament,
    payload: GenerateFixturesRequest,
    user_id: str | None,
) -> list[Match]:
    teams_rows = [
        tt
        for tt in tournament.teams
        if tt.status == TournamentTeamStatus.Registered
    ]
    if len(teams_rows) < 2:
        raise HTTPException(status_code=400, detail="At least two teams are required to generate fixtures")

    existing = [m for m in tournament.matches if m.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed)]
    if existing:
        raise HTTPException(status_code=409, detail="Tournament already has started or completed matches")

    # Replace previously generated (not started) fixtures and their stages.
    for old in list(tournament.matches):
        db.delete(old)
    db.flush()
    for stage in list(tournament.stages):
        tournament.stages.remove(stage)
        db.delete(stage)
    db.flush()

    start = parse_date(payload.start_date) or tournament.start_date
    end = parse_date(payload.end_date) or tournament.end_date or start
    if not start:
        raise HTTPException(status_code=422, detail="A tournament start date is required to generate fixtures")
    end = end or start
    dates = date_range(start, end)

    slot_values = payload.slots or [s.start_time.isoformat() for s in tournament.slots] or DEFAULT_SLOTS
    slot_times = [parse_time(s) for s in slot_values if parse_time(s)]
    if not slot_times:
        raise HTTPException(status_code=422, detail="At least one start time slot is required")
    slot_times = sorted(set(slot_times))

    court_count = payload.court_count or tournament.court_count or 1
    courts = _solve_courts(db, tournament, payload.venue_ids, court_count)
    competition = _ensure_competition(db, tournament)

    if payload.venue_ids:
        existing_ids = {tv.venue_id for tv in tournament.venues}
        for vid in payload.venue_ids:
            if vid not in existing_ids and db.get(Venue, vid):
                tv = TournamentVenue(tournament_id=tournament.id, venue_id=vid)
                db.add(tv)
                tournament.venues.append(tv)
                existing_ids.add(vid)
    if payload.slots:
        for raw in payload.slots:
            st = parse_time(raw)
            if not any(s.start_time == st for s in tournament.slots):
                slot = TournamentSlot(tournament_id=tournament.id, start_time=st)
                db.add(slot)
                tournament.slots.append(slot)

    preset = tournament.rules_preset or db.scalar(
        select(RulePreset).where(RulePreset.name == TimingPreset.Senior)
    )

    rng = random.SystemRandom()
    team_ids = [tt.team_id for tt in teams_rows]
    if payload.randomize:
        rng.shuffle(team_ids)

    # Build fixture blueprint: list of (stage_name, stage_position, group_label, pairs, match_stage)
    blueprints: list[dict] = []
    if tournament.format == TournamentFormat.RoundRobin:
        blueprints.append(
            {
                "stage_name": "League / Round Robin",
                "position": 0,
                "group_label": None,
                "pairs": _round_robin_pairs(team_ids),
                "match_stage": MatchStage.Group,
            }
        )
    elif tournament.format == TournamentFormat.GroupKnockout:
        groups = _split_groups(team_ids)
        for idx, group_teams in enumerate(groups):
            group_label = chr(ord("A") + idx)
            blueprints.append(
                {
                    "stage_name": "Group Stage",
                    "position": 0,
                    "group_label": group_label,
                    "pairs": _round_robin_pairs(group_teams),
                    "match_stage": MatchStage.Group,
                }
            )
        # Knockout placeholder stage after group stage.
        knockout_count = max(2, next_power_of_two(len(groups)))
        knockout_rounds = STAGE_NAMES.get(knockout_count, [("Final", MatchStage.Final)])
        for idx, (name, stage_enum) in enumerate(knockout_rounds):
            placeholder_count = max(1, knockout_count // (2 ** (idx + 1)))
            blueprints.append(
                {
                    "stage_name": name,
                    "position": idx + 1,
                    "group_label": None,
                    "pairs": [(None, None)] * placeholder_count,
                    "match_stage": stage_enum,
                }
            )
    else:
        bracket = next_power_of_two(len(team_ids))
        rounds = STAGE_NAMES.get(bracket, STAGE_NAMES[8])
        # If number of teams doesn't fill the bracket, start with preliminary pairing.
        working = list(team_ids)
        for idx, (name, stage_enum) in enumerate(rounds):
            if idx == 0:
                pairs = []
                # Byes get a placeholder opponent; teams with a bye are represented in next round placeholder spots.
                byes = bracket - len(working)
                first = working[:]
                R = len(first)
                pair_count = max(1, bracket // 2)
                # Pair as many actual teams as possible; extra pair slots are TBD.
                actual_pairs = R // 2
                for p in range(actual_pairs):
                    pairs.append((first[2 * p], first[2 * p + 1]))
                if R % 2 == 1:
                    pairs.append((first[-1], None))
                while len(pairs) < pair_count:
                    pairs.append((None, None))
                blueprints.append(
                    {
                        "stage_name": name,
                        "position": idx,
                        "group_label": None,
                        "pairs": pairs,
                        "match_stage": stage_enum,
                    }
                )
            else:
                prev_count = len(blueprints[-1]["pairs"])
                pair_count = max(1, (prev_count + 1) // 2)
                if pair_count > 0:
                    blueprints.append(
                        {
                            "stage_name": name,
                            "position": idx,
                            "group_label": None,
                            "pairs": [(None, None)] * pair_count,
                            "match_stage": stage_enum,
                        }
                    )

    # Schedule cursor across dates, slots and courts.
    cursor = {"date_idx": 0, "slot_idx": 0, "court_idx": 0}
    def next_slot() -> tuple[date, time, Court]:
        nonlocal courts
        if cursor["date_idx"] >= len(dates):
            cursor["date_idx"] = len(dates) - 1
        d = dates[cursor["date_idx"]]
        t = slot_times[cursor["slot_idx"]]
        c = courts[cursor["court_idx"]]
        cursor["court_idx"] += 1
        if cursor["court_idx"] >= len(courts):
            cursor["court_idx"] = 0
            cursor["slot_idx"] += 1
            if cursor["slot_idx"] >= len(slot_times):
                cursor["slot_idx"] = 0
                cursor["date_idx"] += 1
        return d, t, c

    stage_by_name: dict[str, TournamentStage] = {}
    group_by_key: dict[tuple[str, str], TournamentGroup] = {}
    for stage_pos in sorted({b["position"] for b in blueprints}):
        stage_name = next(b["stage_name"] for b in blueprints if b["position"] == stage_pos)
        stage = next((s for s in tournament.stages if s.name == stage_name), None)
        if not stage:
            stage = TournamentStage(
                tournament_id=tournament.id,
                name=stage_name,
                position=stage_pos,
            )
            db.add(stage)
            db.flush()
            tournament.stages.append(stage)
        stage_by_name[stage_name] = stage
        for blueprint in [b for b in blueprints if b["position"] == stage_pos and b["group_label"]]:
            label = blueprint["group_label"]
            if (stage_name, label) not in group_by_key:
                group = next((g for g in stage.groups if g.label == label), None)
                if not group:
                    group = TournamentGroup(tournament_stage_id=stage.id, label=label)
                    db.add(group)
                    db.flush()
                    stage.groups.append(group)
                group_by_key[(stage_name, label)] = group

    created: list[Match] = []
    match_counter = 1
    for blueprint in blueprints:
        stage = stage_by_name[blueprint["stage_name"]]
        group = group_by_key.get((blueprint["stage_name"], blueprint["group_label"])) if blueprint["group_label"] else None
        for pair in blueprint["pairs"]:
            d, t, court = next_slot()
            match = add_fixture_match(
                db,
                tournament=tournament,
                competition=competition,
                stage=stage,
                group=group,
                match_stage=blueprint["match_stage"],
                home_team_id=pair[0],
                away_team_id=pair[1],
                match_no=str(match_counter),
                scheduled_date=d,
                start_time=t,
                court=court,
                preset=preset,
            )
            created.append(match)
            match_counter += 1

    tournament.generated_on = utcnow().date()
    if tournament.status == TournamentStatus.Draft:
        tournament.status = TournamentStatus.Active
    db.commit()
    for m in created:
        db.refresh(m)
    return created


def schedule_fixture(db: Session, match: Match, payload: FixtureScheduleRequest) -> Match:
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        raise HTTPException(status_code=409, detail="Cannot reschedule a started or completed match")
    if payload.court_id:
        court = db.get(Court, payload.court_id)
        if not court:
            raise HTTPException(status_code=404, detail="Court not found")
        match.court_id = court.id
    elif payload.venue_id:
        venue = db.get(Venue, payload.venue_id)
        if not venue:
            raise HTTPException(status_code=404, detail="Venue not found")
        if not venue.courts:
            court = Court(venue_id=venue.id, label="Court 1")
            db.add(court)
            db.flush()
        else:
            court = venue.courts[0]
        match.court_id = court.id

    new_date = parse_date(payload.scheduled_date) if payload.scheduled_date is not None else match.scheduled_date
    new_time = parse_time(payload.start_time) if payload.start_time is not None else match.start_time
    if payload.scheduled_date is not None:
        match.scheduled_date = new_date
    if payload.start_time is not None:
        match.start_time = new_time
    if payload.stage is not None:
        match.stage = payload.stage

    # Check court conflict (same court, date, time) among other active fixtures.
    if match.court_id and match.scheduled_date and match.start_time:
        conflict = db.scalar(
            select(Match).where(
                Match.id != match.id,
                Match.court_id == match.court_id,
                Match.scheduled_date == match.scheduled_date,
                Match.start_time == match.start_time,
                Match.status.notin_([MatchStatus.Abandoned, MatchStatus.Completed]),
            )
        )
        if conflict:
            raise HTTPException(
                status_code=409,
                detail=f"Court already has match {conflict.match_code} at this date and time",
            )
    if match.tournament_id:
        tournament = db.get(Tournament, match.tournament_id)
        if tournament and tournament.slots and match.start_time:
            allowed = {s.start_time for s in tournament.slots}
            if match.start_time not in allowed:
                raise HTTPException(status_code=422, detail="Start time is not one of the tournament's allowed slots")
    db.commit()
    db.refresh(match)
    return match


def _round_robin_pairs(team_ids: list[str]) -> list[tuple[str, str]]:
    pairs: list[tuple[str, str]] = []
    for i in range(len(team_ids)):
        for j in range(i + 1, len(team_ids)):
            pairs.append((team_ids[i], team_ids[j]))
    return pairs


def _split_groups(team_ids: list[str]) -> list[list[str]]:
    if len(team_ids) <= 4:
        return [team_ids]
    group_count = max(2, min(8, (len(team_ids) + 3) // 4))
    groups: list[list[str]] = [[] for _ in range(group_count)]
    for idx, tid in enumerate(team_ids):
        groups[idx % group_count].append(tid)
    return [g for g in groups if g]
