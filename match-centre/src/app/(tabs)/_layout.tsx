import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { family, useTheme } from '../../ui/theme';

function icon(name: React.ComponentProps<typeof Ionicons>['name']) {
  const TabIcon = ({ color, size }: { color: string; size: number }) => <Ionicons name={name} size={size - 2} color={color} />;
  TabIcon.displayName = `TabIcon(${name})`;
  return TabIcon;
}

export default function TabsLayout() {
  const c = useTheme();
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: c.text, tabBarInactiveTintColor: c.textMuted,
      tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, borderTopWidth: 1, height: 62, paddingTop: 6, paddingBottom: 8 },
      tabBarLabelStyle: { fontFamily: family('cond', '700'), fontSize: 13, letterSpacing: 1.2, textTransform: 'uppercase' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Matches', tabBarIcon: icon('list') as never }} />
      <Tabs.Screen name="tournaments" options={{ title: 'Tournaments', tabBarIcon: icon('trophy-outline') as never }} />
      <Tabs.Screen name="search" options={{ title: 'Search', tabBarIcon: icon('search') as never }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-outline') as never }} />
    </Tabs>
  );
}
