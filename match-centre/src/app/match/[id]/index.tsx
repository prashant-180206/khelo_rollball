import { Redirect, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { useMatch } from '../../../store/match';

/** A match with no setup yet starts at Setup; otherwise open the Scorer. */
export default function MatchIndex() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const hasSetup = useMatch(s => !!s.S.setup);
  return <Redirect href={`/match/${id}/${hasSetup ? 'scorer' : 'setup'}`} />;
}
