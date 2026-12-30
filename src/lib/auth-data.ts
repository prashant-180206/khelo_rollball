export type UserRole = 'player' | 'team_admin' | 'coach' | 'match_admin' | 'committee';

export type PermissionKey =
  | 'team.view'
  | 'team.manage'
  | 'roster.view'
  | 'player.register'
  | 'match.view'
  | 'tournament.manage'
  | 'match.schedule'
  | 'official.assign'
  | 'result.verify'
  | 'team.approve'
  | 'roles.manage'
  | 'committee.desk';

export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  'team.view': 'View team information',
  'team.manage': 'Edit team information',
  'roster.view': 'View player roster',
  'player.register': 'Register & manage players',
  'match.view': 'View fixtures & schedule',
  'tournament.manage': 'Configure tournaments & generate fixtures',
  'match.schedule': 'Schedule matches',
  'official.assign': 'Assign match officials',
  'result.verify': 'Verify match results',
  'team.approve': 'Approve team registrations',
  'roles.manage': 'Manage user roles',
  'committee.desk': 'Match committee desk',
};

export type RoleMeta = {
  id: UserRole;
  label: string;
  shortLabel: string;
  initials: string;
  tagline: string;
  description: string;
  responsibilities: string[];
  permissions: PermissionKey[];
  badgeClass: string;
  softClass: string;
  textClass: string;
  barClass: string;
};

export const ROLE_ORDER: UserRole[] = [
  'team_admin',
  'coach',
  'player',
  'match_admin',
  'committee',
];

export const ROLE_META: Record<UserRole, RoleMeta> = {
  team_admin: {
    id: 'team_admin',
    label: 'Team Admin',
    shortLabel: 'Team Admin',
    initials: 'TA',
    tagline: 'Registers the team and manages the squad',
    description:
      'The primary team contact. Creates the team profile, registers players, and keeps the roster and team information current.',
    responsibilities: [
      'Create and update team information',
      'Register players and maintain the squad',
      'Appoint the coach and team manager',
      'Submit the team for committee approval',
    ],
    permissions: ['team.view', 'team.manage', 'roster.view', 'player.register', 'match.view'],
    badgeClass: 'border-blue-200 bg-blue-50',
    softClass: 'bg-blue-50 border-blue-200',
    textClass: 'text-blue-700',
    barClass: 'bg-blue-500',
  },
  coach: {
    id: 'coach',
    label: 'Coach',
    shortLabel: 'Coach',
    initials: 'CO',
    tagline: 'Reviews the squad and match-day plans',
    description:
      'Works with the team admin on selection. Reviews team information, the registered squad, and upcoming fixtures.',
    responsibilities: [
      'Review team profile and registered players',
      'Confirm squad availability for fixtures',
      'View match schedule and official assignments',
      'Coordinate with the team admin',
    ],
    permissions: ['team.view', 'roster.view', 'match.view'],
    badgeClass: 'border-emerald-200 bg-emerald-50',
    softClass: 'bg-emerald-50 border-emerald-200',
    textClass: 'text-emerald-700',
    barClass: 'bg-emerald-500',
  },
  player: {
    id: 'player',
    label: 'Player',
    shortLabel: 'Player',
    initials: 'PL',
    tagline: 'Checks team details and fixture schedule',
    description:
      'A registered athlete. Views their team profile, squad list, and upcoming match schedule.',
    responsibilities: [
      'View team profile and squad list',
      'Check fixture dates, venues and timings',
      'Keep contact details up to date with team admin',
    ],
    permissions: ['team.view', 'roster.view', 'match.view'],
    badgeClass: 'border-slate-200 bg-slate-100',
    softClass: 'bg-slate-100 border-slate-200',
    textClass: 'text-slate-700',
    barClass: 'bg-slate-500',
  },
  match_admin: {
    id: 'match_admin',
    label: 'Match Admin',
    shortLabel: 'Match Admin',
    initials: 'MA',
    tagline: 'Runs tournament setup, fixtures and match operations',
    description:
      'Owns the competition operation. Configures tournament formats, generates random fixtures, schedules venues and officials, and verifies completed results.',
    responsibilities: [
      'Configure tournament format and generate fixtures',
      'Add venues and assign fixture dates later',
      'Assign referees, timekeepers and scorers',
      'Verify scoresheets and match results',
    ],
    permissions: [
      'team.view',
      'roster.view',
      'match.view',
      'tournament.manage',
      'match.schedule',
      'official.assign',
      'result.verify',
    ],
    badgeClass: 'border-amber-200 bg-amber-50',
    softClass: 'bg-amber-50 border-amber-200',
    textClass: 'text-amber-800',
    barClass: 'bg-amber-500',
  },
  committee: {
    id: 'committee',
    label: 'Match Handling Committee',
    shortLabel: 'Committee',
    initials: 'HC',
    tagline: 'Approves teams, roles and official results',
    description:
      'The governing body for the competition. Approves team registrations, manages user roles, and oversees disciplinary and result escalations.',
    responsibilities: [
      'Approve or request changes to team registrations',
      'Assign and manage user roles across the platform',
      'Oversee match results and disciplinary escalations',
      'Audit tournament operations and committee desk',
    ],
    permissions: [
      'team.view',
      'team.approve',
      'roster.view',
      'match.view',
      'tournament.manage',
      'match.schedule',
      'official.assign',
      'result.verify',
      'roles.manage',
      'committee.desk',
    ],
    badgeClass: 'border-violet-200 bg-violet-50',
    softClass: 'bg-violet-50 border-violet-200',
    textClass: 'text-violet-700',
    barClass: 'bg-violet-500',
  },
};

