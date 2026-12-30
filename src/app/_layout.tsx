import '@/global.css';

import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';

import { AuthProvider } from '@/context/auth-context';
import { TournamentProvider } from '@/context/tournament-context';

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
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
    </QueryClientProvider>
  );
}
