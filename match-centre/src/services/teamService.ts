import { api } from '../api/client';
import { cached } from '../lib/cache';
import { CONFIG } from '../config';
import { REGISTERED_TEAMS } from '../data/teams';
import type { TeamWithRoster } from '../types/api';

export const teamService = {
  /**
   * Registered teams with rosters. Cached for a day. If the API has never been
   * reachable on this device, the bundled demo register is used so setup still works.
   */
  async list(force = false): Promise<TeamWithRoster[]> {
    try {
      const res = await cached('teams', async () => (await api.get<{ data: TeamWithRoster[] }>('/teams')).data.data, { ttl: CONFIG.ttl.teams, force });
      return res.data;
    } catch {
      return REGISTERED_TEAMS;
    }
  },
};
