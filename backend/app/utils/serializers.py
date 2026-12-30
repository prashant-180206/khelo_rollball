"""Small JSON-friendly serializer helpers for SQLAlchemy objects."""
from __future__ import annotations

from datetime import date, datetime, time
from decimal import Decimal
from enum import Enum
from typing import Any

from app.models import (
    Competition,
    Court,
    Match,
    MatchEvent,
    MatchLiveState,
    MatchOfficial,
    MatchParticipant,
    MatchPeriod,
    MatchPlayer,
    MatchRule,
    Permission,
    Player,
    PlayerMatchStat,
    PlayerSuspension,
    Role,
    RulePreset,
    Scoresheet,
    ScoresheetSignoff,
    ScoresheetVerification,
    Team,
    TeamOfficial,
    TeamReview,
    Timeout,
    Tournament,
    TournamentGroup,
    TournamentSlot,
    TournamentStage,
    TournamentTeam,
    TournamentVenue,
    User,
    UserInvite,
    UserRole,
    UserSession,
    Venue,
)


def val(value: Any) -> Any:
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, datetime):
        return value.isoformat()
    if isinstance(value, (date, time)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    return value


def row(obj: Any, fields: list[str], **extra: Any) -> dict:
    data = {field: val(getattr(obj, field, None)) for field in fields}
    data.update(extra)
    return data


def role_out(role: Role) -> dict:
    return {
        "id": role.id,
        "code": val(role.code),
        "name": role.name,
        "description": role.description,
        "permissions": [val(p.code) for p in role.permissions],
    }


def permission_out(permission: Permission) -> dict:
    return {"id": permission.id, "code": val(permission.code), "label": permission.label}


def team_out(team: Team, include_players: bool = False, include_reviews: bool = True) -> dict:
    data = {
        "id": team.id,
        "name": team.name,
        "short_code": team.short_code,
        "color_hex": team.color_hex,
        "city": team.city,
        "state": team.state,
        "home_venue": team.home_venue,
        "category": val(team.category),
        "age_group": val(team.age_group),
        "contact_email": team.contact_email,
        "contact_phone": team.contact_phone,
        "registered_on": val(team.registered_on),
        "approval_status": val(team.approval_status),
        "committee_note": team.committee_note,
        "coach_name": team.coach_name,
        "manager_name": team.manager_name,
        "is_active": team.is_active,
        "created_at": val(team.created_at),
        "updated_at": val(team.updated_at),
    }
    if include_players:
        data["players"] = [player_out(p) for p in team.players]
    if include_reviews:
        data["reviews"] = [
            {
                "id": review.id,
                "decision": val(review.decision),
                "note": review.note,
                "reviewed_at": val(review.reviewed_at),
                "reviewer_id": review.reviewer_id,
                "reviewer_name": review.reviewer.full_name if review.reviewer else None,
            }
            for review in sorted(team.reviews, key=lambda r: r.reviewed_at or datetime.min, reverse=True)
        ]
    return data


def player_out(player: Player) -> dict:
    return {
        "id": player.id,
        "team_id": player.team_id,
        "user_id": player.user_id,
        "jersey_no": player.jersey_no,
        "full_name": player.full_name,
        "display_name": player.display_name,
        "position": val(player.position),
        "date_of_birth": val(player.date_of_birth),
        "phone": player.phone,
        "email": player.email,
        "guardian_name": player.guardian_name,
        "guardian_phone": player.guardian_phone,
        "status": val(player.status),
        "is_captain": player.is_captain,
        "is_active": player.is_active,
        "registered_on": val(player.registered_on),
        "notes": player.notes,
        "created_at": val(player.created_at),
        "updated_at": val(player.updated_at),
    }


def user_out(user: User) -> dict:
    permissions = sorted({val(p.code) for role in user.roles for p in role.permissions})
    return {
        "id": user.id,
        "email": user.email,
        "phone": user.phone,
        "full_name": user.full_name,
        "status": val(user.status),
        "team_id": user.team_id,
        "team": team_out(user.team, include_reviews=False) if user.team else None,
        "roles": [val(role.code) for role in user.roles],
        "role_details": [role_out(role) for role in user.roles],
        "permissions": permissions,
        "last_login_at": val(user.last_login_at),
        "created_at": val(user.created_at),
        "updated_at": val(user.updated_at),
    }


def session_out(session: UserSession) -> dict:
    return {
        "id": session.id,
        "device_name": session.device_name,
        "platform": session.platform,
        "ip_address": session.ip_address,
        "user_agent": session.user_agent,
        "status": val(session.status),
        "created_at": val(session.created_at),
        "last_used_at": val(session.last_used_at),
        "expires_at": val(session.expires_at),
        "revoked_at": val(session.revoked_at),
        "revoked_reason": session.revoked_reason,
        "current": False,
    }


def invite_out(invite: UserInvite) -> dict:
    return {
        "id": invite.id,
        "email": invite.email,
        "full_name": invite.full_name,
        "phone": invite.phone,
        "role_id": invite.role_id,
        "role": val(invite.role.code) if invite.role else None,
        "role_name": invite.role.name if invite.role else None,
        "team_id": invite.team_id,
        "team_name": invite.team.name if invite.team else None,
        "invited_by": invite.invited_by,
        "status": val(invite.status),
        "expires_at": val(invite.expires_at),
        "accepted_at": val(invite.accepted_at),
        "created_at": val(invite.created_at),
    }


def competition_out(obj: Competition) -> dict:
    return row(obj, ["id", "name", "season_year", "organizer", "created_at", "updated_at"])


def venue_out(venue: Venue, include_courts: bool = True) -> dict:
    data = row(venue, ["id", "name", "city", "created_at", "updated_at"])
    if include_courts:
        data["courts"] = [court_out(c) for c in venue.courts]
    return data


def court_out(court: Court) -> dict:
    return {
        "id": court.id,
        "venue_id": court.venue_id,
        "venue_name": court.venue.name if court.venue else None,
        "label": court.label,
        "created_at": val(court.created_at),
        "updated_at": val(court.updated_at),
    }


def rule_preset_out(preset: RulePreset) -> dict:
    return {
        "id": preset.id,
        "name": val(preset.name),
        "age_group": val(preset.age_group),
        "half_duration_min": preset.half_duration_min,
        "half_time_interval_min": preset.half_time_interval_min,
        "timeouts_per_half": preset.timeouts_per_half,
        "timeout_duration_sec": preset.timeout_duration_sec,
        "note": preset.note,
    }


def tournament_out(t: Tournament, detail: bool = False) -> dict:
    data = {
        "id": t.id,
        "competition_id": t.competition_id,
        "name": t.name,
        "category": val(t.category),
        "age_group": val(t.age_group),
        "format": val(t.format),
        "organizer": t.organizer,
        "start_date": val(t.start_date),
        "end_date": val(t.end_date),
        "primary_venue_id": t.primary_venue_id,
        "primary_venue_name": t.primary_venue.name if t.primary_venue else None,
        "primary_venue_city": t.primary_venue_city,
        "court_count": t.court_count,
        "rules_preset_id": t.rules_preset_id,
        "rules_preset": rule_preset_out(t.rules_preset) if t.rules_preset else None,
        "status": val(t.status),
        "generated_on": val(t.generated_on),
        "created_by": t.created_by,
        "created_at": val(t.created_at),
        "updated_at": val(t.updated_at),
    }
    if detail:
        data["teams"] = [
            {
                "team_id": tt.team_id,
                "name": tt.team.name if tt.team else "",
                "short_code": tt.team.short_code if tt.team else "",
                "seed_no": tt.seed_no,
                "group_label": tt.group_label,
                "status": val(tt.status),
                "registered_at": val(tt.registered_at),
            }
            for tt in t.teams
        ]
        data["stages"] = [
            {
                "id": stage.id,
                "name": stage.name,
                "position": stage.position,
                "parent_stage_id": stage.parent_stage_id,
                "groups": [{"id": g.id, "label": g.label} for g in stage.groups],
            }
            for stage in t.stages
        ]
        data["venues"] = [
            {"venue_id": tv.venue_id, "name": tv.venue.name if tv.venue else "", "city": tv.venue.city if tv.venue else ""}
            for tv in t.venues
        ]
        data["slots"] = [{"id": s.id, "start_time": val(s.start_time)} for s in t.slots]
        data["matches"] = [match_out(m) for m in sorted(t.matches, key=lambda m: (m.scheduled_date or date.max, m.start_time or time.max, m.match_no))]
    return data


def match_rule_out(rule: MatchRule | None) -> dict | None:
    if not rule:
        return None
    return {
        "id": rule.id,
        "match_id": rule.match_id,
        "preset_id": rule.preset_id,
        "preset_name": val(rule.preset_name),
        "half_duration_min": rule.half_duration_min,
        "half_time_interval_min": rule.half_time_interval_min,
        "timeouts_per_half_per_team": rule.timeouts_per_half_per_team,
        "timeout_duration_sec": rule.timeout_duration_sec,
        "extra_time_enabled": rule.extra_time_enabled,
        "extra_time_timeouts_enabled": rule.extra_time_timeouts_enabled,
        "yellow_card_suspension_min": rule.yellow_card_suspension_min,
        "personal_fouls_send_off": rule.personal_fouls_send_off,
        "team_foul_penalty_threshold": rule.team_foul_penalty_threshold,
    }


def match_stat_out(stat: PlayerMatchStat | None) -> dict | None:
    if not stat:
        return None
    return {
        "id": stat.id,
        "match_player_id": stat.match_player_id,
        "goals_p1": stat.goals_p1,
        "goals_p2": stat.goals_p2,
        "goals_p3": stat.goals_p3,
        "goals_p4": stat.goals_p4,
        "total_goals": stat.total_goals,
        "assists": stat.assists,
        "personal_fouls": stat.personal_fouls,
        "other_fouls": stat.other_fouls,
        "yellow_cards": stat.yellow_cards,
        "red_cards": stat.red_cards,
    }


def match_player_out(mp: MatchPlayer) -> dict:
    return {
        "id": mp.id,
        "match_participant_id": mp.match_participant_id,
        "player_id": mp.player_id,
        "jersey_no": mp.jersey_no,
        "name_snapshot": mp.name_snapshot,
        "squad_role": val(mp.squad_role),
        "is_captain": mp.is_captain,
        "is_goalkeeper": mp.is_goalkeeper,
        "status": val(mp.status),
        "suspension_remaining_secs": mp.suspension_remaining_secs,
        "stat": match_stat_out(mp.stat),
    }


def participant_out(p: MatchParticipant) -> dict:
    return {
        "id": p.id,
        "match_id": p.match_id,
        "team_id": p.team_id,
        "team_name": p.team.name if p.team else "",
        "short_code": p.team.short_code if p.team else "",
        "color_hex": p.team.color_hex if p.team else "#2563eb",
        "side": val(p.side),
        "display_label": val(p.display_label),
        "score": p.score,
        "team_fouls": p.team_fouls,
        "timeouts_used": p.timeouts_used,
        "timeouts_allowed": p.timeouts_allowed,
        "possession_seconds": p.possession_seconds,
        "possession_pct": val(p.possession_pct),
        "is_winner": p.is_winner,
        "players": [match_player_out(mp) for mp in sorted(p.players, key=lambda x: (x.jersey_no.zfill(4)))],
        "officials": [
            {"id": o.id, "user_id": o.user_id, "role": val(o.role), "name": o.name} for o in p.officials
        ],
    }


def official_out(o: MatchOfficial) -> dict:
    return {
        "id": o.id,
        "match_id": o.match_id,
        "user_id": o.user_id,
        "role": val(o.role),
        "name": o.name,
    }


def period_out(p: MatchPeriod) -> dict:
    return {
        "id": p.id,
        "match_id": p.match_id,
        "sequence_no": p.sequence_no,
        "code": val(p.code),
        "label": p.label,
        "short_code": p.short_code,
        "duration_min": p.duration_min,
        "is_extra_time": p.is_extra_time,
        "status": val(p.status),
        "home_goals": p.home_goals,
        "away_goals": p.away_goals,
        "started_at": val(p.started_at),
        "ended_at": val(p.ended_at),
    }


def live_state_out(state: MatchLiveState | None) -> dict | None:
    if not state:
        return None
    return {
        "match_id": state.match_id,
        "current_period_id": state.current_period_id,
        "timer_status": val(state.timer_status),
        "clock_remaining_secs": state.clock_remaining_secs,
        "clock_elapsed_secs": state.clock_elapsed_secs,
        "period_label": state.period_label,
        "period_short": state.period_short,
        "active_possession_participant_id": state.active_possession_participant_id,
        "buzzer_status": val(state.buzzer_status),
        "last_event_id": state.last_event_id,
        "updated_at": val(state.updated_at),
    }


def event_out(e: MatchEvent) -> dict:
    return {
        "id": e.id,
        "match_id": e.match_id,
        "match_period_id": e.match_period_id,
        "sequence_no": e.sequence_no,
        "game_clock_secs": e.game_clock_secs,
        "event_type": val(e.event_type),
        "match_participant_id": e.match_participant_id,
        "match_player_id": e.match_player_id,
        "assist_match_player_id": e.assist_match_player_id,
        "title": e.title,
        "detail": e.detail,
        "result_text": e.result_text,
        "home_score_after": e.home_score_after,
        "away_score_after": e.away_score_after,
        "suspension_secs": e.suspension_secs,
        "status": val(e.status),
        "created_at": val(e.created_at),
    }


def timeout_out(t: Timeout) -> dict:
    return {
        "id": t.id,
        "match_id": t.match_id,
        "match_participant_id": t.match_participant_id,
        "match_period_id": t.match_period_id,
        "started_clock_secs": t.started_clock_secs,
        "duration_sec": t.duration_sec,
        "status": val(t.status),
        "ended_at": val(t.ended_at),
    }


def suspension_out(s: PlayerSuspension) -> dict:
    return {
        "id": s.id,
        "match_player_id": s.match_player_id,
        "trigger_event_id": s.trigger_event_id,
        "started_clock_secs": s.started_clock_secs,
        "duration_sec": s.duration_sec,
        "ends_clock_secs": s.ends_clock_secs,
        "status": val(s.status),
    }


def scoresheet_out(sheet: Scoresheet, include_relations: bool = True) -> dict:
    data = {
        "id": sheet.id,
        "match_id": sheet.match_id,
        "match_code": sheet.match_code,
        "status": val(sheet.status),
        "remarks": sheet.remarks,
        "generated_at": val(sheet.generated_at),
        "verified_at": val(sheet.verified_at),
    }
    if include_relations:
        data["signoffs"] = [
            {
                "id": s.id,
                "role_code": val(s.role_code),
                "role_label": s.role_label,
                "signer_name": s.signer_name,
                "match_player_id": s.match_player_id,
                "match_official_id": s.match_official_id,
                "is_signed": s.is_signed,
                "signed_at": val(s.signed_at),
                "signature_svg": s.signature_svg,
            }
            for s in sheet.signoffs
        ]
        data["verifications"] = [
            {
                "id": v.id,
                "check_code": val(v.check_code),
                "label": v.label,
                "value_text": v.value_text,
                "passed": v.passed,
                "checked_at": val(v.checked_at),
            }
            for v in sheet.verifications
        ]
    return data


def match_out(m: Match, detail: bool = False) -> dict:
    data = {
        "id": m.id,
        "match_code": m.match_code,
        "match_no": m.match_no,
        "competition_id": m.competition_id,
        "competition_name": m.competition.name if m.competition else None,
        "tournament_id": m.tournament_id,
        "tournament_stage_id": m.tournament_stage_id,
        "tournament_group_id": m.tournament_group_id,
        "court_id": m.court_id,
        "venue_id": m.court.venue_id if m.court else None,
        "venue_name": m.court.venue.name if m.court and m.court.venue else None,
        "court_label": m.court.label if m.court else None,
        "category": val(m.category),
        "age_group": val(m.age_group),
        "stage": val(m.stage),
        "scheduled_date": val(m.scheduled_date),
        "start_time": val(m.start_time),
        "status": val(m.status),
        "toss_won_by_team_id": m.toss_won_by_team_id,
        "toss_choice": val(m.toss_choice),
        "winner_team_id": m.winner_team_id,
        "grand_goal_player_id": m.grand_goal_player_id,
        "created_at": val(m.created_at),
        "updated_at": val(m.updated_at),
        "home": participant_out(next((p for p in m.participants if val(p.side) == "Home"), None)) if any(val(p.side) == "Home" for p in m.participants) else None,
        "away": participant_out(next((p for p in m.participants if val(p.side) == "Away"), None)) if any(val(p.side) == "Away" for p in m.participants) else None,
    }
    if detail:
        data["participants"] = [participant_out(p) for p in m.participants]
        data["rule"] = match_rule_out(m.rule)
        data["live_state"] = live_state_out(m.live_state)
        data["periods"] = [period_out(p) for p in m.periods]
        data["officials"] = [official_out(o) for o in m.officials]
        data["events"] = [event_out(e) for e in m.events]
        data["timeouts"] = [timeout_out(t) for t in m.timeouts]
        data["scoresheet"] = scoresheet_out(m.scoresheet) if m.scoresheet else None
    return data
