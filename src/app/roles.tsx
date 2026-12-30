import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import {
  InitialsAvatar,
  RoleBadge,
  RoleMark,
  StatusPill,
} from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeading, SectionTitle } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import {
  PERMISSION_LABELS,
  ROLE_LIST,
  ROLE_META,
  ROLE_ORDER,
  USER_STATUS_META,
  hasPermission,
  type AppUser,
  type PermissionKey,
  type UserRole,
} from '@/lib/auth-data';

const MATRIX_PERMISSIONS: PermissionKey[] = [
  'team.view',
  'team.manage',
  'roster.view',
  'player.register',
  'match.view',
  'tournament.manage',
  'match.schedule',
  'official.assign',
  'result.verify',
  'team.approve',
  'roles.manage',
  'committee.desk',
];

const TEAM_ROLES: UserRole[] = ['team_admin', 'coach', 'player'];

type RoleFilter = UserRole | 'all';

export default function RolesScreen() {
  const {
    user,
    users,
    teams,
    teamName,
    updateUserRole,
    updateUserStatus,
    inviteUser,
  } = useAuth();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [draftRole, setDraftRole] = useState<UserRole>('player');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('coach');
  const [inviteTeamId, setInviteTeamId] = useState(teams[0]?.id ?? '');
  const [inviteError, setInviteError] = useState<string | null>(null);

  if (!user) {
    return <AuthRequired title="Sign in to view role management" />;
  }

  const canManage = hasPermission(user.role, 'roles.manage');
  const q = search.trim().toLowerCase();

  const filteredUsers = users.filter((item) => {
    const matchesRole = roleFilter === 'all' || item.role === roleFilter;
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.email.toLowerCase().includes(q) ||
      ROLE_META[item.role].label.toLowerCase().includes(q) ||
      teamName(item.teamId).toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  const openRoleModal = (target: AppUser) => {
    setEditingUser(target);
    setDraftRole(target.role);
    setNotice(null);
  };

  const saveRole = () => {
    if (!editingUser) return;
    updateUserRole(editingUser.id, draftRole);
    setNotice(`${editingUser.name} is now assigned the ${ROLE_META[draftRole].label} role.`);
    setEditingUser(null);
  };

  const openInvite = () => {
    setInviteName('');
    setInviteEmail('');
    setInvitePhone('');
    setInviteRole('coach');
    setInviteTeamId(teams[0]?.id ?? '');
    setInviteError(null);
    setInviteOpen(true);
  };

  const submitInvite = () => {
    if (!inviteName.trim()) {
      setInviteError('Enter the member’s full name.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(inviteEmail.trim())) {
      setInviteError('Enter a valid email address.');
      return;
    }
    const needsTeam = TEAM_ROLES.includes(inviteRole);
    if (needsTeam && !inviteTeamId) {
      setInviteError('Select a team for this role.');
      return;
    }
    const result = inviteUser({
      name: inviteName,
      email: inviteEmail,
      phone: invitePhone,
      role: inviteRole,
      teamId: needsTeam ? inviteTeamId : null,
    });
    if (!result.ok) {
      setInviteError(result.error);
      return;
    }
    setInviteOpen(false);
    setNotice(
      `Invitation sent to ${inviteEmail.trim().toLowerCase()} as ${ROLE_META[inviteRole].label}. Temporary password: rollball`,
    );
  };

  const roleCounts = Object.fromEntries(
    ROLE_ORDER.map((role) => [role, users.filter((item) => item.role === role).length]),
  ) as Record<UserRole, number>;

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/dashboard"
          backLabel="Workspace"
          eyebrow="Access control"
          title="Roles & user management"
          subtitle="Every account has one of five competition roles. Roles decide which screens and actions are available."
          actions={
            canManage ? (
              <Button label="+ Invite member" variant="primary" onPress={openInvite} />
            ) : null
          }
        />

        {notice ? <Notice tone="success" title="Role directory updated" message={notice} /> : null}

        {!canManage ? (
          <Notice
            tone="info"
            title="Read-only view"
            message={`You are signed in as ${ROLE_META[user.role].label}. Only the match handling committee can change roles or invite members.`}
          />
        ) : (
          <Notice
            tone="info"
            title="Committee access"
            message="You can change roles, invite new members and suspend accounts. Role changes take effect immediately."
          />
        )}

        <View className="flex-row flex-wrap gap-3">
          {ROLE_LIST.map((role) => (
            <Card key={role.id} className="min-w-[240px] flex-1 gap-3 overflow-hidden p-0">
              <View className={`h-1 w-full ${role.barClass}`} />
              <View className="gap-2.5 p-4">
                <View className="flex-row items-center gap-3">
                  <RoleMark role={role.id} />
                  <View className="flex-1">
                    <Text className="text-[15px] font-semibold text-foreground">{role.label}</Text>
                    <Text className="text-[11px] text-foreground-muted">
                      {roleCounts[role.id]} {roleCounts[role.id] === 1 ? 'member' : 'members'} ·{' '}
                      {role.permissions.length} permissions
                    </Text>
                  </View>
                </View>
                <Text className="text-xs leading-5 text-foreground-secondary">{role.description}</Text>
              </View>
            </Card>
          ))}
        </View>

        <Card className="gap-3">
          <SectionTitle
            title="Permission matrix"
            subtitle="What each role can do across the platform"
          />
          <Text className="text-xs leading-5 text-foreground-muted">
            Match admins and the match handling committee share the tournament manager permissions:
            configure competitions, generate random fixtures, add venues and schedule dates later.
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[620px]">
              <View className="flex-row items-center border-b border-border pb-2">
                <Text className="flex-1 text-[11px] font-semibold uppercase tracking-[1px] text-foreground-muted">
                  Permission
                </Text>
                {ROLE_ORDER.map((role) => (
                  <View key={role} className="w-[92px] items-center">
                    <Text className="text-[11px] font-bold text-foreground-secondary">
                      {ROLE_META[role].initials}
                    </Text>
                    <Text className="text-[10px] text-foreground-muted">
                      {ROLE_META[role].shortLabel}
                    </Text>
                  </View>
                ))}
              </View>
              {MATRIX_PERMISSIONS.map((permission, index) => (
                <View
                  key={permission}
                  className={`flex-row items-center py-2.5 ${
                    index % 2 === 0 ? 'bg-surface-alt/50' : ''
                  }`}
                >
                  <Text className="flex-1 pr-3 text-[12px] text-foreground-secondary">
                    {PERMISSION_LABELS[permission]}
                  </Text>
                  {ROLE_ORDER.map((role) => {
                    const allowed = hasPermission(role, permission);
                    return (
                      <View key={role} className="w-[92px] items-center">
                        <Text
                          className={`text-[13px] font-bold ${
                            allowed ? 'text-emerald-600' : 'text-foreground-muted/40'
                          }`}
                        >
                          {allowed ? '✓' : '—'}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        </Card>

        <View className="gap-3">
          <SectionTitle
            title="User directory"
            subtitle={`${filteredUsers.length} of ${users.length} accounts`}
          />
          <View className="flex-col gap-3">
            <Field
              label="Search users"
              value={search}
              onChangeText={setSearch}
              placeholder="Name, email, role or team"
            />
            <View className="flex-row flex-wrap gap-2">
              <Pressable
                onPress={() => setRoleFilter('all')}
                className={`rounded-lg border px-3 py-2 ${
                  roleFilter === 'all'
                    ? 'border-accent bg-accent-soft'
                    : 'border-border bg-surface'
                }`}
              >
                <Text
                  className={`text-[13px] font-medium ${
                    roleFilter === 'all' ? 'text-accent-text' : 'text-foreground-secondary'
                  }`}
                >
                  All roles
                </Text>
              </Pressable>
              {ROLE_ORDER.map((role) => (
                <Pressable
                  key={role}
                  onPress={() => setRoleFilter(role)}
                  className={`rounded-lg border px-3 py-2 ${
                    roleFilter === role
                      ? 'border-accent bg-accent-soft'
                      : 'border-border bg-surface'
                  }`}
                >
                  <Text
                    className={`text-[13px] font-medium ${
                      roleFilter === role ? 'text-accent-text' : 'text-foreground-secondary'
                    }`}
                  >
                    {ROLE_META[role].shortLabel} ({roleCounts[role]})
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View className="flex-row flex-wrap gap-3">
            {filteredUsers.map((item) => {
              const statusMeta = USER_STATUS_META[item.status];
              const isSelf = item.id === user.id;
              return (
                <Card key={item.id} className="min-w-[320px] flex-1 gap-3">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-row items-start gap-3">
                      <InitialsAvatar name={item.name} />
                      <View className="flex-1 gap-1">
                        <View className="flex-row flex-wrap items-center gap-2">
                          <Text className="text-[15px] font-semibold text-foreground">
                            {item.name}
                          </Text>
                          {isSelf ? (
                            <View className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5">
                              <Text className="text-[10px] font-semibold text-blue-700">You</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text className="text-xs text-foreground-muted">{item.email}</Text>
                        <Text className="text-xs text-foreground-muted">
                          {item.phone || 'No phone'} · {teamName(item.teamId)}
                        </Text>
                      </View>
                    </View>
                    <StatusPill label={statusMeta.label} className={statusMeta.className} />
                  </View>

                  <View className="flex-row flex-wrap items-center gap-2">
                    <RoleBadge role={item.role} small />
                    <Text className="text-[11px] text-foreground-muted">
                      Joined {item.joinedOn}
                    </Text>
                  </View>

                  {canManage ? (
                    <View className="flex-row flex-wrap gap-2 border-t border-border pt-3">
                      <Button
                        label="Change role"
                        className="h-9"
                        disabled={isSelf}
                        onPress={() => openRoleModal(item)}
                      />
                      {!isSelf ? (
                        <Button
                          label={item.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                          variant="ghost"
                          className="h-9"
                          onPress={() => {
                            const nextStatus = item.status === 'suspended' ? 'active' : 'suspended';
                            updateUserStatus(item.id, nextStatus);
                            setNotice(
                              `${item.name} has been ${
                                nextStatus === 'suspended' ? 'suspended' : 'reactivated'
                              }.`,
                            );
                          }}
                        />
                      ) : (
                        <Text className="self-center text-[11px] text-foreground-muted">
                          You cannot change your own role or status.
                        </Text>
                      )}
                    </View>
                  ) : null}
                </Card>
              );
            })}
          </View>
          {!filteredUsers.length ? (
            <View className="items-center rounded-xl border border-dashed border-border-strong bg-surface px-4 py-8">
              <Text className="text-[13px] text-foreground-muted">
                No users match this search or role filter.
              </Text>
            </View>
          ) : null}
        </View>

        <Card className="gap-3">
          <SectionTitle title="Role responsibilities" subtitle="Quick reference" />
          <View className="flex-row flex-wrap gap-3">
            {ROLE_LIST.map((role) => (
              <View
                key={role.id}
                className="min-w-[220px] flex-1 gap-2 rounded-xl border border-border bg-surface-alt/50 p-3"
              >
                <RoleBadge role={role.id} small />
                {role.responsibilities.map((item) => (
                  <View key={item} className="flex-row items-start gap-2">
                    <Text className={`text-[11px] font-bold ${role.textClass}`}>✓</Text>
                    <Text className="flex-1 text-xs leading-5 text-foreground-secondary">
                      {item}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </Card>
      </View>

      <Modal
        visible={Boolean(editingUser)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingUser(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <View className="w-full max-w-[460px] gap-4 rounded-2xl border border-border bg-surface p-5">
            <View className="gap-1">
              <Text className="text-lg font-semibold text-foreground">Change user role</Text>
              <Text className="text-[13px] text-foreground-secondary">
                {editingUser?.name} · {editingUser?.email}
              </Text>
            </View>
            <View className="gap-2">
              {ROLE_ORDER.map((role) => {
                const meta = ROLE_META[role];
                const selected = draftRole === role;
                return (
                  <Pressable
                    key={role}
                    onPress={() => setDraftRole(role)}
                    className={`flex-row items-start gap-3 rounded-xl border p-3 ${
                      selected ? 'border-accent bg-accent-soft' : 'border-border bg-surface'
                    }`}
                  >
                    <RoleMark role={role} size="sm" />
                    <View className="flex-1">
                      <Text className="text-[13px] font-semibold text-foreground">
                        {meta.label}
                      </Text>
                      <Text className="text-[11px] leading-5 text-foreground-muted">
                        {meta.tagline}
                      </Text>
                    </View>
                    <View
                      className={`mt-1 h-4 w-4 rounded-full border-2 ${
                        selected ? 'border-accent bg-accent' : 'border-border-strong'
                      }`}
                    />
                  </Pressable>
                );
              })}
            </View>
            <View className="flex-row justify-end gap-2 border-t border-border pt-3">
              <Button label="Cancel" onPress={() => setEditingUser(null)} />
              <Button
                label="Save role"
                variant="primary"
                disabled={editingUser?.role === draftRole}
                onPress={saveRole}
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={inviteOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setInviteOpen(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 p-4">
          <ScrollView
            className="w-full max-w-[520px]"
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
            keyboardShouldPersistTaps="handled"
          >
            <View className="gap-4 rounded-2xl border border-border bg-surface p-5">
              <View className="gap-1">
                <Text className="text-lg font-semibold text-foreground">Invite a member</Text>
                <Text className="text-[13px] text-foreground-secondary">
                  Add a coach, player, team admin, match admin or committee member.
                </Text>
              </View>
              {inviteError ? <Notice tone="danger" message={inviteError} /> : null}
              <Field
                label="Full name"
                value={inviteName}
                onChangeText={setInviteName}
                placeholder="Member name"
                autoCapitalize="words"
                required
              />
              <View className="flex-col gap-4 md:flex-row">
                <Field
                  className="flex-1"
                  label="Email"
                  value={inviteEmail}
                  onChangeText={setInviteEmail}
                  placeholder="name@rollball.test"
                  keyboardType="email-address"
                  required
                />
                <Field
                  className="flex-1"
                  label="Phone"
                  value={invitePhone}
                  onChangeText={setInvitePhone}
                  placeholder="+91 98220 00000"
                  keyboardType="phone-pad"
                />
              </View>
              <View className="gap-2">
                <Text className="text-[13px] font-medium text-foreground">Role</Text>
                <View className="flex-row flex-wrap gap-2">
                  {ROLE_ORDER.map((role) => (
                    <Pressable
                      key={role}
                      onPress={() => setInviteRole(role)}
                      className={`rounded-lg border px-3 py-2 ${
                        inviteRole === role
                          ? 'border-accent bg-accent-soft'
                          : 'border-border bg-surface'
                      }`}
                    >
                      <Text
                        className={`text-[12px] font-medium ${
                          inviteRole === role ? 'text-accent-text' : 'text-foreground-secondary'
                        }`}
                      >
                        {ROLE_META[role].shortLabel}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              {TEAM_ROLES.includes(inviteRole) ? (
                <View className="gap-2">
                  <Text className="text-[13px] font-medium text-foreground">Team</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {teams.map((team) => (
                      <Pressable
                        key={team.id}
                        onPress={() => setInviteTeamId(team.id)}
                        className={`rounded-lg border px-3 py-2 ${
                          inviteTeamId === team.id
                            ? 'border-accent bg-accent-soft'
                            : 'border-border bg-surface'
                        }`}
                      >
                        <Text
                          className={`text-[12px] font-medium ${
                            inviteTeamId === team.id
                              ? 'text-accent-text'
                              : 'text-foreground-secondary'
                          }`}
                        >
                          {team.name}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
              <View className="flex-row justify-end gap-2 border-t border-border pt-3">
                <Button label="Cancel" onPress={() => setInviteOpen(false)} />
                <Button label="Send invite" variant="primary" onPress={submitInvite} />
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </ScreenShell>
  );
}
