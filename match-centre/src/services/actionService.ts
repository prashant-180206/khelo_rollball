import { api } from '../api/client';
import type { Action } from '../engine/types';
import type { ActionsResponse } from '../types/api';

export const actionService = {
  /** Actions with seq greater than `since`, in order. */
  async pull(matchId: string, since: number): Promise<ActionsResponse> {
    const { data } = await api.get<ActionsResponse>(`/matches/${matchId}/actions`, { params: { since }, timeout: 8000 });
    return data;
  },

  /** Send actions in order. The server ignores ids it already has, so retrying is safe. */
  async push(matchId: string, actions: Action[]): Promise<ActionsResponse> {
    // events saved on the device by an older build may carry fractional timestamps
    const whole = actions.map(a => ({ ...a, ts: Math.round(a.ts) }));
    const { data } = await api.post<ActionsResponse>(`/matches/${matchId}/actions`, { actions: whole }, { timeout: 8000 });
    return data;
  },
};
