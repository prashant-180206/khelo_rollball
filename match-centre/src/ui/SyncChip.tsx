import React from 'react';
import { View } from 'react-native';
import { useNetwork } from '../lib/network';
import { useMatch } from '../store/match';
import { T } from './kit';
import { useTheme } from './theme';

/** Synced / Offline / Sending. The operator must always know whether the data is safe. */
export function SyncChip() {
  const c = useTheme();
  const { connected, apiOk } = useNetwork();
  const pending = useMatch(s => s.pending.length);
  const online = connected && apiOk;
  const label = !online ? (pending ? `Offline · ${pending} saved` : 'Offline') : pending ? `Sending ${pending}` : 'Synced';
  const full = !online ? (pending ? `Offline · ${pending} saved on device` : 'Offline') : pending ? `Syncing ${pending}…` : 'Synced';
  const color = !online ? c.warning : pending ? c.accent : c.success;
  return (
    <View testID="sync-chip" accessibilityLabel={`Connection: ${full}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, minHeight: 32 }}>
      <View style={{ width: 8, height: 8, borderRadius: 8, backgroundColor: color }} />
      <T size="xs" kind="cond" weight="700" caps color={online && !pending ? c.textMuted : color}>{label}</T>
    </View>
  );
}