export const ROLE_LIST: RoleMeta[] = ROLE_ORDER.map((role) => ROLE_META[role]);

export function hasPermission(role: UserRole, permission: PermissionKey): boolean {
  return ROLE_META[role].permissions.includes(permission);
}

export function roleLabel(role: UserRole): string {
  return ROLE_META[role].label;
}

export type TeamStatus = 'pending' | 'approved' | 'changes_requested';

export type TeamInfo = {
  id: string;
  name: string;
  shortCode: string;
  city: string;
  state: string;
  homeVenue: string;
  category: 'Men' | 'Women';
  ageGroup: string;
  coachName: string;
  managerName: string;
  contactEmail: string;
  contactPhone: string;
  colorHex: string;
  registeredOn: string;
  status: TeamStatus;
  committeeNote?: string;
};

export type PlayerStatus = 'active' | 'pending' | 'injured' | 'suspended';

export type PlayerRecord = {
  id: string;
  teamId: string;
  name: string;
  jerseyNo: string;
  position: 'Goalkeeper' | 'Defender' | 'All-rounder' | 'Attacker';
  dateOfBirth: string;
  phone: string;
  email: string;
  guardianName: string;
  guardianPhone: string;
  status: PlayerStatus;
  isCaptain: boolean;
  registeredOn: string;
  notes: string;
};

export type UserStatus = 'active' | 'invited' | 'suspended';

export type AppUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  teamId: string | null;
  status: UserStatus;
  joinedOn: string;
};

export type SignupTeamAdminInput = {
  name: string;
  email: string;
  phone: string;
  password: string;
  teamName: string;
  shortCode: string;
  city: string;
  state: string;
  homeVenue: string;
  category: 'Men' | 'Women';
  ageGroup: string;
};

export type PlayerInput = {
  name: string;
  jerseyNo: string;
  position: PlayerRecord['position'];
  dateOfBirth: string;
  phone: string;
  email: string;
  guardianName: string;
  guardianPhone: string;
  status: PlayerStatus;
  isCaptain: boolean;
  notes: string;
};

export type Fixture = {
  id: string;
  matchNo: string;
  stage: string;
  teamA: string;
  teamB: string;
  date: string;
  time: string;
  venue: string;
  court: string;
  officials: {
    referee1: string;
    referee2: string;
    timekeeper: string;
    scorer: string;
  };
  status: 'scheduled' | 'live' | 'completed';
  tournamentId?: string;
};

