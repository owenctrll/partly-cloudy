import { monotonePath, Point, tangents } from '../src/utils/monotoneCurve';

// Points along each Bézier segment, rebuilt from the path, to check where
// the drawn curve actually goes between hours.
function sample(points: Point[], perSegment = 50): { segment: number; y: number }[] {
  const t = tangents(points);
  const out: { segment: number; y: number }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1], third = (b.x - a.x) / 3;
    const ys = [a.y, a.y + t[i] * third, b.y - t[i + 1] * third, b.y];
    for (let k = 0; k <= perSegment; k++) {
      const u = k / perSegment, v = 1 - u;
      out.push({ segment: i, y: v * v * v * ys[0] + 3 * v * v * u * ys[1] + 3 * v * u * u * ys[2] + u * u * u * ys[3] });
    }
  }
  return out;
}

const hourly = (temps: number[]): Point[] => temps.map((y, i) => ({ x: i * 14, y }));

describe('monotone curve', () => {
  const cases: [string, number[]][] = [
    ['a warm afternoon', [65, 71, 72, 71, 71, 71, 70, 66, 64, 63, 61, 61, 60, 59, 58, 58, 58, 57, 57, 58, 62, 66]],
    ['a sharp front', [80, 80, 79, 62, 61, 61, 60]],
    ['a zigzag', [60, 64, 59, 66, 58, 70]],
  ];

  test.each(cases)('never goes past the neighboring hours: %s', (_, temps) => {
    const points = hourly(temps);
    for (const { segment, y } of sample(points)) {
      const lo = Math.min(points[segment].y, points[segment + 1].y);
      const hi = Math.max(points[segment].y, points[segment + 1].y);
      expect(y).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(y).toBeLessThanOrEqual(hi + 1e-9);
    }
  });

  test('stays flat where the forecast is flat', () => {
    const points = hourly([70, 71, 71, 71, 70]);
    for (const { segment, y } of sample(points)) {
      if (segment === 1 || segment === 2) expect(y).toBeCloseTo(71, 9);
    }
  });

  test('passes through every hour', () => {
    const d = monotonePath(hourly([65, 72, 70]));
    expect(d.startsWith('M0.0,65.0')).toBe(true);
    expect(d).toContain(' 14.0,72.0');
    expect(d.endsWith(' 28.0,70.0')).toBe(true);
  });

  test('handles no points or one point', () => {
    expect(monotonePath([])).toBe('');
    expect(monotonePath([{ x: 5, y: 10 }])).toBe('M5.0,10.0');
  });
});
