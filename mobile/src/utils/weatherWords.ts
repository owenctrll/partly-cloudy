import type { StatIcon } from '../types';

// Plain words under the detail screen's two big numbers, so they read at a
// glance without knowing what the number means.

/**
 * A rain chance in the NWS's own forecast wording: 20% is a "slight
 * chance", 30–50% a "chance" (said here as "Possible"), 60–70% "likely",
 * and 80% and up is stated outright. Under 20% the NWS doesn't mention it.
 */
export function rainWords(percent: number): string {
  if (percent >= 80) return 'Expected';
  if (percent >= 60) return 'Likely';
  if (percent >= 30) return 'Possible';
  if (percent >= 20) return 'Slight chance';
  return 'Unlikely';
}

/**
 * Wind strength in the words NWS forecasts use ("breezy", "windy"). Calm
 * means no wind to speak of; any wind with a speed is at least light.
 */
export function windWords(mph: number): string {
  if (mph < 1) return 'Calm';
  if (mph < 15) return 'Light';
  if (mph < 25) return 'Breezy';
  if (mph < 35) return 'Windy';
  return 'Very windy';
}

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
type Point = (typeof POINTS)[number];

const NAMES: Record<Point, string> = {
  N: 'north', NE: 'northeast', E: 'east', SE: 'southeast',
  S: 'south', SW: 'southwest', W: 'west', NW: 'northwest',
};

const isPoint = (compass: string): compass is Point => (POINTS as readonly string[]).includes(compass);

/** "SE" → "southeast"; empty when the direction isn't one of the eight. */
export function compassName(compass: string): string {
  return isPoint(compass) ? NAMES[compass] : '';
}

/**
 * The arrow for a wind direction. Weather reports give where the wind
 * comes from, but people read an arrow as where it's going, so a wind from
 * the southeast gets the arrow pointing northwest (wind-direction-nw).
 */
export function windArrowIcon(fromCompass: string): StatIcon | null {
  if (!isPoint(fromCompass)) return null;
  const toward = POINTS[(POINTS.indexOf(fromCompass) + 4) % 8];
  return `wind-direction-${toward.toLowerCase()}` as StatIcon;
}
