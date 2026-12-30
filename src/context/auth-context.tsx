import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import {
  getAccessToken,
  getRefreshToken,
  clearAuthTokens,
  getErrorMessage,
  setAuthTokens,
} from '@/api/client';
import { responseData } from '@/api/response';
import {
  getMeQueryKey,
  useActivateUser,
  useAssignRole,
  useCreateInvite,
  useLogin,
  useLogout,
  useMe,
  useMakeCaptain,
  useRemovePlayer,
  useRemoveRole,
  useRegisterPlayer,
  useReviewTeam,
  useListAllPlayers,
  useListRoles,
  useListTeams,
  useListTeamPlayers,
  useListUsers,
  useSignup,
  useSuspendUser,
  useUpdatePlayer,
  useUpdatePlayerStatus,
  useUpdateTeam,
  useUpdateUser,
} from '@/api/generated/endpoints';
import {
  AgeGroup,
  type AccountRole,
  type PlayerUpdate,
  TeamApprovalStatus,
  type TeamUpdate,
  UserStatus,
} from '@/api/generated/models';
import type {
  AppUser,
  PlayerInput,
  PlayerRecord,
  SignupTeamAdminInput,
  TeamInfo,
  TeamStatus,
  UserRole,
} from '@/lib/auth-data';

type AuthResult = { ok: true } | { ok: false; error: string };

type InviteUserInput = {
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  teamId: string | null;
};

type BackendTeam = {
  id: string;
  name: string;
  short_code: string;
  city: string;
  state: string;
  home_venue: string;
  category: 'Men' | 'Women';
  age_group: string;
  coach_name: string;
  manager_name: string;
  contact_email: string;
  contact_phone: string;
  color_hex: string;
  registered_on: string;
  approval_status: string;
  committee_note?: string;
};

type BackendPlayer = {
  id: string;
  team_id: string;
  full_name: string;
  jersey_no: string;
  position: string;
  date_of_birth?: string | null;
  phone?: string;
  email?: string;
  guardian_name?: string;
  guardian_phone?: string;
  status: string;
  is_captain: boolean;
  registered_on: string;
  notes?: string;
};

type BackendUser = {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  roles: string[];
  team_id?: string | null;
  status: string;
  created_at: string;
};

type BackendRole = {
  id: string;
  code: string;
};

type LoginResponse = {
  access_token: string;
  refresh_token: string;
  user: BackendUser;
};