export const DEMO_PASSWORD = 'rollball';
export const CURRENT_DATE = '2026-12-30';
export const EVENT_NAME = 'National Roll Ball Championship 2026';
export const EVENT_VENUE = 'Shree Shiv Chhatrapati Sports Complex, Pune';

export const DEMO_TEAMS: TeamInfo[] = [
  {
    id: 'team-1',
    name: 'Maharashtra Roll Ball Academy',
    shortCode: 'MRA',
    city: 'Pune',
    state: 'Maharashtra',
    homeVenue: 'Shree Shiv Chhatrapati Sports Complex',
    category: 'Men',
    ageGroup: 'Senior (Above 17)',
    coachName: 'Vikram Bhosale',
    managerName: 'Anil Raut',
    contactEmail: 'teamadmin@rollball.test',
    contactPhone: '+91 98220 41120',
    colorHex: '#2563eb',
    registeredOn: '2026-11-08',
    status: 'approved',
    committeeNote: 'Registration verified. Squad documents received.',
  },
  {
    id: 'team-2',
    name: 'Karnataka Roll Ball Club',
    shortCode: 'KRC',
    city: 'Bengaluru',
    state: 'Karnataka',
    homeVenue: 'Kanteerava Indoor Stadium',
    category: 'Men',
    ageGroup: 'Senior (Above 17)',
    coachName: 'Rajesh Shetty',
    managerName: 'Prakash Rao',
    contactEmail: 'karnataka@rollball.test',
    contactPhone: '+91 98450 22118',
    colorHex: '#dc2626',
    registeredOn: '2026-11-12',
    status: 'pending',
    committeeNote: 'Awaiting date-of-birth proof for two players.',
  },
];

