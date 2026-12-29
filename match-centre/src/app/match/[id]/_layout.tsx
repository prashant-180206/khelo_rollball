// Match workspace: opens the match (offline-first), shows the score bar, sync
// state and the section navigation, and runs the automatic clock events.
import { Ionicons } from '@expo/vector-icons';
import { Slot, router, useLocalSearchParams, useSegments } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useClockWatcher } from '../../../hooks/useClockWatcher';
import { useMatch } from '../../../store/match';
import { T } from '../../../ui/kit';
import { NoticeLayer } from '../../../ui/NoticeLayer';
import { ScoreBar } from '../../../ui/ScoreBar';
import { SyncChip } from '../../../ui/SyncChip';
import { space, useTheme } from '../../../ui/theme';

const SECTIONS: { key: string; label: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'setup', label: 'Setup', icon: 'options-outline' },
  { key: 'timekeeper', label: 'Timekeeper', icon: 'stopwatch-outline' },
  { key: 'scorer', label: 'Scorer', icon: 'clipboard-outline' },
  { key: 'shots', label: 'Shot map', icon: 'locate-outline' },
  { key: 'scoresheet', label: 'Scoresheet', icon: 'document-text-outline' },
  { key: 'display', label: 'Display', icon: 'tv-outline' },
];

export default function MatchLayout() {
  const c = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const segments = useSegments();
  const { open, close, loaded, S } = useMatch();
  const current = segments[segments.length - 1];
  useClockWatcher();

  useEffect(() => {
    void open(id);
    return () => close();
  }, [id, open, close]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.sm }}>
        <Pressable testID="match-back" accessibilityRole="button" accessibilityLabel="Back to matches" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={8} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={26} color={c.text} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          {loaded && S.setup ? <ScoreBar /> : <T muted>{S.setup ? '' : 'Match not set up yet'}</T>}
        </View>
        <SyncChip />
      </View>
      <View style={{ borderBottomWidth: 1, borderBottomColor: c.border, marginTop: space.sm }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: space.md, gap: space.lg }}>
          {SECTIONS.map(s => {
            const on = current === s.key;
            return (
              <Pressable key={s.key} testID={`nav-${s.key}`} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => router.replace(`/match/${id}/${s.key}`)}
                style={{ minHeight: 46, justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: on ? c.accent : 'transparent', marginBottom: -1 }}>
                <T size="md" kind="cond" weight="700" caps color={on ? c.text : c.textMuted} style={{ fontSize: 16 }}>{s.label}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <View style={{ flex: 1 }}>{loaded ? <Slot /> : null}</View>
      <NoticeLayer />
    </SafeAreaView>
  );
}
