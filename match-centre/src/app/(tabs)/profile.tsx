import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { API_URL } from '../../config';
import { clearCache } from '../../lib/cache';
import { useNetwork } from '../../lib/network';
import { useAuth } from '../../store/auth';
import { Badge, Button, Card, SectionLabel, Segmented, T } from '../../ui/kit';
import { Screen } from '../../ui/Screen';
import { space, useThemeMode } from '../../ui/theme';

export default function Profile() {
  const { user, logout } = useAuth();
  const { connected, apiOk } = useNetwork();
  const { mode, set } = useThemeMode();
  const [cleared, setCleared] = useState(false);

  return (
    <Screen title="Profile">
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: 0, gap: space.md }}>
        <Card>
          <T size="lg" kind="cond" weight="700" caps style={{ fontSize: 26 }}>{user?.name}</T>
          <T muted>{user?.email}</T>
          <View style={{ marginTop: space.sm }}><Badge label={String(user?.role)} tone="info" /></View>
        </Card>

        <SectionLabel>Appearance</SectionLabel>
        <Segmented value={mode} onChange={set} options={[{ value: 'auto', label: 'Auto' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        <T size="xs" muted>Light is easier to read in a bright hall; dark suits evening matches. Auto follows the device.</T>

        <SectionLabel>Connection</SectionLabel>
        <Card>
          <T muted>Server: {API_URL}</T>
          <T muted>{connected && apiOk ? 'Online' : connected ? 'Device is on a network but the match server is not answering' : 'No network'}</T>
        </Card>

        <SectionLabel>Saved data</SectionLabel>
        <Card style={{ gap: space.sm }}>
          <T muted>Match lists and teams are kept on this device so the app keeps working without a connection. Matches you opened keep their full log, including entries not yet sent.</T>
          <Button label={cleared ? 'Cleared' : 'Clear saved lists'} disabled={cleared} onPress={async () => { await clearCache(); setCleared(true); }} />
        </Card>
        <View style={{ height: space.md }} />
        <Button label="Sign out" variant="danger" size="lg" onPress={() => void logout()} testID="logout" />
      </ScrollView>
    </Screen>
  );
}
