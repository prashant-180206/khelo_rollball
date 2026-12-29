// Pure geometry for handwritten signatures (no React, so it is unit-tested).
import type { SignatureInk } from '../engine';

export type Pt = [number, number];

/** Smooth a stroke through its midpoints (quadratic curves), 1 decimal to keep the string short. */
export function strokesToPath(strokes: Pt[][]): string {
  const f = (n: number) => Math.round(n * 10) / 10;
  return strokes.map(pts => {
    if (pts.length === 1) return `M${f(pts[0][0])} ${f(pts[0][1])}l0.1 0.1`;
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      d += `Q${f(pts[i][0])} ${f(pts[i][1])} ${f(mx)} ${f(my)}`;
    }
    const last = pts[pts.length - 1];
    return d + `L${f(last[0])} ${f(last[1])}`;
  }).join('');
}

/** Crop the ink to its bounding box (plus a margin) so it fills the signature line when scaled down. */
export function cropInk(strokes: Pt[][]): SignatureInk {
  const pts = strokes.flat();
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const pad = 6, minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad;
  const w = Math.max(...xs) - minX + pad, h = Math.max(...ys) - minY + pad;
  return { d: strokesToPath(strokes.map(s => s.map(([x, y]): Pt => [x - minX, y - minY]))), w: Math.round(w), h: Math.round(h) };
}