export const DEMO_PLAYERS: PlayerRecord[] = [
  {
    id: 'p-1',
    teamId: 'team-1',
    name: 'Aarav Kulkarni',
    jerseyNo: '1',
    position: 'Goalkeeper',
    dateOfBirth: '2002-04-18',
    phone: '+91 98220 11001',
    email: 'aarav.k@rollball.test',
    guardianName: 'Suresh Kulkarni',
    guardianPhone: '+91 98220 21001',
    status: 'active',
    isCaptain: false,
    registeredOn: '2026-11-10',
    notes: 'First-choice goalkeeper.',
  },
  {
    id: 'p-2',
    teamId: 'team-1',
    name: 'Rohit Patil',
    jerseyNo: '4',
    position: 'Defender',
    dateOfBirth: '2001-09-02',
    phone: '+91 98220 11002',
    email: 'rohit.p@rollball.test',
    guardianName: 'Mahesh Patil',
    guardianPhone: '+91 98220 21002',
    status: 'active',
    isCaptain: true,
    registeredOn: '2026-11-10',
    notes: 'Team captain.',
  },
  {
    id: 'p-3',
    teamId: 'team-1',
    name: 'Sarthak Deshmukh',
    jerseyNo: '7',
    position: 'Attacker',
    dateOfBirth: '2003-01-25',
    phone: '+91 98220 11003',
    email: 'sarthak.d@rollball.test',
    guardianName: 'Uday Deshmukh',
    guardianPhone: '+91 98220 21003',
    status: 'active',
    isCaptain: false,
    registeredOn: '2026-11-11',
    notes: '',
  },
  {
    id: 'p-4',
    teamId: 'team-1',
    name: 'Om Jadhav',
    jerseyNo: '9',
    position: 'All-rounder',
    dateOfBirth: '2002-07-14',
    phone: '+91 98220 11004',
    email: 'om.j@rollball.test',
    guardianName: 'Dattatray Jadhav',
    guardianPhone: '+91 98220 21004',
    status: 'active',
    isCaptain: false,
    registeredOn: '2026-11-11',
    notes: '',
  },
  {
    id: 'p-5',
    teamId: 'team-1',
    name: 'Yash Shinde',
    jerseyNo: '10',
    position: 'Attacker',
    dateOfBirth: '2004-03-09',
    phone: '+91 98220 11005',
    email: 'yash.s@rollball.test',
    guardianName: 'Ajit Shinde',
    guardianPhone: '+91 98220 21005',
    status: 'injured',
    isCaptain: false,
    registeredOn: '2026-11-12',
    notes: 'Recovering from ankle sprain; re-evaluate before quarter-final.',
  },
  {
    id: 'p-6',
    teamId: 'team-1',
    name: 'Parth More',
    jerseyNo: '11',
    position: 'Defender',
    dateOfBirth: '2002-12-30',
    phone: '+91 98220 11006',
    email: 'parth.m@rollball.test',
    guardianName: 'Sanjay More',
    guardianPhone: '+91 98220 21006',
    status: 'active',
    isCaptain: false,
    registeredOn: '2026-11-12',
    notes: '',
  },
  {
    id: 'p-7',
    teamId: 'team-1',
    name: 'Kabir Pawar',
    jerseyNo: '12',
    position: 'Goalkeeper',
    dateOfBirth: '2004-06-21',
    phone: '+91 98220 11007',
    email: 'kabir.p@rollball.test',
    guardianName: 'Nitin Pawar',
    guardianPhone: '+91 98220 21007',
    status: 'pending',
    isCaptain: false,
    registeredOn: '2026-12-27',
    notes: 'Awaiting date-of-birth certificate upload.',
  },
  {
    id: 'p-8',
    teamId: 'team-1',
    name: 'Tanmay Salunkhe',
    jerseyNo: '14',
    position: 'All-rounder',
    dateOfBirth: '2005-08-17',
    phone: '+91 98220 11008',
    email: 'tanmay.s@rollball.test',
    guardianName: 'Ravindra Salunkhe',
    guardianPhone: '+91 98220 21008',
    status: 'suspended',
    isCaptain: false,
    registeredOn: '2026-11-13',
    notes: 'One-match suspension from red card in group stage.',
  },
  {
    id: 'p-9',
    teamId: 'team-2',
    name: 'Kiran Gowda',
    jerseyNo: '1',
    position: 'Goalkeeper',
    dateOfBirth: '2001-02-11',
    phone: '+91 98450 31001',
    email: 'kiran.g@rollball.test',
    guardianName: '',
    guardianPhone: '',
    status: 'active',
    isCaptain: false,
    registeredOn: '2026-11-14',
    notes: '',
  },
  {
    id: 'p-10',
    teamId: 'team-2',
    name: 'Darshan Hegde',
    jerseyNo: '5',
    position: 'Defender',
    dateOfBirth: '2002-05-28',
    phone: '+91 98450 31002',
    email: 'darshan.h@rollball.test',
    guardianName: '',
    guardianPhone: '',
    status: 'active',
    isCaptain: true,
    registeredOn: '2026-11-14',
    notes: '',
  },
];

