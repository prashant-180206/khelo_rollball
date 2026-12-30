from __future__ import annotations

import random
import uuid
from datetime import date, time

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import (
    AgeGroup,
    BuzzerStatus,
    EventStatus,
    EventType,
    Match,
    MatchCategory,
    MatchEvent,
    MatchLiveState,
    MatchOfficial,
    MatchOfficialRole,
    MatchParticipant,
    MatchPeriod,
    MatchPlayer,
    MatchRule,
    MatchStage,
    MatchStatus,
    PeriodCode,
    PeriodStatus,
    PlayerMatchStat,
    PlayerStatus,
    PlayerSuspension,
    RulePreset,
    Scoresheet,
    ScoresheetSignoff,
    ScoresheetStatus,
    ScoresheetVerification,
    SignoffRole,
    SquadRole,
    SuspensionStatus,
    TeamDisplayLabel,
    TeamOfficial,
    TeamOfficialRole,
    TeamSide,
    Timeout,
    TimeoutStatus,
    TimerStatus,
    TimingPreset,
    TossChoice,
    VerificationCheck,
)
from app.models.common import utcnow
from app.schemas import (
    LiveStateUpdate,
    MatchEventCreate,
    MatchOfficialCreate,
    MatchOfficialUpdate,
    MatchPlayerBulk,
    MatchPlayerCreate,
    MatchPlayerUpdate,
    MatchRuleUpdate,
    MatchSetupRequest,
    ParticipantUpdate,
    ScoresheetSignoffSetup,
    ScoresheetUpdate,
    SignoffUpdate,
    TeamOfficialCreate,
    TimeoutStartRequest,
    UndoRequest,
)
from app.services.tournament_service import attach_team_to_match, initialise_match_children
from app.utils.parsing import parse_date, parse_time
from app.utils.serializers import match_rule_out, scoresheet_out

OFFICIAL_TO_SIGNOFF = {
    MatchOfficialRole.TableOfficial1: SignoffRole.TableOfficial1,
    MatchOfficialRole.TableOfficial2: SignoffRole.TableOfficial2,
    MatchOfficialRole.Referee1: SignoffRole.Referee1,
    MatchOfficialRole.Referee2: SignoffRole.Referee2,
    MatchOfficialRole.LineReferee1: SignoffRole.LineReferee1,
    MatchOfficialRole.LineReferee2: SignoffRole.LineReferee2,
    MatchOfficialRole.MatchCommissioner: SignoffRole.MatchCommissioner,
}


