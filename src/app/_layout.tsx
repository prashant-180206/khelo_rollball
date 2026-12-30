import '@/global.css';

import { Stack } from 'expo-router';

import { AuthProvider } from '@/context/auth-context';
import { TournamentProvider } from '@/context/tournament-context';

export default function RootLayout() {
  return (
    <AuthProvider>
      <TournamentProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: '#f5f6f8' },
          }}
        />
      </TournamentProvider>
    </AuthProvider>
  );
}
