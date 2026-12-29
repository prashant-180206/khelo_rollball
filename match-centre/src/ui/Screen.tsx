import React, { type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { T } from './kit';
import { space, useTheme } from './theme';

/** Page frame for the main tabs: safe area, masthead title with a rule, optional right-hand slot. Centred on tablets. */
export function Screen({ title, subtitle, right, children }: { title: string; subtitle?: string; right?: ReactNode; children: ReactNode }) {
  const c = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      <View style={{ flex: 1, width: '100%', maxWidth: 900, alignSelf: 'center' }}>
        <View style={{ marginHorizontal: space.lg, marginTop: space.md, marginBottom: space.md, paddingBottom: space.sm, borderBottomWidth: 2, borderBottomColor: c.text, flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 36, lineHeight: 38 }} kind="cond" weight="800" caps>{title}</T>
            {subtitle ? <T muted kind="cond" weight="600" caps style={{ letterSpacing: 1.4 }}>{subtitle}</T> : null}
          </View>
          {right}
        </View>
        {children}
      </View>
    </SafeAreaView>
  );
}
