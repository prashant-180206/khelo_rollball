import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { startNetworkWatcher } from '../lib/network';
import { useAuth } from '../store/auth';
import { useAppFonts } from '../ui/fonts';
import { useTheme, useThemeMode } from '../ui/theme';

export default function RootLayout() {
  const c = useTheme();
  const fontsReady = useAppFonts();
  const { user, booting, boot } = useAuth();

  useEffect(() => {
    startNetworkWatcher();
    void useThemeMode.getState().hydrate();
    void boot();
  }, [boot]);

  if (booting || !fontsReady) {
    return <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={c.accent} size="large" /></View>;
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={c.isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Protected guard={!!user}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="match/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={!user}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </SafeAreaProvider>
  );
}
