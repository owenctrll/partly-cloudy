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

// Station readings come as eight points ("SE"); NWS forecasts, which the
// app falls back to when a station doesn't report wind, use sixteen ("SSE").
const POINTS_16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const NAMES_16 = [
  'north', 'north-northeast', 'northeast', 'east-northeast', 'east', 'east-southeast', 'southeast', 'south-southeast',
  'south', 'south-southwest', 'southwest', 'west-southwest', 'west', 'west-northwest', 'northwest', 'north-northwest',
];
const ARROWS_8 = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];

/** "SE" → "southeast", "SSE" → "south-southeast"; empty when unknown. */
export function compassName(compass: string): string {
  const i = POINTS_16.indexOf(compass);
  return i < 0 ? '' : NAMES_16[i];
}

/**
 * The arrow for a wind direction. Weather reports give where the wind
 * comes from, but people read an arrow as where it's going, so a wind from
 * the southeast gets the arrow pointing northwest (wind-direction-nw). There
 * are only eight arrows, so a sixteen-point direction takes the nearest,
 * rounding clockwise when it's halfway (from SSE → as from S).
 */
export function windArrowIcon(fromCompass: string): StatIcon | null {
  const i = POINTS_16.indexOf(fromCompass);
  if (i < 0) return null;
  const from8 = Math.round(i / 2) % 8;
  return `wind-direction-${ARROWS_8[(from8 + 4) % 8]}` as StatIcon;
}
