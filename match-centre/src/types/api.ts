import type { Action, Player, Setup, TeamId } from '../engine/types';

export interface User { id: string; email: string; name: string; role: 'superuser' | 'admin' | 'scorer' | string }

export interface LoginResponse { accessToken: string; refreshToken: string; expiresIn?: number; user: User }

export interface Page<T> { data: T[]; page: number; limit: number; total: number; totalPages: number }

export type MatchStatus = 'scheduled' | 'ready' | 'live' | 'final' | 'cancelled' | 'abandoned';

export interface TeamRef { id: string; name: string; code: string; color: string }

export interface MatchSummary {
  id: string;
  tournamentId: string;
  tournament: string;
  matchNo: string;
  stage: string;
  venue: string;
  court: string;
  date: string;
  time: string;
  category: string;
  ageGroup: string;
  status: MatchStatus;
  score: Record<TeamId, number>;
  teamA: TeamRef;
  teamB: TeamRef;
  seq: number;
}

export interface MatchDetail extends MatchSummary {
  /** Fixture details used to prefill the setup wizard. */
  fixture: { stage: string; venue: string; court: string; date: string; time: string; matchNo: string; teamAId: string; teamBId: string; tournamentId: string };
  serverNow: number;
}

export interface Tournament {
  id: string; name: string; city: string; start: string; end: string; category: string; ageGroup: string; matches: number;
}

export interface TeamWithRoster { id: string; name: string; code: string; color: string; coach: string; manager: string; players: Player[] }

export interface SearchResults {
  matches: MatchSummary[];
  tournaments: Tournament[];
  teams: TeamRef[];
  players: { teamId: string; teamName: string; jersey: string; name: string }[];
}

/** An event the server refused, e.g. because the sheet is already locked. */
export interface RejectedAction { id: string; type: string; code: string; message: string }

export interface ActionsResponse { actions: Action[]; rejected?: RejectedAction[]; seq: number; serverNow: number }

export interface ListParams { page?: number; limit?: number; q?: string; status?: MatchStatus | ''; tournamentId?: string }

export type { Setup };
