import { router, useLocalSearchParams } from 'expo-router';
import React, { type ReactNode } from 'react';
import { useMatch } from '../store/match';
import { Button, EmptyState } from './kit';

/** Gate for match screens that need teams and rules before they can show anything. */
export function NeedSetup({ children }: { children: ReactNode }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const hasSetup = useMatch(s => !!s.S.setup);
  if (hasSetup) return <>{children}</>;
  return (
    <EmptyState icon="clipboard-outline" title="No match set up yet" body="Create the match in Setup: teams, line-ups, officials and rules. The consoles connect automatically."
      action={<Button label="Go to Setup" variant="primary" onPress={() => router.replace(`/match/${id}/setup`)} testID="go-setup" />} />
  );
}
