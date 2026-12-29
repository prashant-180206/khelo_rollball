// Top-down Roll Ball court (40 m x 20 m with the D arc at each end), drawn in
// SVG with the viewBox in metres. Used three ways:
//   - Shot map     : one marker per shot, shape + colour by outcome
//   - Heatmap      : smoothed density of shot locations
//   - Location pick: attacking half only, tap to place a shot
import React, { memo, useCallback } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';
import { COURT_H, COURT_W, GOAL_WIDTH, dArcPath, type HeatGrid, type Pt } from '../court/geometry';
import type { ShotOutcome } from '../engine';
import { OUTCOME_COLOR, useTheme } from './theme';

export interface Marker extends Pt { id: string; outcome: ShotOutcome; team?: 'A' | 'B'; selected?: boolean }

interface Props {
  width: number;
  /** 'full' = whole court, 'attack' = the half the shooting team attacks (x 20..40). */
  view?: 'full' | 'attack';
  heat?: HeatGrid | null;
  markers?: Marker[];
  /** Marker being placed while choosing a location. */
  pending?: Pt | null;
  onTap?: (p: Pt) => void;
  testID?: string;
  label?: string;
}

const PAD = 1.2;

function MarkerShape({ m, r }: { m: Marker; r: number }) {
  const col = OUTCOME_COLOR[m.outcome];
  const ring = m.selected ? '#fff' : 'rgba(0,0,0,0.55)';
  const sw = m.selected ? r * 0.42 : r * 0.22;
  const { x, y } = m;
  switch (m.outcome) {
    case 'goal': return <Circle cx={x} cy={y} r={r * 1.15} fill={col} stroke={ring} strokeWidth={sw} />;
    case 'saved': return <Circle cx={x} cy={y} r={r} fill="none" stroke={m.selected ? '#fff' : col} strokeWidth={r * 0.5} />;
    case 'pole': return <Rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={col} stroke={ring} strokeWidth={sw} />;
    case 'close': return <Polygon points={`${x},${y - r * 1.2} ${x + r * 1.1},${y + r * 0.9} ${x - r * 1.1},${y + r * 0.9}`} fill={col} stroke={ring} strokeWidth={sw} />;
    default: return (
      <G stroke={m.selected ? '#fff' : col} strokeWidth={r * 0.5} strokeLinecap="round">
        <Line x1={x - r} y1={y - r} x2={x + r} y2={y + r} />
        <Line x1={x + r} y1={y - r} x2={x - r} y2={y + r} />
      </G>
    );
  }
}

export const Court = memo(function Court({ width, view = 'full', heat, markers = [], pending, onTap, testID, label }: Props) {
  const c = useTheme();
  const x0 = view === 'full' ? -PAD : COURT_W / 2 - PAD / 2;
  const vbW = view === 'full' ? COURT_W + 2 * PAD : COURT_W / 2 + PAD * 1.5;
  const vbH = COURT_H + 2 * PAD;
  const y0 = -PAD;
  const height = (width * vbH) / vbW;
  const px = width / vbW; // pixels per metre
  const r = Math.max(0.45, Math.min(0.9, 11 / px)); // marker radius in metres, ~11 px at most

  const handle = useCallback((e: { nativeEvent: object }) => {
    if (!onTap) return;
    // Native gives locationX/Y; on web the click event has offsetX/Y instead.
    const ne = e.nativeEvent as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const lx = ne.locationX ?? ne.offsetX, ly = ne.locationY ?? ne.offsetY;
    if (typeof lx !== 'number' || typeof ly !== 'number' || !isFinite(lx) || !isFinite(ly)) return;
    const x = x0 + (lx / width) * vbW;
    const y = y0 + (ly / height) * vbH;
    onTap({ x: Math.min(COURT_W, Math.max(view === 'full' ? 0 : COURT_W / 2, x)), y: Math.min(COURT_H, Math.max(0, y)) });
  }, [onTap, width, height, x0, y0, vbW, vbH, view]);

  const line = c.courtLine, sw = 0.14;
  const g = GOAL_WIDTH / 2, cy = COURT_H / 2;
  const cells: React.ReactNode[] = [];
  if (heat && heat.max > 0) {
    for (let i = 0; i < heat.cells.length; i++) {
      const v = heat.cells[i] / heat.max;
      if (v < 0.1) continue;
      const gx = i % heat.cols, gy = Math.floor(i / heat.cols);
      // cool -> hot: yellow to red, stronger = more opaque
      const t = Math.min(1, v);
      cells.push(<Rect key={i} x={gx} y={gy} width={1} height={1} fill={`rgb(255,${Math.round(215 - 175 * t)},${Math.round(40 - 30 * t)})`} opacity={0.12 + 0.78 * Math.pow(t, 0.85)} />);
    }
  }

  return (
    <Pressable onPress={onTap ? handle : undefined} disabled={!onTap} testID={testID} accessibilityLabel={label ?? 'Court'} style={{ width, height }}>
      <View pointerEvents="none">
        <Svg width={width} height={height} viewBox={`${x0} ${y0} ${vbW} ${vbH}`}>
          <Rect x={x0} y={y0} width={vbW} height={vbH} fill={c.court} opacity={0.55} />
          <Rect x={0} y={0} width={COURT_W} height={COURT_H} fill={c.court} stroke={line} strokeWidth={sw} />
          {/* centre line and circle */}
          <Line x1={COURT_W / 2} y1={0} x2={COURT_W / 2} y2={COURT_H} stroke={line} strokeWidth={sw} />
          <Circle cx={COURT_W / 2} cy={cy} r={2} fill="none" stroke={line} strokeWidth={sw} />
          {/* D arcs */}
          <Path d={dArcPath('left')} fill="rgba(255,255,255,0.08)" stroke={line} strokeWidth={sw} />
          <Path d={dArcPath('right')} fill="rgba(255,255,255,0.08)" stroke={line} strokeWidth={sw} />
          {/* goals, drawn just outside the end lines */}
          <Rect x={-0.7} y={cy - g} width={0.7} height={GOAL_WIDTH} fill="none" stroke={line} strokeWidth={sw * 1.4} />
          <Rect x={COURT_W} y={cy - g} width={0.7} height={GOAL_WIDTH} fill="none" stroke={line} strokeWidth={sw * 1.4} />
          {/* heat */}
          {cells}
          {/* markers */}
          {markers.map(m => <MarkerShape key={m.id} m={m} r={r} />)}
          {pending ? (
            <G>
              <Circle cx={pending.x} cy={pending.y} r={r * 1.6} fill="none" stroke="#fff" strokeWidth={0.2} />
              <Circle cx={pending.x} cy={pending.y} r={r * 0.5} fill="#fff" />
            </G>
          ) : null}
        </Svg>
      </View>
    </Pressable>
  );
});
