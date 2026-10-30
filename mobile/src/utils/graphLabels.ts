// Where the hourly graph puts its temperature labels. Kept apart from the
// drawing so the rules can be tested.

/**
 * Which hours get a temperature label: every `every`th hour, plus the
 * warmest and coolest hours so the day's high and low are always named.
 * A regular label right next to the high or low is dropped so the two
 * don't run together.
 */
export function tempLabelHours(temps: number[], every: number): number[] {
  if (temps.length === 0) return [];
  const high = temps.indexOf(Math.max(...temps));
  const low = temps.indexOf(Math.min(...temps));
  const extremes = [high, low];
  const regular = temps
    .map((_, i) => i)
    .filter(i => i % every === 0 && !extremes.some(e => e !== i && Math.abs(e - i) === 1));
  return [...new Set([...regular, ...extremes])].sort((a, b) => a - b);
}

/**
 * Whether a label goes under its point instead of over it: when the line
 * on either side climbs above the point, a label on top would sit on the
 * line. `ys` are screen positions, so smaller is higher up.
 */
export function labelBelow(ys: number[], i: number, clearance = 4): boolean {
  const neighbors = [ys[i - 1], ys[i + 1]].filter((v): v is number => v !== undefined);
  return neighbors.some(v => v < ys[i] - clearance);
}

/**
 * Which hours get a rain chance number: the peak of each rainy stretch (at
 * least `shown`%), so neighboring numbers don't run together. A peak that
 * repeats the last number shown is left unlabeled; its bar already says
 * it's the same.
 */
export function rainLabelHours(chances: number[], shown: number): number[] {
  const out: number[] = [];
  chances.forEach((p, i) => {
    const prev = i > 0 ? chances[i - 1] : -1;
    const next = i < chances.length - 1 ? chances[i + 1] : -1;
    if (p < shown || p < prev || p <= next) return;
    if (out.length > 0 && chances[out[out.length - 1]] === p) return;
    out.push(i);
  });
  return out;
}

/** The runs of consecutive true values, as [start, end] pairs (end inclusive). */
export function runs(flags: boolean[]): [number, number][] {
  const out: [number, number][] = [];
  flags.forEach((on, i) => {
    if (!on) return;
    const last = out[out.length - 1];
    if (last && last[1] === i - 1) last[1] = i;
    else out.push([i, i]);
  });
  return out;
}