export const DEMO_USERS: AppUser[] = [
  {
    id: 'u-1',
    name: 'Rohan Deshmukh',
    email: 'teamadmin@rollball.test',
    phone: '+91 98220 41120',
    role: 'team_admin',
    teamId: 'team-1',
    status: 'active',
    joinedOn: '2026-11-08',
  },
  {
    id: 'u-2',
    name: 'Vikram Bhosale',
    email: 'coach@rollball.test',
    phone: '+91 98220 41121',
    role: 'coach',
    teamId: 'team-1',
    status: 'active',
    joinedOn: '2026-11-09',
  },
  {
    id: 'u-3',
    name: 'Aarav Kulkarni',
    email: 'player@rollball.test',
    phone: '+91 98220 11001',
    role: 'player',
    teamId: 'team-1',
    status: 'active',
    joinedOn: '2026-11-10',
  },
  {
    id: 'u-4',
    name: 'Meera Nair',
    email: 'matchadmin@rollball.test',
    phone: '+91 98765 20041',
    role: 'match_admin',
    teamId: null,
    status: 'active',
    joinedOn: '2026-10-20',
  },
  {
    id: 'u-5',
    name: 'Imran Shaikh',
    email: 'committee@rollball.test',
    phone: '+91 98765 20042',
    role: 'committee',
    teamId: null,
    status: 'active',
    joinedOn: '2026-10-18',
  },
  {
    id: 'u-6',
    name: 'Priya Menon',
    email: 'priya.menon@rollball.test',
    phone: '+91 98450 22118',
    role: 'team_admin',
    teamId: 'team-2',
    status: 'active',
    joinedOn: '2026-11-12',
  },
  {
    id: 'u-7',
    name: 'Rajesh Shetty',
    email: 'rajesh.shetty@rollball.test',
    phone: '+91 98450 22119',
    role: 'coach',
    teamId: 'team-2',
    status: 'active',
    joinedOn: '2026-11-12',
  },
  {
    id: 'u-8',
    name: 'Kiran Gowda',
    email: 'kiran.gowda@rollball.test',
    phone: '+91 98450 31001',
    role: 'player',
    teamId: 'team-2',
    status: 'active',
    joinedOn: '2026-11-14',
  },
];

export const DEMO_FIXTURES: Fixture[] = [
  {
    id: 'f-1',
    matchNo: '14',
    stage: 'Semi-final',
    teamA: 'Maharashtra Roll Ball Academy',
    teamB: 'Karnataka Roll Ball Club',
    date: '2026-12-30',
    time: '16:00',
    venue: 'Shree Shiv Chhatrapati Sports Complex',
    court: 'Court 1',
    officials: {
      referee1: 'R. Patil',
      referee2: 'S. Naik',
      timekeeper: 'A. Jadhav',
      scorer: 'P. Kulkarni',
    },
    status: 'scheduled',
  },
  {
    id: 'f-2',
    matchNo: '15',
    stage: 'Semi-final',
    teamA: 'Telangana Titans',
    teamB: 'Delhi Dynamos',
    date: '2026-12-30',
    time: '18:30',
    venue: 'Shree Shiv Chhatrapati Sports Complex',
    court: 'Court 2',
    officials: {
      referee1: 'M. Fernandes',
      referee2: 'K. Rao',
      timekeeper: 'N. Shah',
      scorer: '',
    },
    status: 'scheduled',
  },
  {
    id: 'f-3',
    matchNo: '13',
    stage: 'Quarter-final',
    teamA: 'Maharashtra Roll Ball Academy',
    teamB: 'Gujarat Gladiators',
    date: '2026-12-28',
    time: '17:00',
    venue: 'Shree Shiv Chhatrapati Sports Complex',
    court: 'Court 1',
    officials: {
      referee1: 'R. Patil',
      referee2: 'S. Naik',
      timekeeper: 'A. Jadhav',
      scorer: 'P. Kulkarni',
    },
    status: 'completed',
  },
];

export const TEAM_STATUS_META: Record<TeamStatus, { label: string; className: string }> = {
  pending: { label: 'Pending approval', className: 'border-amber-200 bg-amber-50 text-amber-800' },
  approved: { label: 'Approved', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  changes_requested: {
    label: 'Changes requested',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
};

export const PLAYER_STATUS_META: Record<PlayerStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  pending: { label: 'Pending review', className: 'border-amber-200 bg-amber-50 text-amber-800' },
  injured: { label: 'Injured', className: 'border-orange-200 bg-orange-50 text-orange-700' },
  suspended: { label: 'Suspended', className: 'border-red-200 bg-red-50 text-red-700' },
};

export const USER_STATUS_META: Record<UserStatus, { label: string; className: string }> = {
  active: { label: 'Active', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  invited: { label: 'Invited', className: 'border-blue-200 bg-blue-50 text-blue-700' },
  suspended: { label: 'Suspended', className: 'border-red-200 bg-red-50 text-red-700' },
};
