// A smooth line through the hourly graph's points that stays honest: it
// passes through every point, and between two hours it never goes above
// the warmer one or below the cooler one, so it can't suggest a
// temperature the forecast didn't give. Flat stretches stay flat. This is
// Steffen's monotone cubic, the same idea as d3's curveMonotoneX.

export interface Point {
  x: number;
  y: number;
}

const sign = (v: number) => (v > 0 ? 1 : v < 0 ? -1 : 0);

/** The slope of the curve at each point. */
export function tangents(points: Point[]): number[] {
  const n = points.length;
  if (n < 2) return points.map(() => 0);
  const h = points.slice(1).map((p, i) => p.x - points[i].x);
  const s = points.slice(1).map((p, i) => (h[i] === 0 ? 0 : (p.y - points[i].y) / h[i]));
  return points.map((_, i) => {
    // The ends follow their one segment.
    if (i === 0) return s[0];
    if (i === n - 1) return s[n - 2];
    const s0 = s[i - 1], s1 = s[i], h0 = h[i - 1], h1 = h[i];
    const p = (s0 * h1 + s1 * h0) / (h0 + h1);
    // Zero at a peak, a dip or a flat stretch; otherwise capped so the
    // curve can't overshoot either neighbor.
    return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p));
  });
}

/** An SVG path through the points: cubic Bézier segments with those slopes. */
export function monotonePath(points: Point[]): string {
  if (points.length === 0) return '';
  const t = tangents(points);
  const f = (v: number) => v.toFixed(1);
  let d = `M${f(points[0].x)},${f(points[0].y)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], third = (b.x - a.x) / 3;
    d += ` C${f(a.x + third)},${f(a.y + t[i] * third)} ${f(b.x - third)},${f(b.y - t[i + 1] * third)} ${f(b.x)},${f(b.y)}`;
  }
  return d;
}
