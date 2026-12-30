import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

import {
  CURRENT_DATE,
  DEMO_PASSWORD,
  DEMO_PLAYERS,
  DEMO_TEAMS,
  DEMO_USERS,
  type AppUser,
  type PlayerInput,
  type PlayerRecord,
  type SignupTeamAdminInput,
  type TeamInfo,
  type TeamStatus,
  type UserRole,
} from '@/lib/auth-data';

type AuthResult = { ok: true } | { ok: false; error: string };

type InviteUserInput = {
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  teamId: string | null;
};

type AuthContextValue = {
  user: AppUser | null;
  users: AppUser[];
  teams: TeamInfo[];
  players: PlayerRecord[];
  currentTeam: TeamInfo | null;
  currentPlayers: PlayerRecord[];
  login: (email: string, password: string) => AuthResult;
  signupTeamAdmin: (input: SignupTeamAdminInput) => AuthResult;
  logout: () => void;
  updateTeam: (teamId: string, patch: Partial<TeamInfo>) => void;
  updateTeamStatus: (teamId: string, status: TeamStatus, note?: string) => void;
  addPlayer: (teamId: string, input: PlayerInput) => PlayerRecord;
  updatePlayer: (playerId: string, patch: Partial<PlayerRecord>) => void;
  removePlayer: (playerId: string) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  updateUserStatus: (userId: string, status: AppUser['status']) => void;
  inviteUser: (input: InviteUserInput) => AuthResult;
  teamName: (teamId: string | null) => string;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<AppUser[]>(DEMO_USERS);
  const [teams, setTeams] = useState<TeamInfo[]>(DEMO_TEAMS);
  const [players, setPlayers] = useState<PlayerRecord[]>(DEMO_PLAYERS);
  const [user, setUser] = useState<AppUser | null>(null);
  const [credentials, setCredentials] = useState<Record<string, string>>(() =>
    Object.fromEntries(DEMO_USERS.map((item) => [item.email, DEMO_PASSWORD])),
  );

  const currentTeam = useMemo(
    () => (user?.teamId ? (teams.find((team) => team.id === user.teamId) ?? null) : null),
    [teams, user],
  );

  const currentPlayers = useMemo(
    () => (currentTeam ? players.filter((player) => player.teamId === currentTeam.id) : []),
    [players, currentTeam],
  );

  const teamName = (teamId: string | null) => {
    if (!teamId) return 'Competition office';
    return teams.find((team) => team.id === teamId)?.name ?? 'Unassigned';
  };

  const login = (email: string, password: string): AuthResult => {
    const normalized = email.trim().toLowerCase();
    const found = users.find((item) => item.email.toLowerCase() === normalized);
    if (!found) return { ok: false, error: 'No account found for this email address.' };
    if (found.status === 'suspended') {
      return { ok: false, error: 'This account is suspended. Contact the match handling committee.' };
    }
    if (credentials[normalized] !== password) {
      return { ok: false, error: 'Incorrect password. Use the demo password rollball for sample accounts.' };
    }
    setUser(found);
    return { ok: true };
  };

  const signupTeamAdmin = (input: SignupTeamAdminInput): AuthResult => {
    const normalized = input.email.trim().toLowerCase();
    if (users.some((item) => item.email.toLowerCase() === normalized)) {
      return { ok: false, error: 'An account already exists for this email address.' };
    }
    const teamId = makeId('team');
    const userId = makeId('user');
    const team: TeamInfo = {
      id: teamId,
      name: input.teamName.trim(),
      shortCode: input.shortCode.trim().toUpperCase(),
      city: input.city.trim(),
      state: input.state.trim(),
      homeVenue: input.homeVenue.trim(),
      category: input.category,
      ageGroup: input.ageGroup,
      coachName: 'Not appointed yet',
      managerName: input.name.trim(),
      contactEmail: normalized,
      contactPhone: input.phone.trim(),
      colorHex: '#2563eb',
      registeredOn: CURRENT_DATE,
      status: 'pending',
      committeeNote: 'New team registration awaiting committee review.',
    };
    const newUser: AppUser = {
      id: userId,
      name: input.name.trim(),
      email: normalized,
      phone: input.phone.trim(),
      role: 'team_admin',
      teamId,
      status: 'active',
      joinedOn: CURRENT_DATE,
    };
    setTeams((current) => [...current, team]);
    setUsers((current) => [...current, newUser]);
    setCredentials((current) => ({ ...current, [normalized]: input.password }));
    setUser(newUser);
    return { ok: true };
  };

  const logout = () => setUser(null);

  const updateTeam = (teamId: string, patch: Partial<TeamInfo>) => {
    setTeams((current) =>
      current.map((team) => (team.id === teamId ? { ...team, ...patch } : team)),
    );
  };

  const updateTeamStatus = (teamId: string, status: TeamStatus, note?: string) => {
    setTeams((current) =>
      current.map((team) =>
        team.id === teamId
          ? { ...team, status, committeeNote: note ?? team.committeeNote }
          : team,
      ),
    );
  };

  const addPlayer = (teamId: string, input: PlayerInput): PlayerRecord => {
    const record: PlayerRecord = {
      id: makeId('player'),
      teamId,
      name: input.name.trim(),
      jerseyNo: input.jerseyNo.trim(),
      position: input.position,
      dateOfBirth: input.dateOfBirth.trim(),
      phone: input.phone.trim(),
      email: input.email.trim().toLowerCase(),
      guardianName: input.guardianName.trim(),
      guardianPhone: input.guardianPhone.trim(),
      status: input.status,
      isCaptain: input.isCaptain,
      registeredOn: CURRENT_DATE,
      notes: input.notes.trim(),
    };
    setPlayers((current) => {
      const next = record.isCaptain
        ? current.map((player) =>
            player.teamId === teamId ? { ...player, isCaptain: false } : player,
          )
        : current;
      return [...next, record];
    });
    return record;
  };

  const updatePlayer = (playerId: string, patch: Partial<PlayerRecord>) => {
    setPlayers((current) => {
      const target = current.find((player) => player.id === playerId);
      const next =
        patch.isCaptain && target
          ? current.map((player) =>
              player.teamId === target.teamId && player.id !== playerId
                ? { ...player, isCaptain: false }
                : player,
            )
          : current;
      return next.map((player) => (player.id === playerId ? { ...player, ...patch } : player));
    });
  };

  const removePlayer = (playerId: string) => {
    setPlayers((current) => current.filter((player) => player.id !== playerId));
  };

  const updateUserRole = (userId: string, role: UserRole) => {
    setUsers((current) => current.map((item) => (item.id === userId ? { ...item, role } : item)));
    setUser((active) => (active && active.id === userId ? { ...active, role } : active));
  };

  const updateUserStatus = (userId: string, status: AppUser['status']) => {
    setUsers((current) =>
      current.map((item) => (item.id === userId ? { ...item, status } : item)),
    );
    setUser((active) => (active && active.id === userId ? { ...active, status } : active));
  };

  const inviteUser = (input: InviteUserInput): AuthResult => {
    const normalized = input.email.trim().toLowerCase();
    if (users.some((item) => item.email.toLowerCase() === normalized)) {
      return { ok: false, error: 'A user with this email already exists.' };
    }
    const invited: AppUser = {
      id: makeId('user'),
      name: input.name.trim(),
      email: normalized,
      phone: input.phone?.trim() ?? '',
      role: input.role,
      teamId: input.teamId,
      status: 'invited',
      joinedOn: CURRENT_DATE,
    };
    setUsers((current) => [...current, invited]);
    setCredentials((current) => ({ ...current, [normalized]: DEMO_PASSWORD }));
    return { ok: true };
  };

  const value: AuthContextValue = {
    user,
    users,
    teams,
    players,
    currentTeam,
    currentPlayers,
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
