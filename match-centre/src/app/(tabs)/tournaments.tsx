import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { usePaginated } from '../../hooks/usePaginated';
import { fmtDate } from '../../lib/matchHelpers';
import { tournamentService } from '../../services/tournamentService';
import type { Tournament } from '../../types/api';
import { Badge, Button, Card, EmptyState, Notice, T } from '../../ui/kit';
import { Screen } from '../../ui/Screen';
import { SyncChip } from '../../ui/SyncChip';
import { space, useTheme } from '../../ui/theme';
import { useNetwork } from '../../lib/network';

export default function Tournaments() {
  const c = useTheme();
  const apiOk = useNetwork(s => s.apiOk);
  const list = usePaginated<Tournament>((page, force) => tournamentService.list({ page, limit: 8 }, force), [apiOk]);

  return (
    <Screen title="Tournaments" subtitle={list.total ? `${list.total} tournaments` : undefined} right={<SyncChip />}>
      {list.offline ? <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}><Notice tone="warning" icon="cloud-offline-outline" text="Offline. Showing the last saved list." /></View> : null}
      {list.loading ? <ActivityIndicator style={{ marginTop: space.xxl }} color={c.primary} /> : list.error && !list.items.length ? (
        <EmptyState icon="cloud-offline-outline" title="Could not load tournaments" body={list.error} action={<Button label="Try again" variant="primary" onPress={list.refresh} />} />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={t => t.id}
          contentContainerStyle={{ padding: space.lg, gap: space.md }}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={c.primary} />}
          renderItem={({ item: t }) => (
            <Card testID={`tournament-${t.id}`} onPress={() => router.navigate({ pathname: '/', params: { tournamentId: t.id, tournamentName: t.name } })}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
                <T kind="cond" weight="700" style={{ flex: 1, fontSize: 22, letterSpacing: 0.3 }}>{t.name}</T>
                <Badge label={`${t.matches} matches`} tone="info" />
              </View>
              <T muted style={{ marginTop: 4 }}>{t.city} · {fmtDate(t.start)} to {fmtDate(t.end)}</T>
              <T size="xs" muted>{t.category} · {t.ageGroup}</T>
            </Card>
          )}
          ListFooterComponent={list.loadingMore ? <ActivityIndicator color={c.primary} style={{ margin: space.lg }} /> : list.hasMore ? <Button label="Load more" onPress={list.loadMore} /> : undefined}
        />
      )}
    </Screen>
  );
}
