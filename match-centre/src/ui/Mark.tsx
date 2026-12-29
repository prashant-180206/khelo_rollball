import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { dArcPath } from '../court/geometry';
import { useTheme } from './theme';

/** Brand mark: the court in plan view (outline, halfway line, centre circle, both D arcs). */
export function Mark({ width = 120, color }: { width?: number; color?: string }) {
  const c = useTheme();
  const col = color ?? c.text;
  return (
    <Svg width={width} height={width / 2} viewBox="-1 -1 42 22" accessibilityLabel="Roll Ball court">
      <Rect x={0} y={0} width={40} height={20} fill="none" stroke={col} strokeWidth={0.9} />
      <Line x1={20} y1={0} x2={20} y2={20} stroke={col} strokeWidth={0.9} />
      <Circle cx={20} cy={10} r={2.6} fill="none" stroke={col} strokeWidth={0.9} />
      <Path d={dArcPath('left')} fill="none" stroke={c.accent} strokeWidth={1.3} />
      <Path d={dArcPath('right')} fill="none" stroke={c.accent} strokeWidth={1.3} />
    </Svg>
  );
}
