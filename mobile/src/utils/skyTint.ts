import type { ScreenTint } from '../constants/theme';
import type { WeatherCondition } from '../types';

// Which screen tint a condition gets. Only clear and partly cloudy skies
// tint the screen; every grayer sky (rain, storms, snow, fog) uses the
// neutral overcast colors, the same way SkyCard's SKY_FOR groups them.
const TINT_FOR: Record<WeatherCondition, ScreenTint> = {
  'clear-day': 'day',
  'partly-cloudy-day': 'day',
  cloudy: 'cloudy',
  overcast: 'cloudy',
  drizzle: 'cloudy',
  rain: 'cloudy',
  thunderstorms: 'cloudy',
  hail: 'cloudy',
  sleet: 'cloudy',
  snow: 'cloudy',
  fog: 'cloudy',
  haze: 'cloudy',
  smoke: 'cloudy',
  'clear-night': 'night',
  'partly-cloudy-night': 'night',
};

/** Neutral when the condition isn't known yet (still loading, or failed). */
export function tintForCondition(condition?: WeatherCondition): ScreenTint {
  return condition ? TINT_FOR[condition] : 'cloudy';
}

/**
 * The dashboard's tint: the current location's sky, or, when there's no
 * current location (turned off, no permission, no fix), the first listed
 * place whose weather has loaded, so people without location still see the
 * screen follow the weather. While the current location is still loading
 * it stays neutral, instead of showing another place's colors first.
 */
export function dashboardTint(
  current: WeatherCondition | 'loading' | undefined,
  listed: (WeatherCondition | undefined)[],
): ScreenTint {
  if (current === 'loading') return 'cloudy';
  return tintForCondition(current ?? listed.find(condition => condition !== undefined));
}

/**
 * The sky by the clock, for screens with no weather to go by yet (the
 * login screen, before any location is known): day from 7 AM to 7 PM.
 */
export function tintForHour(hour: number): ScreenTint {
  return hour >= 7 && hour < 19 ? 'day' : 'night';
}