type AuthContextValue = {
  user: AppUser | null;
  users: AppUser[];
  teams: TeamInfo[];
  players: PlayerRecord[];
  currentTeam: TeamInfo | null;
  currentPlayers: PlayerRecord[];
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<AuthResult>;
  signupTeamAdmin: (input: SignupTeamAdminInput) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateTeam: (teamId: string, patch: Partial<TeamInfo>) => Promise<void>;
  updateTeamStatus: (teamId: string, status: TeamStatus, note?: string) => Promise<void>;
  addPlayer: (teamId: string, input: PlayerInput) => Promise<PlayerRecord>;
  updatePlayer: (playerId: string, patch: Partial<PlayerRecord>) => Promise<void>;
  removePlayer: (playerId: string) => Promise<void>;
  updateUserRole: (userId: string, role: UserRole) => Promise<void>;
  updateUserStatus: (userId: string, status: AppUser['status']) => Promise<void>;
  inviteUser: (input: InviteUserInput) => Promise<AuthResult>;
  teamName: (teamId: string | null) => string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const apiRoleToUi: Record<string, UserRole> = {
  TeamAdmin: 'team_admin',
  Coach: 'coach',
  Player: 'player',
  MatchAdmin: 'match_admin',
  Committee: 'committee',
};

const uiRoleToApi: Record<UserRole, string> = {
  team_admin: 'TeamAdmin',
  coach: 'Coach',
  player: 'Player',
  match_admin: 'MatchAdmin',
  committee: 'Committee',
};

const uiAgeGroupToApi: Record<string, AgeGroup> = {
  'Senior (Above 17)': AgeGroup.Senior_Above17,
  'Junior (Under 17)': AgeGroup.Junior_Under17,
  'Sub-Junior (Under 14)': AgeGroup.SubJunior_Under14,
  'Mini (Under 11)': AgeGroup.Mini_Under11,
  [AgeGroup.Senior_Above17]: AgeGroup.Senior_Above17,
  [AgeGroup.Junior_Under17]: AgeGroup.Junior_Under17,
  [AgeGroup.SubJunior_Under14]: AgeGroup.SubJunior_Under14,
  [AgeGroup.Mini_Under11]: AgeGroup.Mini_Under11,
};

function toApiAgeGroup(value: string): AgeGroup {
  const ageGroup = uiAgeGroupToApi[value];
  if (!ageGroup) throw new Error(`Unknown age group: ${value}`);
  return ageGroup;
}

const apiPositionToUi: Record<string, PlayerRecord['position']> = {
  Goalkeeper: 'Goalkeeper',
  Defender: 'Defender',
  AllRounder: 'All-rounder',
  Attacker: 'Attacker',
};

function mapTeam(team: BackendTeam): TeamInfo {
  const status =
    team.approval_status === 'ChangesRequested'
      ? 'changes_requested'
      : team.approval_status.toLowerCase();
  return {
    id: team.id,
    name: team.name,
    shortCode: team.short_code,
    city: team.city,
    state: team.state,
    homeVenue: team.home_venue,
    category: team.category,
    ageGroup: team.age_group,
    coachName: team.coach_name,
    managerName: team.manager_name,
    contactEmail: team.contact_email,
    contactPhone: team.contact_phone,
    colorHex: team.color_hex,
    registeredOn: team.registered_on,
    status: status as TeamStatus,
    committeeNote: team.committee_note,
  };
}

function mapPlayer(player: BackendPlayer): PlayerRecord {
  const position = apiPositionToUi[player.position];
  if (!position) throw new Error(`Unknown player position: ${player.position}`);
  return {
    id: player.id,
    teamId: player.team_id,
    name: player.full_name,
    jerseyNo: player.jersey_no,
    position,
    dateOfBirth: player.date_of_birth ?? '',
    phone: player.phone ?? '',
    email: player.email ?? '',
    guardianName: player.guardian_name ?? '',
    guardianPhone: player.guardian_phone ?? '',
    status: player.status.toLowerCase() as PlayerRecord['status'],
    isCaptain: player.is_captain,
    registeredOn: player.registered_on,
    notes: player.notes ?? '',
  };
}

function mapUser(user: BackendUser): AppUser {
  const role = apiRoleToUi[user.roles[0] ?? ''];
  if (!role) throw new Error(`User ${user.id} has no supported account role.`);
  return {
    id: user.id,
    name: user.full_name,
    email: user.email,
    phone: user.phone ?? '',
    role,
    teamId: user.team_id ?? null,
    status: user.status.toLowerCase() as AppUser['status'],
    joinedOn: user.created_at.slice(0, 10),
  };
}

function body<T>(response: { data: unknown } | undefined): T | undefined {
  return responseData<T>(response);
}

function playerRequest(input: Partial<PlayerRecord>): PlayerUpdate {
  const request: PlayerUpdate = {};
  if (input.name !== undefined) request.full_name = input.name;
  if (input.jerseyNo !== undefined) request.jersey_no = input.jerseyNo;
  if (input.position !== undefined) {
    request.position = input.position === 'All-rounder' ? 'AllRounder' : input.position;
  }
  if (input.dateOfBirth !== undefined) request.date_of_birth = input.dateOfBirth || null;
  if (input.phone !== undefined) request.phone = input.phone;
  if (input.email !== undefined) request.email = input.email;
  if (input.guardianName !== undefined) request.guardian_name = input.guardianName;
  if (input.guardianPhone !== undefined) request.guardian_phone = input.guardianPhone;
  if (input.status !== undefined) {
    request.status = input.status[0].toUpperCase() + input.status.slice(1);
  }
  if (input.isCaptain !== undefined) request.is_captain = input.isCaptain;
  if (input.notes !== undefined) request.notes = input.notes;
  return request;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const authenticated = Boolean(getAccessToken());
  const meQuery = useMe({ query: { enabled: authenticated, retry: false } });
  const user = useMemo(() => {
    const data = body<BackendUser>(meQuery.data);
    return data ? mapUser(data) : null;
  }, [meQuery.data]);

  const teamsQuery = useListTeams(undefined, { query: { enabled: authenticated } });
  const usersQuery = useListUsers(undefined, { query: { enabled: authenticated } });
  const playersQuery = useListAllPlayers(undefined, { query: { enabled: authenticated } });
  const rolesQuery = useListRoles({ query: { enabled: authenticated } });
  const teamPlayersQuery = useListTeamPlayers(user?.teamId ?? '', undefined, {
    query: { enabled: authenticated && Boolean(user?.teamId) },
  });

  const teams = useMemo(() => {
    const rows = body<{ teams: BackendTeam[] }>(teamsQuery.data)?.teams ?? [];
    return rows.map(mapTeam);
  }, [teamsQuery.data]);
  const users = useMemo(() => {
    const rows = body<{ users: BackendUser[] }>(usersQuery.data)?.users ?? [];
    return rows.map(mapUser);
  }, [usersQuery.data]);
  const players = useMemo(() => {
    const rows = body<{ players: BackendPlayer[] }>(playersQuery.data)?.players ?? [];
    return rows.map(mapPlayer);
  }, [playersQuery.data]);
  const currentTeam = teams.find((team) => team.id === user?.teamId) ?? null;
  const currentPlayers = useMemo(() => {
    const rows = body<{ players: BackendPlayer[] }>(teamPlayersQuery.data)?.players;
    return rows ? rows.map(mapPlayer) : players.filter((player) => player.teamId === user?.teamId);
  }, [players, teamPlayersQuery.data, user?.teamId]);

  const loginMutation = useLogin();
  const signupMutation = useSignup();
  const logoutMutation = useLogout();
  const updateTeamMutation = useUpdateTeam();
  const reviewTeamMutation = useReviewTeam();
  const registerPlayerMutation = useRegisterPlayer();
  const updatePlayerMutation = useUpdatePlayer();
  const removePlayerMutation = useRemovePlayer();
  const makeCaptainMutation = useMakeCaptain();
  const updatePlayerStatusMutation = useUpdatePlayerStatus();
  const updateUserMutation = useUpdateUser();
  const assignRoleMutation = useAssignRole();
  const removeRoleMutation = useRemoveRole();
  const suspendUserMutation = useSuspendUser();
  const activateUserMutation = useActivateUser();
  const createInviteMutation = useCreateInvite();

  const refreshDirectory = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['/api/v1/teams'] }),
      queryClient.invalidateQueries({ queryKey: ['/api/v1/users'] }),
      queryClient.invalidateQueries({ queryKey: ['/api/v1/players'] }),
      queryClient.invalidateQueries({ queryKey: ['/api/v1/roles'] }),
    ]);
  };

  const login = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const response = await loginMutation.mutateAsync({
        data: { email: email.trim().toLowerCase(), password },
      });
      const result = body<LoginResponse>(response);
      if (!result?.access_token || !result.refresh_token || !result.user) {
        throw new Error('The sign-in response did not include a valid session.');
      }
      setAuthTokens(result.access_token, result.refresh_token);
      queryClient.setQueryData(getMeQueryKey(), {
        data: result.user,
        status: 200 as const,
        headers: response.headers,
      });
      await refreshDirectory();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: getErrorMessage(error, 'Unable to sign in.') };
    }
  };

  const signupTeamAdmin = async (input: SignupTeamAdminInput): Promise<AuthResult> => {
    try {
      const response = await signupMutation.mutateAsync({
        data: {
          full_name: input.name.trim(),
          email: input.email.trim().toLowerCase(),
          phone: input.phone.trim(),
          password: input.password,
          team_name: input.teamName.trim(),
          short_code: input.shortCode.trim().toUpperCase(),
          city: input.city.trim(),
          state: input.state.trim(),
          home_venue: input.homeVenue.trim(),
          category: input.category,
          age_group: toApiAgeGroup(input.ageGroup),
        },
      });
      const result = body<LoginResponse>(response);
      if (!result?.access_token || !result.refresh_token || !result.user) {
        throw new Error('The registration response did not include a valid session.');
      }
      setAuthTokens(result.access_token, result.refresh_token);
      queryClient.setQueryData(getMeQueryKey(), {
        data: result.user,
        status: 200 as const,
        headers: response.headers,
      });
      await refreshDirectory();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: getErrorMessage(error, 'Unable to register the team.') };
    }
  };

  const logout = async () => {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await logoutMutation.mutateAsync({ data: { refresh_token: refreshToken } });
      }
    } finally {
      clearAuthTokens();
      queryClient.clear();
    }
  };

  const updateTeam = async (teamId: string, patch: Partial<TeamInfo>) => {
    const data: TeamUpdate = {};
    if (patch.name !== undefined) data.name = patch.name;
    if (patch.shortCode !== undefined) data.short_code = patch.shortCode;
    if (patch.city !== undefined) data.city = patch.city;
    if (patch.state !== undefined) data.state = patch.state;
    if (patch.homeVenue !== undefined) data.home_venue = patch.homeVenue;
    if (patch.category !== undefined) data.category = patch.category;
    if (patch.ageGroup !== undefined) data.age_group = toApiAgeGroup(patch.ageGroup);
    if (patch.coachName !== undefined) data.coach_name = patch.coachName;
    if (patch.managerName !== undefined) data.manager_name = patch.managerName;
    if (patch.contactEmail !== undefined) data.contact_email = patch.contactEmail;
    if (patch.contactPhone !== undefined) data.contact_phone = patch.contactPhone;
    if (patch.colorHex !== undefined) data.color_hex = patch.colorHex;
    if (patch.status !== undefined) {
      data.approval_status = (
        patch.status === 'changes_requested' ? 'ChangesRequested' : patch.status[0].toUpperCase() + patch.status.slice(1)
      ) as TeamApprovalStatus;
    }
    if (patch.committeeNote !== undefined) data.committee_note = patch.committeeNote;
    await updateTeamMutation.mutateAsync({ teamId, data });
    await refreshDirectory();
  };

  const updateTeamStatus = async (teamId: string, status: TeamStatus, note?: string) => {
    if (status === 'pending') {
      await updateTeam(teamId, { status, committeeNote: note });
      return;
    }
    await reviewTeamMutation.mutateAsync({
      teamId,
      data: {
        decision: status === 'approved' ? 'Approved' : 'ChangesRequested',
        note,
      },
    });
    await refreshDirectory();
  };

  const addPlayer = async (teamId: string, input: PlayerInput) => {
    const response = await registerPlayerMutation.mutateAsync({
      teamId,
      data: {
        full_name: input.name.trim(),
        jersey_no: input.jerseyNo.trim(),
        position: input.position === 'All-rounder' ? 'AllRounder' : input.position,
        date_of_birth: input.dateOfBirth.trim() || null,
        phone: input.phone.trim(),
        email: input.email.trim().toLowerCase(),
        guardian_name: input.guardianName.trim(),
        guardian_phone: input.guardianPhone.trim(),
        status: input.status[0].toUpperCase() + input.status.slice(1),
        is_captain: input.isCaptain,
        notes: input.notes.trim(),
      },
    });
    await refreshDirectory();
    const record = body<BackendPlayer>(response);
    if (!record) throw new Error('The player registration response was empty.');
    return mapPlayer(record);
  };

  const updatePlayer = async (playerId: string, patch: Partial<PlayerRecord>) => {
    const player = players.find((item) => item.id === playerId);
    if (!player) throw new Error(`Player ${playerId} is not available in the loaded roster.`);
    const data = playerRequest(patch);
    if (patch.status !== undefined) {
      await updatePlayerStatusMutation.mutateAsync({
        teamId: player.teamId,
        playerId,
        params: { status: patch.status[0].toUpperCase() + patch.status.slice(1) },
      });
      delete data.status;
    }
    if (Object.keys(data).length) {
      await updatePlayerMutation.mutateAsync({ teamId: player.teamId, playerId, data });
    }
    if (patch.isCaptain) {
      await makeCaptainMutation.mutateAsync({ teamId: player.teamId, playerId });
    }
    await refreshDirectory();
  };

  const removePlayer = async (playerId: string) => {
    const player = players.find((item) => item.id === playerId);
    if (!player) throw new Error(`Player ${playerId} is not available in the loaded roster.`);
    await removePlayerMutation.mutateAsync({ teamId: player.teamId, playerId });
    await refreshDirectory();
  };

  const updateUserRole = async (userId: string, role: UserRole) => {
    const target = users.find((item) => item.id === userId);
    const roleRows = body<{ roles: BackendRole[] }>(rolesQuery.data)?.roles ?? [];
    const existingRoleId = roleRows.find((item) => apiRoleToUi[item.code] === target?.role)?.id;
    const newRole = roleRows.find((item) => apiRoleToUi[item.code] === role);
    if (!target || !newRole) throw new Error(`Unable to resolve the requested role "${role}".`);
    if (existingRoleId) {
      await removeRoleMutation.mutateAsync({ userId, roleId: existingRoleId });
    }
    await assignRoleMutation.mutateAsync({ userId, data: { role_id: newRole.id } });
    await refreshDirectory();
  };

  const updateUserStatus = async (userId: string, status: AppUser['status']) => {
    if (status === 'suspended') {
      await suspendUserMutation.mutateAsync({ userId });
    } else if (status === 'active') {
      await activateUserMutation.mutateAsync({ userId });
    } else {
      await updateUserMutation.mutateAsync({ userId, data: { status: 'Invited' as UserStatus } });
    }
    await refreshDirectory();
  };

  const inviteUser = async (input: InviteUserInput): Promise<AuthResult> => {
    try {
      await createInviteMutation.mutateAsync({
        data: {
          email: input.email.trim().toLowerCase(),
          full_name: input.name.trim(),
          phone: input.phone?.trim() ?? '',
          role: uiRoleToApi[input.role] as AccountRole,
          team_id: input.teamId,
        },
      });
      await refreshDirectory();
      return { ok: true };
    } catch (error) {
      return { ok: false, error: getErrorMessage(error, 'Unable to send the invitation.') };
    }
  };

  const teamName = (teamId: string | null) => {
    if (!teamId) return 'Competition office';
    return teams.find((team) => team.id === teamId)?.name ?? 'Unassigned';
  };

  const error =
    meQuery.error ??
    teamsQuery.error ??
    usersQuery.error ??
    playersQuery.error ??
    teamPlayersQuery.error ??
    rolesQuery.error;

  const value: AuthContextValue = {
    user,
    users,
    teams,
    players,
    currentTeam,
    currentPlayers,
    isLoading: authenticated && (meQuery.isLoading || teamsQuery.isLoading),
    error: error ? getErrorMessage(error) : null,
    login,
    signupTeamAdmin,
    logout,
    updateTeam,
    updateTeamStatus,
    addPlayer,
    updatePlayer,
    removePlayer,
    updateUserRole,
    updateUserStatus,
    inviteUser,
    teamName,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
