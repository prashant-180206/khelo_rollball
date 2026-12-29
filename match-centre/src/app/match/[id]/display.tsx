// Public scoreboard for the venue screen: dark plate, big condensed numerals,
// amber clock. Always dark, whatever the app theme, so it reads from across the hall.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { View, useWindowDimensions, Platform, Pressable } from 'react-native';
import { PERIODS, elapsedAt, fmtDown, fmtMT, pdur, toInfo, type TeamId } from '../../../engine';
import { useNow } from '../../../hooks/useNow';
import { tcol, tname } from '../../../lib/matchHelpers';
import { useMatch } from '../../../store/match';
import { T } from '../../../ui/kit';
import { NeedSetup } from '../../../ui/NeedSetup';
import { dark, radius, space } from '../../../ui/theme';

const PLATE = '#0B0A09', EDGE = '#2D2A25', LED = '#F0A81E', CHALK = '#F4F0E6', DIM = '#8A8374';

/** Web only: puts just the scoreboard on the whole screen, for the venue TV. Esc leaves. */
function useFullScreen() {
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const [full, setFull] = useState(false);
  const supported = Platform.OS === 'web' && typeof document !== 'undefined' && document.fullscreenEnabled;
  useEffect(() => {
    if (!supported) return;
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [supported]);
  const toggle = () => {
    // on web a View ref is the DOM element itself
    const done = document.fullscreenElement ? document.exitFullscreen() : (ref.current as unknown as HTMLElement).requestFullscreen();
    done.catch(() => {});
  };
  return { ref, full, supported, toggle };
}

function DisplayBody() {
  const screen = useFullScreen();
  const { width, height } = useWindowDimensions();
  const { S, D } = useMatch();
  const t = useNow(100);
  const setup = S.setup!;
  const wide = width >= 800 && width > height * 1.1;
  // stacked layout on tall/narrow screens: size the numerals to the height that is left
  const scoreSize = wide ? Math.min(260, Math.max(120, Math.floor(height * 0.3))) : Math.max(64, Math.min(130, Math.floor(width / 3.2)));
  const clockSize = wide ? 120 : Math.max(56, Math.min(96, Math.floor(height / 8)));
  const d = pdur(S, S.period), el = elapsedAt(S, t);
  const clock = S.period === 'END' ? 'FT' : d != null ? fmtDown(d - el) : fmtMT(el);
  const team = (id: TeamId) => (
    <View style={{ flex: 1, backgroundColor: PLATE, borderWidth: 1, borderColor: EDGE, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: space.md, gap: 0, minHeight: 0 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 10, backgroundColor: tcol(setup, id) }} />
      <T kind="cond" weight="800" caps numberOfLines={1} color={CHALK} style={{ fontSize: wide ? 46 : 28, letterSpacing: 3, marginTop: 8 }}>{tname(setup, id)}</T>
      <T testID={`display-score-${id}`} kind="cond" weight="800" color={CHALK} style={{ fontSize: scoreSize, lineHeight: scoreSize + 4 }}>{D.score[id]}</T>
      <T kind="cond" weight="600" caps color={DIM} style={{ fontSize: 18, letterSpacing: 2 }}>Fouls {D.tf[id]} · Time-outs {toInfo(S, D, id).used}</T>
    </View>
  );
  const centre = (
    <View style={{ alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.md, backgroundColor: PLATE, borderWidth: 1, borderColor: EDGE, borderRadius: radius.md, paddingVertical: space.lg }}>
          <T kind="cond" weight="700" color={S.clock.running ? LED : DIM} style={{ fontSize: clockSize, lineHeight: clockSize + 4, letterSpacing: 3 }}>{clock}</T>
          <T kind="cond" weight="700" caps color={CHALK} style={{ fontSize: 24, letterSpacing: 3 }}>{PERIODS[S.period]}</T>
          {S.status === 'final' && D.winner ? <T kind="cond" weight="700" caps color={LED} style={{ fontSize: 20, letterSpacing: 2 }}>{D.winner === 'draw' ? 'Draw' : `${tname(setup, D.winner)} win${D.gg ? ' on Grand Goal' : ''}`}</T> : null}
        </View>
  );
  return (
    <View style={{ flex: 1, padding: space.md, gap: space.md, backgroundColor: dark.bg }} testID="display-screen" ref={screen.ref}>
      <T kind="cond" weight="600" caps muted style={{ letterSpacing: 2, paddingRight: screen.supported ? 36 : 0 }}>{setup.tournament} · {setup.stage} · Match {setup.matchNo} · {setup.venue}</T>
      {screen.supported ? (
        <Pressable testID="fullscreen" accessibilityRole="button" accessibilityLabel={screen.full ? 'Leave full screen' : 'Full screen'} onPress={screen.toggle} hitSlop={10}
          style={{ position: 'absolute', right: space.md, top: space.sm }}>
          <Ionicons name={screen.full ? 'contract-outline' : 'expand-outline'} size={22} color={DIM} />
        </Pressable>
      ) : null}
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: space.md, alignItems: 'stretch' }}>
          {team('A')}{centre}{team('B')}
        </View>
      ) : (
        <View style={{ flex: 1, gap: space.md }}>
          {centre}
          <View style={{ flex: 1, flexDirection: 'row', gap: space.md }}>{team('A')}{team('B')}</View>
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {(['H1', 'H2', 'ET1', 'GG'] as const).map(p => {
          const a = p === 'ET1' ? (D.per.A.ET1 ?? 0) + (D.per.A.ET2 ?? 0) : D.per.A[p] ?? 0;
          const b = p === 'ET1' ? (D.per.B.ET1 ?? 0) + (D.per.B.ET2 ?? 0) : D.per.B[p] ?? 0;
          return (
            <View key={p} style={{ flex: 1, backgroundColor: PLATE, borderWidth: 1, borderColor: EDGE, borderRadius: radius.md, padding: space.md }}>
              <T kind="cond" weight="600" caps color={DIM} style={{ letterSpacing: 1.5 }}>{p === 'ET1' ? 'Extra time' : p === 'GG' ? 'Grand Goal' : PERIODS[p]}</T>
              <T kind="cond" weight="800" color={CHALK} style={{ fontSize: 30 }}>{p === 'GG' ? (D.gg ? tname(setup, D.gg.team) : '–') : `${a} – ${b}`}</T>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export default function Display() {
  return <NeedSetup><DisplayBody /></NeedSetup>;
}
