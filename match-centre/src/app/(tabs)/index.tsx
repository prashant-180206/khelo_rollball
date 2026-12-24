// Matches: paginated (infinite scroll), filter by status or tournament, pull to refresh, cached for offline.
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, View } from 'react-native';
import { usePaginated } from '../../hooks/usePaginated';
import { matchService } from '../../services/matchService';
import type { MatchStatus, MatchSummary } from '../../types/api';
import { Button, Chip, EmptyState, Notice, T } from '../../ui/kit';
import { MatchCard } from '../../ui/MatchCard';
import { Screen } from '../../ui/Screen';
import { SyncChip } from '../../ui/SyncChip';
import { space, useTheme } from '../../ui/theme';
import { useNetwork } from '../../lib/network';

const FILTERS: { key: MatchStatus | ''; label: string }[] = [
  { key: '', label: 'All' }, { key: 'live', label: 'Live' }, { key: 'ready', label: 'Ready' }, { key: 'scheduled', label: 'Scheduled' }, { key: 'final', label: 'Finished' },
];

export default function Matches() {
  const c = useTheme();
  const { tournamentId, tournamentName } = useLocalSearchParams<{ tournamentId?: string; tournamentName?: string }>();
  const [status, setStatus] = useState<MatchStatus | ''>('');
  const apiOk = useNetwork(s => s.apiOk);
  const list = usePaginated<MatchSummary>((page, force) => matchService.list({ page, status, tournamentId: tournamentId || undefined }, force), [status, tournamentId, apiOk]);

  return (
    <Screen title="Matches" subtitle={list.total ? `${list.total} matches` : undefined} right={<SyncChip />}>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.lg, gap: space.sm, paddingBottom: space.sm }}>
          {FILTERS.map(f => <Chip key={f.key} testID={`filter-${f.key || 'all'}`} label={f.label} small selected={status === f.key} onPress={() => setStatus(f.key)} />)}
          {tournamentId ? <Chip small selected icon="close" label={String(tournamentName || 'Tournament')} onPress={() => router.setParams({ tournamentId: undefined, tournamentName: undefined })} /> : null}
        </ScrollView>
      </View>
      {list.offline ? <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}><Notice tone="warning" icon="cloud-offline-outline" text="Offline. Showing the last saved list." /></View> : null}
      {list.loading ? <ActivityIndicator style={{ marginTop: space.xxl }} color={c.primary} /> : list.error && !list.items.length ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load matches" body={list.error} action={<Button label="Try again" variant="primary" onPress={list.refresh} />} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={m => m.id}
          renderItem={({ item }) => <MatchCard m={item} />}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={c.primary} />}
          ListEmptyComponent={<EmptyState title="No matches" body="Nothing matches this filter." />}
          ListFooterComponent={list.loadingMore ? <ActivityIndicator color={c.primary} style={{ margin: space.lg }} /> : list.hasMore ? (
            <Button label="Load more" onPress={list.loadMore} testID="load-more" />
          ) : list.items.length ? <T size="xs" muted style={{ textAlign: 'center', padding: space.md }}>{list.total} matches shown</T> : undefined}
        />
      )}
    </Screen>
  );
}
