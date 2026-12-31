import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthRequired } from '@/components/auth/auth-required';
import { StatusPill } from '@/components/auth/role-badge';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { PageHeading, SectionTitle, StatTile } from '@/components/ui/page-heading';
import { ScreenShell } from '@/components/ui/screen-shell';
import { useAuth } from '@/context/auth-context';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { usePagedItems } from '@/hooks/use-paged-items';
import {
  PLAYER_STATUS_META,
  hasPermission,
  type PlayerRecord,
  type PlayerStatus,
} from '@/lib/auth-data';

const STATUS_FILTERS: { key: PlayerStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'pending', label: 'Pending' },
  { key: 'injured', label: 'Injured' },
  { key: 'suspended', label: 'Suspended' },
];

export default function PlayersScreen() {
  const { user, currentTeam, currentPlayers, players, teams, teamName, removePlayer, updatePlayer } =
    useAuth();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query);
  const [status, setStatus] = useState<PlayerStatus | 'all'>('all');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isTeamMember = Boolean(
    user && ['team_admin', 'coach', 'player'].includes(user.role),
  );
  const canManage = Boolean(user && hasPermission(user.role, 'player.register'));
  const canView = Boolean(user && hasPermission(user.role, 'roster.view'));

  const sourcePlayers: PlayerRecord[] = isTeamMember && currentTeam
    ? currentPlayers
    : isTeamMember && !currentTeam
      ? []
      : players;

  const q = debouncedQuery.trim().toLowerCase();
  const filtered = sourcePlayers.filter((player) => {
    const matchesStatus = status === 'all' || player.status === status;
    const matchesQuery =
      !q ||
      player.name.toLowerCase().includes(q) ||
      player.jerseyNo.toLowerCase().includes(q) ||
      player.position.toLowerCase().includes(q) ||
      player.email.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });
  const playerPage = usePagedItems(filtered, { resetKey: `${q}:${status}` });

  const counts = {
    total: sourcePlayers.length,
    active: sourcePlayers.filter((player) => player.status === 'active').length,
    pending: sourcePlayers.filter((player) => player.status === 'pending').length,
    injured: sourcePlayers.filter((player) => player.status === 'injured').length,
    suspended: sourcePlayers.filter((player) => player.status === 'suspended').length,
  };

  if (!user) {
    return <AuthRequired title="Sign in to view the player roster" />;
  }

  if (!canView) {
    return (
      <ScreenShell tone="light" contentClassName="pb-16">
        <View className="gap-5">
          <PageHeading
            backHref="/dashboard"
            backLabel="Workspace"
            title="Player roster"
          />
          <Notice
            tone="warning"
            title="Roster access restricted"
            message="Your role does not include permission to view player rosters."
          />
        </View>
      </ScreenShell>
    );
  }

  const isOwnPlayer = (player: PlayerRecord) =>
    user.role === 'player' && player.email.toLowerCase() === user.email.toLowerCase();

  return (
    <ScreenShell tone="light" contentClassName="pb-16">
      <View className="gap-5">
        <PageHeading
          backHref="/dashboard"
          backLabel="Workspace"
          eyebrow={isTeamMember && currentTeam ? currentTeam.name : 'Competition register'}
          title="Player roster"
          subtitle={
            canManage
              ? 'Register players, update positions and status, and keep the squad list ready for match selection.'
              : 'Browse registered players, jersey numbers and availability status.'
          }
          actions={
            canManage && currentTeam ? (
              <Button
                label="+ Register player"
                variant="primary"
                onPress={() => router.push('/team/players/register')}
              />
            ) : null
          }
        />

        {notice ? <Notice tone="success" title="Roster updated" message={notice} /> : null}

        {isTeamMember && !currentTeam ? (
          <Notice
            tone="warning"
            title="No team linked"
            message="Your account is not linked to a team yet. Ask the match handling committee to assign you."
          />
        ) : null}

        <View className="flex-row flex-wrap gap-3">
          <StatTile label="Total players" value={String(counts.total)} tone="accent" />
          <StatTile label="Active" value={String(counts.active)} tone="success" />
          <StatTile label="Pending review" value={String(counts.pending)} tone="warning" />
          <StatTile label="Injured" value={String(counts.injured)} />
          <StatTile label="Suspended" value={String(counts.suspended)} />
        </View>

        <View className="flex-col gap-3 md:flex-row md:items-end">
          <Field
            className="flex-1"
            label="Search players"
            value={query}
            onChangeText={setQuery}
            placeholder="Name, jersey number, position or email"
          />
          <View className="flex-row flex-wrap gap-2 md:pb-0.5">
            {STATUS_FILTERS.map((filter) => (
              <Pressable
                key={filter.key}
                onPress={() => setStatus(filter.key)}
                className={`rounded-lg border px-3 py-2 ${
                  status === filter.key
                    ? 'border-accent bg-accent-soft'
                    : 'border-border bg-surface'
                }`}
              >
                <Text
                  className={`text-[13px] font-medium ${
                    status === filter.key ? 'text-accent-text' : 'text-foreground-secondary'
                  }`}
                >
                  {filter.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="gap-3">
          <SectionTitle
            title={isTeamMember && currentTeam ? 'Team squad' : 'All registered players'}
            subtitle={`${filtered.length} of ${sourcePlayers.length} players shown`}
          />

          {!filtered.length ? (
            <View className="items-center gap-3 rounded-xl border border-dashed border-border-strong bg-surface px-4 py-10">
              <Text className="text-base font-semibold text-foreground">No players found</Text>
              <Text className="max-w-md text-center text-[13px] leading-5 text-foreground-muted">
                {sourcePlayers.length
                  ? 'Try a different search term or status filter.'
                  : canManage
                    ? 'Start building the squad by registering the first player.'
                    : 'No players have been registered for this team yet.'}
              </Text>
              {canManage && currentTeam && !sourcePlayers.length ? (
                <Button
                  label="Register first player"
                  variant="primary"
                  onPress={() => router.push('/team/players/register')}
                />
              ) : null}
            </View>
          ) : (
            <View className="flex-row flex-wrap gap-3">
              {playerPage.pageItems.map((player) => {
                const statusMeta = PLAYER_STATUS_META[player.status];
                const confirming = confirmId === player.id;
                return (
                  <View
                    key={player.id}
                    className="min-w-[300px] flex-1 gap-3 rounded-xl border border-border bg-surface p-4"
                  >
                    <View className="flex-row items-start justify-between gap-3">
                      <View className="flex-row items-start gap-3">
                        <View className="h-11 w-11 items-center justify-center rounded-xl bg-surface-alt">
                          <Text className="text-base font-bold text-foreground">
                            #{player.jerseyNo}
                          </Text>
                        </View>
                        <View className="flex-1 gap-1">
                          <View className="flex-row flex-wrap items-center gap-2">
                            <Text className="text-[15px] font-semibold text-foreground">
                              {player.name}
                            </Text>
                            {player.isCaptain ? (
                              <View className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5">
                                <Text className="text-[10px] font-semibold text-amber-800">
                                  Captain
                                </Text>
                              </View>
                            ) : null}
                            {isOwnPlayer(player) ? (
                              <View className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5">
                                <Text className="text-[10px] font-semibold text-blue-700">You</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text className="text-xs text-foreground-muted">
                            {player.position} · DOB {player.dateOfBirth || '—'}
                          </Text>
                          {!isTeamMember ? (
                            <Text className="text-[11px] text-foreground-muted">
                              {teamName(player.teamId)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                      <StatusPill label={statusMeta.label} className={statusMeta.className} />
                    </View>

                    <View className="gap-1 border-t border-border pt-3">
                      <Text className="text-xs text-foreground-secondary">
                        Phone: {player.phone || '—'}
                      </Text>
                      <Text className="text-xs text-foreground-secondary">
                        Email: {player.email || '—'}
                      </Text>
                      {player.guardianName || player.guardianPhone ? (
                        <Text className="text-xs text-foreground-secondary">
                          Guardian: {player.guardianName || '—'} · {player.guardianPhone || '—'}
                        </Text>
                      ) : null}
                      {player.notes ? (
                        <Text className="mt-1 text-xs leading-5 text-foreground-muted">
                          Note: {player.notes}
                        </Text>
                      ) : null}
                    </View>

                    {canManage ? (
                      confirming ? (
                        <View className="flex-row flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5">
                          <Text className="flex-1 text-xs font-medium text-red-700">
                            Remove {player.name} from the roster?
                          </Text>
                          <Button
                            label="Cancel"
                            className="h-8 px-3"
                            onPress={() => setConfirmId(null)}
                          />
                          <Button
                            label="Remove"
                            variant="danger"
                            className="h-8 px-3"
                            onPress={() => {
                              removePlayer(player.id);
                              setConfirmId(null);
                              setNotice(`${player.name} was removed from the roster.`);
                            }}
                          />
                        </View>
                      ) : (
                        <View className="flex-row flex-wrap gap-2 border-t border-border pt-3">
                          <Button
                            label="Edit player"
                            onPress={() =>
                              router.push({
                                pathname: '/team/players/register',
                                params: { id: player.id },
                              })
                            }
                          />
                          {player.status !== 'active' ? (
                            <Button
                              label="Mark active"
                              variant="ghost"
                              onPress={() => {
                                updatePlayer(player.id, { status: 'active' });
                                setNotice(`${player.name} is now active.`);
                              }}
                            />
                          ) : null}
                          <Button
                            label="Remove"
                            variant="ghost"
                            onPress={() => setConfirmId(player.id)}
                          />
                        </View>
                      )
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
          <PaginationControls
            page={playerPage.page}
            pageSize={playerPage.pageSize}
            totalItems={playerPage.totalItems}
            totalPages={playerPage.totalPages}
            onPageChange={playerPage.setPage}
          />
        </View>

        {!isTeamMember ? (
          <Text className="text-xs leading-5 text-foreground-muted">
            Showing players from {teams.length} registered teams: {teams.map((team) => team.name).join(', ')}.
          </Text>
        ) : null}
      </View>
    </ScreenShell>
  );
}
