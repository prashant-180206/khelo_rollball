"""Database enumerations from docs/database-schema.puml.

Values are stored using the schema member names.  `SchemaEnum._missing_`
accepts common UI spellings too (for example `team_admin`, `round_robin`,
`Senior (Above 17)` or `All-rounder`), so request bodies can use either the
schema name or the label shown in the Expo app.
"""
from __future__ import annotations

import re
from enum import Enum


def _norm(value: object) -> str:
    return re.sub(r"[^a-z0-9]", "", str(value).lower())


class SchemaEnum(str, Enum):
    @classmethod
    def _missing_(cls, value):
        if isinstance(value, str):
            needle = _norm(value)
            for member in cls:
                if _norm(member.value) == needle or _norm(member.name) == needle:
                    return member
        return None


class MatchCategory(SchemaEnum):
    Men = "Men"
    Women = "Women"


class AgeGroup(SchemaEnum):
    Senior_Above17 = "Senior_Above17"
    Junior_Under17 = "Junior_Under17"
    SubJunior_Under14 = "SubJunior_Under14"
    Mini_Under11 = "Mini_Under11"


class MatchStage(SchemaEnum):
    Group = "Group"
    RoundOf16 = "RoundOf16"
    QuarterFinal = "QuarterFinal"
    SemiFinal = "SemiFinal"
    Final = "Final"


class PlayerPosition(SchemaEnum):
    Goalkeeper = "Goalkeeper"
    Defender = "Defender"
    AllRounder = "AllRounder"
    Attacker = "Attacker"


class MatchStatus(SchemaEnum):
    Scheduled = "Scheduled"
    Setup = "Setup"
    Running = "Running"
    Paused = "Paused"
    HalfTime = "HalfTime"
    Completed = "Completed"
    Abandoned = "Abandoned"


class TossChoice(SchemaEnum):
    BallPossession = "BallPossession"
    GoalPostSide = "GoalPostSide"


class TimingPreset(SchemaEnum):
    Senior = "Senior"
    Junior = "Junior"
    SubJunior = "SubJunior"
    Mini = "Mini"
    Custom = "Custom"


class TeamSide(SchemaEnum):
    Home = "Home"
    Away = "Away"


class TeamDisplayLabel(SchemaEnum):
    TeamA = "TeamA"
    TeamB = "TeamB"


class SquadRole(SchemaEnum):
    StartingSix = "StartingSix"
    Bench = "Bench"


class PlayerStatus(SchemaEnum):
    Active = "Active"
    Pending = "Pending"
    Suspended = "Suspended"
    Injured = "Injured"


class TeamApprovalStatus(SchemaEnum):
    Pending = "Pending"
    Approved = "Approved"
    ChangesRequested = "ChangesRequested"


class TeamDecision(SchemaEnum):
    Approved = "Approved"
    ChangesRequested = "ChangesRequested"


class UserStatus(SchemaEnum):
    Active = "Active"
    Invited = "Invited"
    Suspended = "Suspended"


class AccountRole(SchemaEnum):
    TeamAdmin = "TeamAdmin"
    Coach = "Coach"
    Player = "Player"
    MatchAdmin = "MatchAdmin"
    Committee = "Committee"


class PermissionCode(SchemaEnum):
    TeamView = "TeamView"
    TeamManage = "TeamManage"
    RosterView = "RosterView"
    PlayerRegister = "PlayerRegister"
    MatchView = "MatchView"
    TournamentManage = "TournamentManage"
    MatchSchedule = "MatchSchedule"
    OfficialAssign = "OfficialAssign"
    ResultVerify = "ResultVerify"
    TeamApprove = "TeamApprove"
    RolesManage = "RolesManage"
    CommitteeDesk = "CommitteeDesk"


class InviteStatus(SchemaEnum):
    Pending = "Pending"
    Accepted = "Accepted"
    Expired = "Expired"
    Revoked = "Revoked"


class SessionStatus(SchemaEnum):
    Active = "Active"
    Revoked = "Revoked"
    Expired = "Expired"


class TournamentFormat(SchemaEnum):
    RoundRobin = "RoundRobin"
    Knockout = "Knockout"
    GroupKnockout = "GroupKnockout"


class TournamentStatus(SchemaEnum):
    Draft = "Draft"
    Active = "Active"
    Completed = "Completed"
    Archived = "Archived"


class TournamentTeamStatus(SchemaEnum):
    Registered = "Registered"
    Withdrawn = "Withdrawn"


class TeamOfficialRole(SchemaEnum):
    Coach = "Coach"
    Manager = "Manager"


class MatchOfficialRole(SchemaEnum):
    Referee1 = "Referee1"
    Referee2 = "Referee2"
    Timekeeper = "Timekeeper"
    Scorer = "Scorer"
    TableOfficial1 = "TableOfficial1"
    TableOfficial2 = "TableOfficial2"
    LineReferee1 = "LineReferee1"
    LineReferee2 = "LineReferee2"
    MatchCommissioner = "MatchCommissioner"


class PeriodCode(SchemaEnum):
    FirstHalf = "FirstHalf"
    HalfTime = "HalfTime"
    SecondHalf = "SecondHalf"
    ExtraTime1 = "ExtraTime1"
    ExtraTime2 = "ExtraTime2"
    GrandGoal = "GrandGoal"
    FullTime = "FullTime"


class PeriodStatus(SchemaEnum):
    Pending = "Pending"
    Active = "Active"
    Completed = "Completed"


class TimerStatus(SchemaEnum):
    Ready = "Ready"
    Running = "Running"
    Paused = "Paused"
    Stopped = "Stopped"


class BuzzerStatus(SchemaEnum):
    Ready = "Ready"
    Sounding = "Sounding"


class EventType(SchemaEnum):
    Goal = "Goal"
    PersonalFoul = "PersonalFoul"
    YellowCard = "YellowCard"
    RedCard = "RedCard"
    Timeout = "Timeout"
    HalfTime = "HalfTime"
    FullTime = "FullTime"
    GrandGoal = "GrandGoal"


class EventStatus(SchemaEnum):
    Active = "Active"
    Undone = "Undone"


class TimeoutStatus(SchemaEnum):
    Running = "Running"
    Completed = "Completed"
    Cancelled = "Cancelled"


class SuspensionStatus(SchemaEnum):
    Active = "Active"
    Completed = "Completed"


class ScoresheetStatus(SchemaEnum):
    Draft = "Draft"
    AwaitingSignOff = "AwaitingSignOff"
    VerifiedLocked = "VerifiedLocked"


class SignoffRole(SchemaEnum):
    CaptainA = "CaptainA"
    CaptainB = "CaptainB"
    TableOfficial1 = "TableOfficial1"
    TableOfficial2 = "TableOfficial2"
    Referee1 = "Referee1"
    Referee2 = "Referee2"
    LineReferee1 = "LineReferee1"
    LineReferee2 = "LineReferee2"
    MatchCommissioner = "MatchCommissioner"


class VerificationCheck(SchemaEnum):
    MatchCompleted = "MatchCompleted"
    GoalsReconcileWithScore = "GoalsReconcileWithScore"
    NoTimeoutRunning = "NoTimeoutRunning"
