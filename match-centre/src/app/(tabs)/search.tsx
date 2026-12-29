// Global search across matches, tournaments, teams and players. Debounced.
// Falls back to what this device has saved when the server cannot be reached.
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useDebounce } from '../../hooks/useDebounce';
import { MIN_QUERY, searchService, type SearchOutcome } from '../../services/searchService';
import { Card, EmptyState, Field, Notice, SectionLabel, T, TeamDot } from '../../ui/kit';
import { MatchCard } from '../../ui/MatchCard';
import { Screen } from '../../ui/Screen';
import { space, useTheme } from '../../ui/theme';

export default function Search() {
  const c = useTheme();
  const [text, setText] = useState('');
  const q = useDebounce(text, 350);
  const [out, setOut] = useState<SearchOutcome | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    if (q.trim().length < MIN_QUERY) { setOut(null); setError(null); return; }
    setLoading(true);
    searchService.search(q).then(r => { if (live) { setOut(r); setError(null); } })
      .catch(e => { if (live) setError(e instanceof Error ? e.message : 'Search failed'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [q]);

  const r = out?.results;
  const none = r && !r.matches.length && !r.tournaments.length && !r.teams.length && !r.players.length;

  return (
    <Screen title="Search" subtitle="Matches, tournaments, teams and players">
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.sm }} keyboardShouldPersistTaps="handled">
        <Field value={text} onChangeText={setText} placeholder="Try “Karnataka”, “Pune” or a player name" autoCapitalize="none" autoCorrect={false} testID="search-input" returnKeyType="search" />
        {loading ? <ActivityIndicator color={c.primary} style={{ marginTop: space.md }} /> : null}
        {error ? <Notice tone="danger" icon="alert-circle" text={error} /> : null}
        {out?.offline ? <Notice tone="warning" icon="cloud-offline-outline" text="Offline. Searching saved data on this device." /> : null}
        {!out && !loading && !error ? <EmptyState icon="search-outline" title="Search everything" body={`Type at least ${MIN_QUERY} letters.`} /> : null}
        {none ? <EmptyState title="No results" body={`Nothing found for “${q}”.`} /> : null}
        {r?.matches.length ? <><SectionLabel>Matches</SectionLabel><View style={{ gap: space.md }}>{r.matches.map(m => <MatchCard key={m.id} m={m} />)}</View></> : null}
        {r?.tournaments.length ? (
          <>
            <SectionLabel>Tournaments</SectionLabel>
            {r.tournaments.map(t => (
              <Card key={t.id} testID={`result-tournament-${t.id}`} onPress={() => router.navigate({ pathname: '/', params: { tournamentId: t.id, tournamentName: t.name } })}>
                <T kind="cond" weight="700" style={{ fontSize: 20 }}>{t.name}</T><T size="xs" muted>{t.city} · {t.category} · {t.ageGroup}</T>
              </Card>
            ))}
          </>
        ) : null}
        {r?.teams.length ? (
          <>
            <SectionLabel>Teams</SectionLabel>
            {r.teams.map(t => <Card key={t.id}><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}><TeamDot color={t.color} /><T weight="700">{t.name}</T><T muted>{t.code}</T></View></Card>)}
          </>
        ) : null}
        {r?.players.length ? (
          <>
            <SectionLabel>Players</SectionLabel>
            {r.players.map(p => <Card key={p.teamId + p.jersey}><T weight="700">#{p.jersey} {p.name}</T><T size="xs" muted>{p.teamName}</T></Card>)}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