def get_match_or_404(db: Session, match_id: str) -> Match:
    match = db.get(Match, match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    return match


def _ensure_live_children(db: Session, match: Match) -> None:
    if match.rule or match.live_state or match.periods:
        return
    initialise_match_children(db, match)
    db.flush()


def _participant_by_side(match: Match, side: TeamSide) -> MatchParticipant | None:
    return next((p for p in match.participants if p.side == side), None)


def _scores(match: Match) -> tuple[int, int]:
    home = _participant_by_side(match, TeamSide.Home)
    away = _participant_by_side(match, TeamSide.Away)
    return (home.score if home else 0, away.score if away else 0)


def setup_match(db: Session, match: Match, payload: MatchSetupRequest) -> Match:
    _ensure_live_children(db, match)
    if payload.court_id is not None:
        from app.models import Court

        court = db.get(Court, payload.court_id)
        if not court:
            raise HTTPException(status_code=404, detail="Court not found")
        match.court_id = court.id
    if payload.scheduled_date is not None:
        match.scheduled_date = parse_date(payload.scheduled_date)
    if payload.start_time is not None:
        match.start_time = parse_time(payload.start_time)
    if payload.toss_won_by_team_id is not None:
        if payload.toss_won_by_team_id and db.get(MatchParticipant, payload.toss_won_by_team_id):
            # Accept a participant id too.
            participant = db.get(MatchParticipant, payload.toss_won_by_team_id)
            match.toss_won_by_team_id = participant.team_id
        else:
            match.toss_won_by_team_id = payload.toss_won_by_team_id or None
    if payload.toss_choice is not None:
        if payload.toss_choice:
            try:
                match.toss_choice = TossChoice(payload.toss_choice)
            except ValueError as exc:
                raise HTTPException(status_code=422, detail="Invalid toss choice") from exc
        else:
            match.toss_choice = None
    if payload.grand_goal_player_id is not None:
        match.grand_goal_player_id = payload.grand_goal_player_id or None
    if payload.home_team_id is not None:
        participate = _participant_by_side(match, TeamSide.Home)
        if payload.home_team_id == "":
            if participate:
                match.participants.remove(participate)
                db.delete(participate)
        else:
            if participate and participate.team_id != payload.home_team_id:
                match.participants.remove(participate)
                db.delete(participate)
                db.flush()
            attach_team_to_match(db, match, payload.home_team_id, TeamSide.Home)
    if payload.away_team_id is not None:
        participate = _participant_by_side(match, TeamSide.Away)
        if payload.away_team_id == "":
            if participate:
                match.participants.remove(participate)
                db.delete(participate)
        else:
            if participate and participate.team_id != payload.away_team_id:
                match.participants.remove(participate)
                db.delete(participate)
                db.flush()
            attach_team_to_match(db, match, payload.away_team_id, TeamSide.Away)
    if payload.status is not None:
        match.status = payload.status
    elif match.status == MatchStatus.Scheduled and len(match.participants) == 2:
        match.status = MatchStatus.Setup
    db.commit()
    db.refresh(match)
    return match


def update_rules(db: Session, match: Match, payload: MatchRuleUpdate) -> MatchRule:
    _ensure_live_children(db, match)
    rule = match.rule
    if payload.preset_id:
        preset = db.get(RulePreset, payload.preset_id)
        if not preset:
            raise HTTPException(status_code=404, detail="Rule preset not found")
        rule.preset_id = preset.id
        rule.preset_name = preset.name
        rule.half_duration_min = preset.half_duration_min
        rule.half_time_interval_min = preset.half_time_interval_min
        rule.timeouts_per_half_per_team = preset.timeouts_per_half
        rule.timeout_duration_sec = preset.timeout_duration_sec
    elif payload.preset_name:
        rule.preset_name = payload.preset_name
    for field in (
        "half_duration_min",
        "half_time_interval_min",
        "timeouts_per_half_per_team",
        "timeout_duration_sec",
        "extra_time_enabled",
        "extra_time_timeouts_enabled",
        "yellow_card_suspension_min",
        "personal_fouls_send_off",
        "team_foul_penalty_threshold",
    ):
        value = getattr(payload, field)
        if value is not None:
            setattr(rule, field, value)
    for participant in match.participants:
        participant.timeouts_allowed = rule.timeouts_per_half_per_team * 2
    for period in match.periods:
        if period.status == PeriodStatus.Pending and not period.is_extra_time:
            period.duration_min = rule.half_duration_min
    if match.live_state and match.live_state.timer_status == TimerStatus.Ready:
        match.live_state.clock_remaining_secs = rule.half_duration_min * 60
    db.commit()
    db.refresh(rule)
    return rule


def update_participant(db: Session, match: Match, participant_id: str, payload: ParticipantUpdate) -> MatchParticipant:
    participant = db.get(MatchParticipant, participant_id)
    if not participant or participant.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match participant not found")
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        if payload.team_id and payload.team_id != participant.team_id:
            raise HTTPException(status_code=409, detail="Cannot change team after match has started")
    if payload.team_id and payload.team_id != participant.team_id:
        from app.models import Team

        if not db.get(Team, payload.team_id):
            raise HTTPException(status_code=404, detail="Team not found")
        clash = next((p for p in match.participants if p.team_id == payload.team_id), None)
        if clash:
            raise HTTPException(status_code=409, detail="Team is already in this match")
        old_side = payload.side or participant.side
        match.participants.remove(participant)
        db.delete(participant)
        db.flush()
        from app.services.tournament_service import attach_team_to_match

        participant = attach_team_to_match(db, match, payload.team_id, old_side)
    if payload.side is not None:
        participant.side = payload.side
        participant.display_label = (
            TeamDisplayLabel.TeamA if payload.side == TeamSide.Home else TeamDisplayLabel.TeamB
        )
    if payload.display_label is not None:
        participant.display_label = payload.display_label
    if payload.timeouts_allowed is not None:
        participant.timeouts_allowed = payload.timeouts_allowed
    db.commit()
    db.refresh(participant)
    return participant


def add_match_player(db: Session, participant: MatchParticipant, payload: MatchPlayerCreate) -> MatchPlayer:
    from app.models import Player

    if db.scalar(
        select(MatchPlayer).where(
            MatchPlayer.match_participant_id == participant.id,
            MatchPlayer.player_id == payload.player_id,
        )
    ):
        raise HTTPException(status_code=409, detail="Player is already in this match squad")
    player = db.get(Player, payload.player_id)
    if not player:
        raise HTTPException(status_code=404, detail="Player not found")
    if player.team_id != participant.team_id:
        raise HTTPException(status_code=422, detail="Player does not belong to this team")
    if payload.is_captain:
        for existing in participant.players:
            existing.is_captain = False
    mp = MatchPlayer(
        match_participant_id=participant.id,
        player_id=player.id,
        jersey_no=player.jersey_no,
        name_snapshot=player.full_name,
        squad_role=payload.squad_role,
        is_captain=payload.is_captain,
        is_goalkeeper=payload.is_goalkeeper,
    )
    db.add(mp)
    db.flush()
    db.add(PlayerMatchStat(match_player_id=mp.id))
    db.commit()
    db.refresh(mp)
    return mp


def bulk_set_match_players(db: Session, participant: MatchParticipant, payload: MatchPlayerBulk) -> list[MatchPlayer]:
    wanted = list(dict.fromkeys(payload.player_ids + payload.starting_player_ids))
    if not wanted:
        raise HTTPException(status_code=422, detail="Select at least one player")
    # Remove players not in the requested list.
    for existing in list(participant.players):
        if existing.player_id not in wanted:
            participant.players.remove(existing)
            db.delete(existing)
    db.flush()
    from app.models import Player

    for pid in wanted:
        player = db.get(Player, pid)
        if not player or player.team_id != participant.team_id:
            raise HTTPException(status_code=422, detail="Player does not belong to this team")
        mp = next((x for x in participant.players if x.player_id == pid), None)
        if not mp:
            mp = MatchPlayer(
                match_participant_id=participant.id,
                player_id=pid,
                jersey_no=player.jersey_no,
                name_snapshot=player.full_name,
                squad_role=SquadRole.StartingSix if pid in payload.starting_player_ids else SquadRole.Bench,
                is_captain=pid == payload.captain_player_id,
                is_goalkeeper=pid == payload.goalkeeper_player_id,
            )
            db.add(mp)
            db.flush()
            db.add(PlayerMatchStat(match_player_id=mp.id))
            participant.players.append(mp)
        else:
            mp.squad_role = SquadRole.StartingSix if pid in payload.starting_player_ids else SquadRole.Bench
            mp.is_captain = pid == payload.captain_player_id
            mp.is_goalkeeper = pid == payload.goalkeeper_player_id
    for mp in participant.players:
        mp.is_captain = mp.player_id == payload.captain_player_id
        mp.is_goalkeeper = mp.player_id == payload.goalkeeper_player_id
    db.commit()
    db.refresh(participant)
    return participant.players


def update_match_player(db: Session, match: Match, match_player_id: str, payload: MatchPlayerUpdate) -> MatchPlayer:
    mp = db.get(MatchPlayer, match_player_id)
    if not mp:
        raise HTTPException(status_code=404, detail="Match player not found")
    participant = db.get(MatchParticipant, mp.match_participant_id)
    if not participant or participant.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match player not found")
    if payload.is_captain:
        for other in participant.players:
            other.is_captain = False
    if payload.is_goalkeeper:
        for other in participant.players:
            other.is_goalkeeper = False
    for field in ("squad_role", "is_captain", "is_goalkeeper", "status", "suspension_remaining_secs"):
        value = getattr(payload, field)
        if value is not None:
            setattr(mp, field, value)
    db.commit()
    db.refresh(mp)
    return mp


def delete_match_player(db: Session, match: Match, match_player_id: str) -> None:
    mp = db.get(MatchPlayer, match_player_id)
    if not mp:
        raise HTTPException(status_code=404, detail="Match player not found")
    participant = db.get(MatchParticipant, mp.match_participant_id)
    if not participant or participant.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match player not found")
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        raise HTTPException(status_code=409, detail="Cannot remove a player after the match has started")
    db.delete(mp)
    db.commit()


def add_team_official(db: Session, participant: MatchParticipant, payload: TeamOfficialCreate) -> TeamOfficial:
    official = TeamOfficial(
        match_participant_id=participant.id,
        user_id=payload.user_id,
        role=payload.role,
        name=payload.name,
    )
    db.add(official)
    db.commit()
    db.refresh(official)
    return official


def delete_team_official(db: Session, participant: MatchParticipant, official_id: str) -> None:
    official = db.get(TeamOfficial, official_id)
    if not official or official.match_participant_id != participant.id:
        raise HTTPException(status_code=404, detail="Team official not found")
    db.delete(official)
    db.commit()


def add_match_official(db: Session, match: Match, payload: MatchOfficialCreate) -> MatchOfficial:
    name = payload.name
    if payload.user_id and not name:
        from app.models import User

        user = db.get(User, payload.user_id)
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        name = user.full_name
    if not name:
        raise HTTPException(status_code=422, detail="Official name or user is required")
    existing = db.scalar(
        select(MatchOfficial).where(MatchOfficial.match_id == match.id, MatchOfficial.role == payload.role)
    )
    if existing:
        existing.user_id = payload.user_id
        existing.name = name
        db.commit()
        db.refresh(existing)
        return existing
    official = MatchOfficial(match_id=match.id, user_id=payload.user_id, role=payload.role, name=name)
    db.add(official)
    db.commit()
    db.refresh(official)
    return official


def update_match_official(db: Session, match: Match, official_id: str, payload: MatchOfficialUpdate) -> MatchOfficial:
    official = db.get(MatchOfficial, official_id)
    if not official or official.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match official not found")
    for field in ("role", "name", "user_id"):
        value = getattr(payload, field)
        if value is not None:
            setattr(official, field, value)
    db.commit()
    db.refresh(official)
    return official


def delete_match_official(db: Session, match: Match, official_id: str) -> None:
    official = db.get(MatchOfficial, official_id)
    if not official or official.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match official not found")
    db.delete(official)
    db.commit()


def _current_period(db: Session, match: Match) -> MatchPeriod:
    _ensure_live_children(db, match)
    state = match.live_state
    if state and state.current_period_id:
        period = db.get(MatchPeriod, state.current_period_id)
        if period:
            return period
    period = next((p for p in match.periods if p.status == PeriodStatus.Active), None)
    if not period:
        period = match.periods[0] if match.periods else None
    if not period:
        raise HTTPException(status_code=409, detail="Match has no periods configured")
    return period


def start_match(db: Session, match: Match) -> Match:
    _ensure_live_children(db, match)
    if match.status in (MatchStatus.Running, MatchStatus.Paused, MatchStatus.HalfTime, MatchStatus.Completed):
        raise HTTPException(status_code=409, detail="Match has already started")
    if len(match.participants) != 2:
        raise HTTPException(status_code=400, detail="Assign both teams before starting the match")
    if any(len(p.players) < 5 for p in match.participants):
        # Roll ball allows up to 6 players on court; warn only when no players exist at all.
        if any(len(p.players) == 0 for p in match.participants):
            raise HTTPException(status_code=400, detail="Add players to both team squads before starting")
    period = _current_period(db, match)
    period.status = PeriodStatus.Active
    period.started_at = utcnow()
    rule = match.rule
    state = match.live_state
    state.current_period_id = period.id
    state.timer_status = TimerStatus.Running
    state.clock_remaining_secs = period.duration_min * 60
    state.clock_elapsed_secs = 0
    state.period_label = period.label
    state.period_short = period.short_code
    state.buzzer_status = BuzzerStatus.Ready
    match.status = MatchStatus.Running
    db.commit()
    db.refresh(match)
    return match


def pause_match(db: Session, match: Match) -> Match:
    _ensure_live_children(db, match)
    if match.status != MatchStatus.Running:
        raise HTTPException(status_code=409, detail="Match is not running")
    match.status = MatchStatus.Paused
    match.live_state.timer_status = TimerStatus.Paused
    db.commit()
    db.refresh(match)
    return match


def resume_match(db: Session, match: Match) -> Match:
    _ensure_live_children(db, match)
    if match.status not in (MatchStatus.Paused, MatchStatus.HalfTime):
        raise HTTPException(status_code=409, detail="Match is not paused")
    match.status = MatchStatus.Running
    match.live_state.timer_status = TimerStatus.Running
    db.commit()
    db.refresh(match)
    return match


def update_live_state(db: Session, match: Match, payload: LiveStateUpdate) -> MatchLiveState:
    _ensure_live_children(db, match)
    state = match.live_state
    if payload.timer_status is not None:
        try:
            state.timer_status = TimerStatus(payload.timer_status)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid timer status") from exc
        if state.timer_status == TimerStatus.Running and match.status in (MatchStatus.Paused, MatchStatus.HalfTime):
            match.status = MatchStatus.Running
        elif state.timer_status == TimerStatus.Paused and match.status == MatchStatus.Running:
            match.status = MatchStatus.Paused
    if payload.clock_remaining_secs is not None:
        state.clock_remaining_secs = max(0, payload.clock_remaining_secs)
    if payload.clock_elapsed_secs is not None:
        state.clock_elapsed_secs = max(0, payload.clock_elapsed_secs)
    if payload.active_possession_participant_id is not None:
        pid = payload.active_possession_participant_id or None
        if pid:
            participant = db.get(MatchParticipant, pid)
            if not participant or participant.match_id != match.id:
                raise HTTPException(status_code=404, detail="Participant not found for possession")
            match.live_state.active_possession_participant_id = pid
        else:
            state.active_possession_participant_id = None
    if payload.buzzer_status is not None:
        try:
            state.buzzer_status = BuzzerStatus(payload.buzzer_status)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid buzzer status") from exc
    db.commit()
    db.refresh(state)
    return state


def advance_period(db: Session, match: Match) -> Match:
    _ensure_live_children(db, match)
    if match.status == MatchStatus.Completed:
        raise HTTPException(status_code=409, detail="Match is already completed")
    current = _current_period(db, match)
    if current and current.status == PeriodStatus.Active:
        current.status = PeriodStatus.Completed
        current.ended_at = utcnow()
    next_period = next(
        (p for p in sorted(match.periods, key=lambda x: x.sequence_no) if p.status == PeriodStatus.Pending),
        None,
    )
    state = match.live_state
    if not next_period:
        if match.rule and match.rule.extra_time_enabled and _scores(match)[0] == _scores(match)[1]:
            next_period = _create_extra_period(db, match)
        else:
            return complete_match(db, match)
    next_period.status = PeriodStatus.Active
    next_period.started_at = utcnow()
    state.current_period_id = next_period.id
    state.clock_remaining_secs = next_period.duration_min * 60
    state.clock_elapsed_secs = 0
    state.period_label = next_period.label
    state.period_short = next_period.short_code
    state.timer_status = TimerStatus.Running
    match.status = MatchStatus.Running
    db.commit()
    db.refresh(match)
    return match


def _create_extra_period(db: Session, match: Match) -> MatchPeriod:
    existing_extra = [p for p in match.periods if p.is_extra_time]
    sequence = max(p.sequence_no for p in match.periods) + 1
    if not existing_extra:
        code, label, short = PeriodCode.ExtraTime1, "Extra Time 1", "ET1"
    elif len(existing_extra) == 1:
        code, label, short = PeriodCode.ExtraTime2, "Extra Time 2", "ET2"
    else:
        code, label, short = PeriodCode.GrandGoal, "Grand Goal", "GG"
    period = MatchPeriod(
        match_id=match.id,
        sequence_no=sequence,
        code=code,
        label=label,
        short_code=short,
        duration_min=5 if code != PeriodCode.GrandGoal else 1,
        is_extra_time=True,
        status=PeriodStatus.Pending,
    )
    db.add(period)
    db.flush()
    match.periods.append(period)
    return period


def _stat_period_field(period: MatchPeriod) -> str:
    if period.is_extra_time:
        return "goals_p4"
    return "goals_p1" if period.code == PeriodCode.FirstHalf else "goals_p3"


def _next_sequence(db: Session, match_id: str) -> int:
    current = db.scalar(select(func.max(MatchEvent.sequence_no)).where(MatchEvent.match_id == match_id))
    return (current or 0) + 1


def create_event(db: Session, match: Match, payload: MatchEventCreate) -> MatchEvent:
    _ensure_live_children(db, match)
    state = match.live_state
    period = db.get(MatchPeriod, payload.match_period_id) if payload.match_period_id else _current_period(db, match)
    if not period or period.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match period not found")
    participant = None
    if payload.match_participant_id:
        participant = db.get(MatchParticipant, payload.match_participant_id)
        if not participant or participant.match_id != match.id:
            raise HTTPException(status_code=404, detail="Match participant not found")
    mp = None
    if payload.match_player_id:
        mp = db.get(MatchPlayer, payload.match_player_id)
        if not mp:
            raise HTTPException(status_code=404, detail="Match player not found")
        if participant and mp.match_participant_id != participant.id:
            raise HTTPException(status_code=422, detail="Player does not belong to the selected team")
        participant = participant or db.get(MatchParticipant, mp.match_participant_id)
    assist_mp = None
    if payload.assist_match_player_id:
        assist_mp = db.get(MatchPlayer, payload.assist_match_player_id)
        if not assist_mp:
            raise HTTPException(status_code=404, detail="Assist player not found")
        if participant and assist_mp.match_participant_id != participant.id:
            raise HTTPException(status_code=422, detail="Assist player must belong to the same team")

    event_type = payload.event_type
    title = payload.title
    if not title:
        title = {
            EventType.Goal: "Goal",
            EventType.PersonalFoul: "Personal foul",
            EventType.YellowCard: "Yellow card",
            EventType.RedCard: "Red card",
            EventType.Timeout: "Timeout",
            EventType.HalfTime: "Half time",
            EventType.FullTime: "Full time",
            EventType.GrandGoal: "Grand goal",
        }.get(event_type, event_type.value)

    clock = payload.game_clock_secs if payload.game_clock_secs is not None else state.clock_elapsed_secs
    event = MatchEvent(
        match_id=match.id,
        match_period_id=period.id,
        sequence_no=_next_sequence(db, match.id),
        game_clock_secs=clock,
        event_type=event_type,
        match_participant_id=participant.id if participant else None,
        match_player_id=mp.id if mp else None,
        assist_match_player_id=assist_mp.id if assist_mp else None,
        title=title,
        detail=payload.detail,
        result_text=payload.result_text,
        suspension_secs=payload.suspension_secs,
        status=EventStatus.Active,
    )
    db.add(event)
    db.flush()

    if event_type in (EventType.Goal, EventType.GrandGoal) and participant:
        participant.score += 1
        goal_attr = "home_goals" if participant.side == TeamSide.Home else "away_goals"
        setattr(period, goal_attr, getattr(period, goal_attr) + 1)
        if mp:
            if not mp.stat:
                mp.stat = PlayerMatchStat(match_player_id=mp.id)
                db.add(mp.stat)
            field = _stat_period_field(period)
            setattr(mp.stat, field, getattr(mp.stat, field) + 1)
        if assist_mp and assist_mp.stat:
            assist_mp.stat.assists += 1
        if event_type == EventType.GrandGoal and mp:
            match.grand_goal_player_id = mp.player_id
    elif event_type in (EventType.PersonalFoul, EventType.YellowCard, EventType.RedCard) and participant:
        participant.team_fouls += 1
        if mp:
            if not mp.stat:
                mp.stat = PlayerMatchStat(match_player_id=mp.id)
                db.add(mp.stat)
            if event_type == EventType.PersonalFoul:
                mp.stat.personal_fouls += 1
            elif event_type == EventType.YellowCard:
                mp.stat.yellow_cards += 1
            else:
                mp.stat.red_cards += 1
            suspension_secs = payload.suspension_secs
            rule = match.rule
            if suspension_secs <= 0:
                if event_type == EventType.YellowCard:
                    suspension_secs = (rule.yellow_card_suspension_min if rule else 2) * 60
                elif event_type == EventType.RedCard:
                    suspension_secs = max(60, (rule.half_duration_min if rule else 25) * 60)
                elif event_type == EventType.PersonalFoul and mp.stat.personal_fouls >= (
                    rule.personal_fouls_send_off if rule else 3
                ):
                    suspension_secs = max(60, (rule.half_duration_min if rule else 25) * 60)
            if suspension_secs > 0:
                event.suspension_secs = suspension_secs
                mp.status = PlayerStatus.Suspended
                mp.suspension_remaining_secs = suspension_secs
                db.add(
                    PlayerSuspension(
                        match_player_id=mp.id,
                        trigger_event_id=event.id,
                        started_clock_secs=clock,
                        duration_sec=suspension_secs,
                        ends_clock_secs=clock + suspension_secs,
                        status=SuspensionStatus.Active,
                    )
                )
    elif event_type == EventType.Timeout and participant:
        _start_timeout(db, match, participant, period, payload.suspension_secs or None)
    elif event_type == EventType.HalfTime:
        if match.status == MatchStatus.Running:
            match.status = MatchStatus.HalfTime
            state.timer_status = TimerStatus.Paused
    elif event_type == EventType.FullTime:
        event.home_score_after, event.away_score_after = _scores(match)
    event.home_score_after, event.away_score_after = _scores(match)
    if event_type != EventType.FullTime:
        event.result_text = event.result_text or f"{event.home_score_after}-{event.away_score_after}"
    state.last_event_id = event.id
    db.commit()
    db.refresh(event)
    return event


def undo_event(db: Session, match: Match, payload: UndoRequest) -> MatchEvent | None:
    _ensure_live_children(db, match)
    state = match.live_state
    if payload.event_id:
        event = db.get(MatchEvent, payload.event_id)
        if not event or event.match_id != match.id:
            raise HTTPException(status_code=404, detail="Event not found")
    else:
        event = db.scalar(
            select(MatchEvent)
            .where(MatchEvent.match_id == match.id, MatchEvent.status == EventStatus.Active)
            .order_by(MatchEvent.sequence_no.desc())
            .limit(1)
        )
    if not event or event.status != EventStatus.Active:
        raise HTTPException(status_code=409, detail="No active event to undo")
    # Undoing non-last events can make score restoration ambiguous, so only undo the latest active event.
    latest = db.scalar(
        select(MatchEvent)
        .where(MatchEvent.match_id == match.id, MatchEvent.status == EventStatus.Active)
        .order_by(MatchEvent.sequence_no.desc())
        .limit(1)
    )
    if latest and latest.id != event.id:
        raise HTTPException(status_code=409, detail="Only the most recent active event can be undone")

    participant = db.get(MatchParticipant, event.match_participant_id) if event.match_participant_id else None
    period = db.get(MatchPeriod, event.match_period_id)
    mp = db.get(MatchPlayer, event.match_player_id) if event.match_player_id else None
    if event.event_type in (EventType.Goal, EventType.GrandGoal) and participant:
        participant.score = max(0, participant.score - 1)
        if period:
            attr = "home_goals" if participant.side == TeamSide.Home else "away_goals"
            setattr(period, attr, max(0, getattr(period, attr) - 1))
        if mp and mp.stat:
            field = _stat_period_field(period) if period else "goals_p1"
            setattr(mp.stat, field, max(0, getattr(mp.stat, field) - 1))
        if event.assist_match_player_id:
            assist = db.get(MatchPlayer, event.assist_match_player_id)
            if assist and assist.stat:
                assist.stat.assists = max(0, assist.stat.assists - 1)
        if event.event_type == EventType.GrandGoal and match.grand_goal_player_id == (mp.player_id if mp else None):
            match.grand_goal_player_id = None
    elif event.event_type in (EventType.PersonalFoul, EventType.YellowCard, EventType.RedCard) and participant:
        participant.team_fouls = max(0, participant.team_fouls - 1)
        if mp and mp.stat:
            if event.event_type == EventType.PersonalFoul:
                mp.stat.personal_fouls = max(0, mp.stat.personal_fouls - 1)
            elif event.event_type == EventType.YellowCard:
                mp.stat.yellow_cards = max(0, mp.stat.yellow_cards - 1)
            else:
                mp.stat.red_cards = max(0, mp.stat.red_cards - 1)
        for suspension in list(mp.suspensions) if mp else []:
            if suspension.trigger_event_id == event.id:
                suspension.status = SuspensionStatus.Completed
                if mp:
                    mp.suspension_remaining_secs = 0
                    mp.status = PlayerStatus.Active
                db.delete(suspension)
    elif event.event_type == EventType.Timeout and participant:
        participant.timeouts_used = max(0, participant.timeouts_used - 1)
        timeout = db.scalar(select(Timeout).where(Timeout.match_id == match.id).order_by(Timeout.started_clock_secs.desc()).limit(1))
        if timeout:
            db.delete(timeout)
        if state.timer_status == TimerStatus.Paused:
            state.timer_status = TimerStatus.Running
            if match.status == MatchStatus.Paused:
                match.status = MatchStatus.Running
    event.status = EventStatus.Undone
    previous = db.scalar(
        select(MatchEvent)
        .where(
            MatchEvent.match_id == match.id,
            MatchEvent.status == EventStatus.Active,
            MatchEvent.id != event.id,
        )
        .order_by(MatchEvent.sequence_no.desc())
        .limit(1)
    )
    state.last_event_id = previous.id if previous else None
    db.commit()
    db.refresh(event)
    return event


def _start_timeout(
    db: Session,
    match: Match,
    participant: MatchParticipant,
    period: MatchPeriod,
    duration_sec: int | None,
) -> Timeout:
    if participant.timeouts_used >= participant.timeouts_allowed:
        raise HTTPException(status_code=409, detail="No timeouts remaining for this team")
    state = match.live_state
    running = db.scalar(
        select(Timeout).where(Timeout.match_id == match.id, Timeout.status == TimeoutStatus.Running)
    )
    if running:
        raise HTTPException(status_code=409, detail="A timeout is already running")
    timeout = Timeout(
        match_id=match.id,
        match_participant_id=participant.id,
        match_period_id=period.id,
        started_clock_secs=state.clock_elapsed_secs,
        duration_sec=duration_sec or (match.rule.timeout_duration_sec if match.rule else 60),
        status=TimeoutStatus.Running,
    )
    db.add(timeout)
    participant.timeouts_used += 1
    if state.timer_status == TimerStatus.Running:
        state.timer_status = TimerStatus.Paused
        match.status = MatchStatus.Paused
    return timeout


def start_timeout(db: Session, match: Match, payload: TimeoutStartRequest) -> Timeout:
    _ensure_live_children(db, match)
    if match.status not in (MatchStatus.Running, MatchStatus.Paused):
        raise HTTPException(status_code=409, detail="Timeouts can only be called while the match is running")
    participant = db.get(MatchParticipant, payload.match_participant_id)
    if not participant or participant.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match participant not found")
    period = (
        db.get(MatchPeriod, payload.match_period_id)
        if payload.match_period_id
        else _current_period(db, match)
    )
    if not period or period.match_id != match.id:
        raise HTTPException(status_code=404, detail="Match period not found")
    event = create_event(
        db,
        match,
        MatchEventCreate(
            event_type=EventType.Timeout,
            match_period_id=period.id,
            match_participant_id=participant.id,
            title="Timeout",
            detail="",
            suspension_secs=payload.duration_sec or 0,
        ),
    )
    timeout = db.scalar(
        select(Timeout)
        .where(Timeout.match_id == match.id, Timeout.status == TimeoutStatus.Running)
        .order_by(Timeout.started_clock_secs.desc())
        .limit(1)
    )
    if not timeout:
        timeout = Timeout(
            match_id=match.id,
            match_participant_id=participant.id,
            match_period_id=period.id,
            started_clock_secs=match.live_state.clock_elapsed_secs,
            duration_sec=payload.duration_sec or (match.rule.timeout_duration_sec if match.rule else 60),
            status=TimeoutStatus.Running,
        )
        db.add(timeout)
        db.commit()
    return timeout


def end_timeout(db: Session, match: Match, timeout_id: str) -> Timeout:
    timeout = db.get(Timeout, timeout_id)
    if not timeout or timeout.match_id != match.id:
        raise HTTPException(status_code=404, detail="Timeout not found")
    if timeout.status != TimeoutStatus.Running:
        raise HTTPException(status_code=409, detail="Timeout is not running")
    timeout.status = TimeoutStatus.Completed
    timeout.ended_at = utcnow()
    state = match.live_state
    state.timer_status = TimerStatus.Running
    if match.status == MatchStatus.Paused:
        match.status = MatchStatus.Running
    db.commit()
    db.refresh(timeout)
    return timeout


def complete_match(db: Session, match: Match) -> Match:
    _ensure_live_children(db, match)
    home = _participant_by_side(match, TeamSide.Home)
    away = _participant_by_side(match, TeamSide.Away)
    if home and away:
        home.is_winner = home.score > away.score
        away.is_winner = away.score > home.score
        if home.score > away.score:
            match.winner_team_id = home.team_id
        elif away.score > home.score:
            match.winner_team_id = away.team_id
        else:
            match.winner_team_id = None
        if match.rule:
            total = max(1, home.possession_seconds + away.possession_seconds)
            home.possession_pct = round(home.possession_seconds * 100 / total, 2)
            away.possession_pct = round(away.possession_seconds * 100 / total, 2)
    now = utcnow()
    for period in match.periods:
        if period.status in (PeriodStatus.Active, PeriodStatus.Pending):
            period.status = PeriodStatus.Completed
            if not period.ended_at:
                period.ended_at = now
    for timeout in match.timeouts:
        if timeout.status == TimeoutStatus.Running:
            timeout.status = TimeoutStatus.Completed
            timeout.ended_at = now
    for suspension in db.scalars(
        select(PlayerSuspension)
        .join(PlayerSuspension.match_player)
        .join(MatchPlayer.participant)
        .where(
            PlayerSuspension.status == SuspensionStatus.Active,
            MatchParticipant.match_id == match.id,
        )
    ).all():
        suspension.status = SuspensionStatus.Completed
    for p in match.participants:
        for mp in p.players:
            if mp.status == PlayerStatus.Suspended:
                mp.status = PlayerStatus.Active
            mp.suspension_remaining_secs = 0
    match.status = MatchStatus.Completed
    if match.live_state:
        match.live_state.timer_status = TimerStatus.Stopped
        match.live_state.buzzer_status = BuzzerStatus.Ready
    db.flush()
    sheet = _ensure_scoresheet(db, match)
    _run_verification_checks(db, match, sheet)
    db.commit()
    db.refresh(match)
    return match


def _ensure_scoresheet(db: Session, match: Match) -> Scoresheet:
    sheet = match.scoresheet
    if not sheet:
        sheet = Scoresheet(
            match_id=match.id,
            match_code=match.match_code,
            status=ScoresheetStatus.Draft,
            generated_at=utcnow(),
        )
        db.add(sheet)
        db.flush()
        match.scoresheet = sheet
    existing_roles = {(s.role_code, s.match_player_id, s.match_official_id) for s in sheet.signoffs}
    for p in match.participants:
        captain = next((mp for mp in p.players if mp.is_captain), None) or (p.players[0] if p.players else None)
        role_code = SignoffRole.CaptainA if p.side == TeamSide.Home else SignoffRole.CaptainB
        key = (role_code, captain.id if captain else None, None)
        if key not in existing_roles and not any(s.role_code == role_code for s in sheet.signoffs):
            signoff = ScoresheetSignoff(
                scoresheet_id=sheet.id,
                role_code=role_code,
                role_label="Captain Team A" if p.side == TeamSide.Home else "Captain Team B",
                signer_name=captain.name_snapshot if captain else (p.team.name if p.team else ""),
                match_player_id=captain.id if captain else None,
            )
            db.add(signoff)
            sheet.signoffs.append(signoff)
    for official in match.officials:
        signoff_role = OFFICIAL_TO_SIGNOFF.get(official.role)
        if not signoff_role:
            continue
        if any(s.role_code == signoff_role for s in sheet.signoffs):
            continue
        signoff = ScoresheetSignoff(
            scoresheet_id=sheet.id,
            role_code=signoff_role,
            role_label=official.role.value.replace("Referee", "Referee ").replace("Official", "Official "),
            signer_name=official.name,
            match_official_id=official.id,
        )
        db.add(signoff)
        sheet.signoffs.append(signoff)
    db.flush()
    return sheet


def update_scoresheet(db: Session, match: Match, payload: ScoresheetUpdate) -> Scoresheet:
    _ensure_live_children(db, match)
    sheet = _ensure_scoresheet(db, match)
    if sheet.status == ScoresheetStatus.VerifiedLocked:
        raise HTTPException(status_code=409, detail="Scoresheet is verified and locked")
    if payload.remarks is not None:
        sheet.remarks = payload.remarks
    if payload.status is not None:
        sheet.status = payload.status
    db.commit()
    db.refresh(sheet)
    return sheet


def add_signoff(db: Session, match: Match, payload: ScoresheetSignoffSetup) -> ScoresheetSignoff:
    sheet = _ensure_scoresheet(db, match)
    if sheet.status == ScoresheetStatus.VerifiedLocked:
        raise HTTPException(status_code=409, detail="Scoresheet is verified and locked")
    existing = next((s for s in sheet.signoffs if s.role_code == payload.role_code), None)
    if existing:
        existing.role_label = payload.role_label or existing.role_label
        existing.signer_name = payload.signer_name or existing.signer_name
        existing.match_player_id = payload.match_player_id
        existing.match_official_id = payload.match_official_id
        db.commit()
        db.refresh(existing)
        return existing
    signoff = ScoresheetSignoff(
        scoresheet_id=sheet.id,
        role_code=payload.role_code,
        role_label=payload.role_label,
        signer_name=payload.signer_name,
        match_player_id=payload.match_player_id,
        match_official_id=payload.match_official_id,
    )
    db.add(signoff)
    sheet.signoffs.append(signoff)
    db.commit()
    db.refresh(signoff)
    return signoff


def update_signoff(
    db: Session, match: Match, signoff_id: str, payload: SignoffUpdate
) -> ScoresheetSignoff:
    signoff = db.get(ScoresheetSignoff, signoff_id)
    if not signoff:
        raise HTTPException(status_code=404, detail="Signoff not found")
    sheet = signoff.scoresheet
    if not sheet or sheet.match_id != match.id:
        raise HTTPException(status_code=404, detail="Signoff not found")
    if sheet.status == ScoresheetStatus.VerifiedLocked:
        raise HTTPException(status_code=409, detail="Scoresheet is verified and locked")
    signoff.is_signed = payload.is_signed
    signoff.signed_at = utcnow() if payload.is_signed else None
    if payload.signer_name:
        signoff.signer_name = payload.signer_name
    if payload.signature_svg:
        signoff.signature_svg = payload.signature_svg
    if payload.is_signed:
        sheet.status = ScoresheetStatus.AwaitingSignOff
    db.commit()
    db.refresh(signoff)
    return signoff


def _run_verification_checks(db: Session, match: Match, sheet: Scoresheet) -> list[ScoresheetVerification]:
    home = _participant_by_side(match, TeamSide.Home)
    away = _participant_by_side(match, TeamSide.Away)
    # Goal reconciliation: sum of active goal/grand-goal events per participant equals score.
    active_goals = db.scalars(
        select(MatchEvent).where(
            MatchEvent.match_id == match.id,
            MatchEvent.status == EventStatus.Active,
            MatchEvent.event_type.in_([EventType.Goal, EventType.GrandGoal]),
        )
    ).all()
    goal_counts: dict[str, int] = {}
    for ev in active_goals:
        if ev.match_participant_id:
            goal_counts[ev.match_participant_id] = goal_counts.get(ev.match_participant_id, 0) + 1
    home_pid = home.id if home else None
    away_pid = away.id if away else None
    reconcile = bool(
        home
        and away
        and goal_counts.get(home_pid, 0) == home.score
        and goal_counts.get(away_pid, 0) == away.score
    )
    running_timeouts = db.scalar(
        select(Timeout).where(Timeout.match_id == match.id, Timeout.status == TimeoutStatus.Running)
    )
    checks = [
        (
            VerificationCheck.MatchCompleted,
            "Match status is completed",
            match.status.value,
            match.status == MatchStatus.Completed,
        ),
        (
            VerificationCheck.GoalsReconcileWithScore,
            "Goal events reconcile with score",
            f"{home.score if home else 0}-{away.score if away else 0}",
            reconcile,
        ),
        (
            VerificationCheck.NoTimeoutRunning,
            "No timeout is running",
            "0 running" if not running_timeouts else "Timeout active",
            running_timeouts is None,
        ),
    ]
    now = utcnow()
    for code, label, value_text, passed in checks:
        record = next((v for v in sheet.verifications if v.check_code == code), None)
        if not record:
            record = ScoresheetVerification(scoresheet_id=sheet.id, check_code=code)
            db.add(record)
            sheet.verifications.append(record)
        record.label = label
        record.value_text = value_text
        record.passed = passed
        record.checked_at = now
    db.flush()
    return list(sheet.verifications)


def verify_scoresheet(db: Session, match: Match) -> Scoresheet:
    _ensure_live_children(db, match)
    sheet = _ensure_scoresheet(db, match)
    if match.status != MatchStatus.Completed and any(p.status == PeriodStatus.Active for p in match.periods):
        raise HTTPException(status_code=409, detail="Complete the match before verifying the scoresheet")
    if sheet.status == ScoresheetStatus.VerifiedLocked:
        return sheet
    checks = _run_verification_checks(db, match, sheet)
    if not all(check.passed for check in checks):
        sheet.status = ScoresheetStatus.AwaitingSignOff
        db.commit()
        raise HTTPException(
            status_code=409,
            detail="Verification checks failed: " + "; ".join(c.label for c in checks if not c.passed),
        )
    if any(not s.is_signed for s in sheet.signoffs):
        raise HTTPException(status_code=409, detail="All required sign-offs must be signed first")
    sheet.status = ScoresheetStatus.VerifiedLocked
    sheet.verified_at = utcnow()
    match.status = MatchStatus.Completed
    if match.winner_team_id is None:
        home = _participant_by_side(match, TeamSide.Home)
        away = _participant_by_side(match, TeamSide.Away)
        if home and away and home.score != away.score:
            match.winner_team_id = home.team_id if home.score > away.score else away.team_id
    db.commit()
    db.refresh(sheet)
    return sheet
