// Toasts (bottom, with Undo) and banners (top) driven by engine effects.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { buzz } from '../lib/sound';
import { useMatch, type Notice } from '../store/match';
import { T } from './kit';
import { onColor, radius, space, useTheme } from './theme';

function Item({ n }: { n: Notice }) {
  const c = useTheme();
  const { dismiss, dispatch } = useMatch();

  useEffect(() => {
    if (n.kind === 'buzz') buzz('long');
    const ms = n.kind === 'banner' ? 10000 : n.undo ? 7000 : 4000;
    const t = setTimeout(() => dismiss(n.id), ms);
    return () => clearTimeout(t);
  }, [n.id, n.kind, n.undo, dismiss]);

  const tone = n.level === 'danger' ? c.danger : n.level === 'warning' ? c.warning : n.level === 'success' ? c.success : n.kind === 'banner' ? c.accent : c.surface2;
  const banner = n.kind === 'banner' || n.kind === 'buzz';
  const fg = banner ? onColor(tone) : c.text;
  return (
    <View accessibilityLiveRegion={banner ? 'assertive' : 'polite'} testID={`notice-${n.kind}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: banner ? tone : c.surface2, borderColor: c.border, borderWidth: banner ? 0 : 1, borderRadius: radius.md, borderLeftWidth: 4, borderLeftColor: banner ? fg : c.accent, paddingVertical: space.md, paddingHorizontal: space.lg, maxWidth: 640, alignSelf: 'center', width: '100%' }}>
      {banner ? <Ionicons name={n.kind === 'buzz' ? 'volume-high' : 'alert-circle'} size={22} color={fg} /> : null}
      <T style={{ flex: 1, fontSize: 15 }} weight="600" color={fg}>{n.text}</T>
      {n.undo ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Undo" testID="toast-undo" hitSlop={8}
          onPress={() => { dispatch({ type: 'UNDO', target: n.undo }); dismiss(n.id); }}
          style={{ paddingHorizontal: space.md, minHeight: 40, justifyContent: 'center' }}>
          <T kind="cond" weight="800" caps size="md" color={c.accent}>Undo</T>
        </Pressable>
      ) : null}
      <Pressable onPress={() => dismiss(n.id)} accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={10}>
        <Ionicons name="close" size={18} color={banner ? fg : c.textMuted} />
      </Pressable>
    </View>
  );
}

export function NoticeLayer() {
  const notices = useMatch(s => s.notices);
  const banners = notices.filter(n => n.kind !== 'toast');
  const toasts = notices.filter(n => n.kind === 'toast');
  return (
    <>
      <View pointerEvents="box-none" style={{ position: 'absolute', top: 8, left: 8, right: 8, gap: 6, zIndex: 50 }}>
        {banners.map(n => <Item key={n.id} n={n} />)}
      </View>
      <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 12, left: 8, right: 8, gap: 6, zIndex: 50 }}>
        {toasts.map(n => <Item key={n.id} n={n} />)}
      </View>
    </>
  );
}
