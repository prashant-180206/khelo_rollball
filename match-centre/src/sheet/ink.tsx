// Handwritten signatures: capture a finger / stylus / mouse stroke as vector
// path data, and draw it back. Vector (not a bitmap) so it is tiny in the
// match log, sharp at any zoom and prints cleanly.
import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, View, useWindowDimensions } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import type { SignatureInk } from '../engine';
import { Button, Field, Sheet, T } from '../ui/kit';
import { paper, radius, space, useTheme } from '../ui/theme';
import { cropInk, strokesToPath, type Pt } from './path';

const INK = '#17171A';

/** Draw a stored signature into a box of the given size. */
export function InkView({ sig, width, height, color = INK }: { sig: SignatureInk; width: number; height: number; color?: string }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${sig.w} ${sig.h}`} preserveAspectRatio="xMidYMid meet" pointerEvents="none">
      <Path d={sig.d} fill="none" stroke={color} strokeWidth={Math.max(2.2, sig.h / 50)} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function SignatureSheet({ role, roleLabel, name, onCancel, onSave }: {
  role: string | null; roleLabel: string; name: string; onCancel: () => void; onSave: (name: string, sig: SignatureInk) => void;
}) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const PW = Math.min(560, width - 2 * space.lg - 8), PH = Math.round(PW * 0.38);
  const [strokes, setStrokes] = useState<Pt[][]>([]);
  const [who, setWho] = useState(name);
  const live = useRef<Pt[][]>([]);
  const [prev, setPrev] = useState<string | null>(null);
  if (role !== prev) { setPrev(role); live.current = []; setStrokes([]); setWho(name); }

  const pt = (e: { nativeEvent: { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number } }): Pt | null => {
    const n = e.nativeEvent;
    const x = n.locationX ?? n.offsetX, y = n.locationY ?? n.offsetY;
    return typeof x === 'number' && typeof y === 'number' && isFinite(x) && isFinite(y) ? [Math.max(0, Math.min(PW, x)), Math.max(0, Math.min(PH, y))] : null;
  };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: e => { const p = pt(e); if (p) { live.current = [...live.current, [p]]; setStrokes(live.current.slice()); } },
    onPanResponderMove: e => {
      const p = pt(e); const cur = live.current[live.current.length - 1];
      if (!p || !cur) return;
      const l = cur[cur.length - 1];
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 1.5) return;
      cur.push(p); setStrokes(live.current.map(s => s.slice()));
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [PW, PH]);

  const d = strokesToPath(strokes);
  const clear = () => { live.current = []; setStrokes([]); };
  return (
    <Sheet visible={!!role} title="Sign scoresheet" subtitle={roleLabel} onClose={onCancel}
      footer={<><Button label="Clear" onPress={clear} style={{ flex: 1 }} /><Button label="Confirm signature" variant="primary" disabled={!d || !(who.trim() || name)} style={{ flex: 2 }} testID="sig-save" onPress={() => onSave(who.trim() || name, cropInk(strokes))} /></>}>
      <View style={{ gap: space.md }}>
        <Field label="Name" value={who} onChangeText={setWho} testID="sig-name" />
        <View>
          <T size="xs" muted style={{ marginBottom: 6 }}>Sign inside the box with a finger, stylus or mouse.</T>
          <View style={{ width: PW, height: PH, backgroundColor: paper.sheet, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, alignSelf: 'center', overflow: 'hidden' }} testID="sig-pad" {...pan.panHandlers}>
            <Svg width={PW} height={PH} pointerEvents="none">
              <Line x1={16} y1={PH - 34} x2={PW - 16} y2={PH - 34} stroke={paper.hair} strokeWidth={1} />
              <Path d={d} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
        </View>
        <T size="xs" muted>By signing you confirm that the entries on this scoresheet are correct.</T>
      </View>
    </Sheet>
  );
}
