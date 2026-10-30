import React from 'react';
import { View } from 'react-native';
import LottieView, { type AnimationObject } from 'lottie-react-native';
import type { WeatherCondition } from '../types';
import { useTheme } from '../theme/ThemeContext';

// Animated Meteocons (Fill style), from scripts/build-weather-icons.js.
// The light-theme set has darker clouds, since the stock near-white clouds
// almost disappear on the cream background. On a sky card the stock set is
// used in both themes.
const STOCK: Record<WeatherCondition, AnimationObject> = {
  'clear-day': require('../assets/meteocons/fill/clear-day.json'),
  'clear-night': require('../assets/meteocons/fill/clear-night.json'),
  'partly-cloudy-day': require('../assets/meteocons/fill/partly-cloudy-day.json'),
  'partly-cloudy-night': require('../assets/meteocons/fill/partly-cloudy-night.json'),
  cloudy: require('../assets/meteocons/fill/cloudy.json'),
  overcast: require('../assets/meteocons/fill/overcast.json'),
  drizzle: require('../assets/meteocons/fill/drizzle.json'),
  rain: require('../assets/meteocons/fill/rain.json'),
  thunderstorms: require('../assets/meteocons/fill/thunderstorms.json'),
  hail: require('../assets/meteocons/fill/hail.json'),
  sleet: require('../assets/meteocons/fill/sleet.json'),
  snow: require('../assets/meteocons/fill/snow.json'),
  fog: require('../assets/meteocons/fill/fog.json'),
  haze: require('../assets/meteocons/fill/haze.json'),
  smoke: require('../assets/meteocons/fill/smoke.json'),
};
const LIGHT_THEME: Record<WeatherCondition, AnimationObject> = {
  'clear-day': require('../assets/meteocons/fill-light/clear-day.json'),
  'clear-night': require('../assets/meteocons/fill-light/clear-night.json'),
  'partly-cloudy-day': require('../assets/meteocons/fill-light/partly-cloudy-day.json'),
  'partly-cloudy-night': require('../assets/meteocons/fill-light/partly-cloudy-night.json'),
  cloudy: require('../assets/meteocons/fill-light/cloudy.json'),
  overcast: require('../assets/meteocons/fill-light/overcast.json'),
  drizzle: require('../assets/meteocons/fill-light/drizzle.json'),
  rain: require('../assets/meteocons/fill-light/rain.json'),
  thunderstorms: require('../assets/meteocons/fill-light/thunderstorms.json'),
  hail: require('../assets/meteocons/fill-light/hail.json'),
  sleet: require('../assets/meteocons/fill-light/sleet.json'),
  snow: require('../assets/meteocons/fill-light/snow.json'),
  fog: require('../assets/meteocons/fill-light/fog.json'),
  haze: require('../assets/meteocons/fill-light/haze.json'),
  smoke: require('../assets/meteocons/fill-light/smoke.json'),
};

export const CONDITION_LABELS: Record<WeatherCondition, string> = {
  'clear-day': 'Clear',
  'clear-night': 'Clear',
  'partly-cloudy-day': 'Partly cloudy',
  'partly-cloudy-night': 'Partly cloudy',
  cloudy: 'Cloudy',
  overcast: 'Overcast',
  drizzle: 'Drizzle',
  rain: 'Rain',
  thunderstorms: 'Thunderstorms',
  hail: 'Hail',
  sleet: 'Sleet',
  snow: 'Snow',
  fog: 'Fog',
  haze: 'Haze',
  smoke: 'Smoke',
};

interface Props {
  condition: WeatherCondition;
  size: number;
  onSky?: boolean; // drawn on a SkyCard rather than the theme's surface
  animated?: boolean; // moves (slowly) off a sky card too, e.g. the login screen's icon
}

// Only the icons on the sky cards move. Everywhere else (forecast rows,
// location cards) they hold still, so a screen full of icons isn't busy.
// The sun's rays spin through a full turn every 6 seconds, so on the sky
// card it turns at a third of the speed.
const HAS_SUN = new Set<WeatherCondition>(['clear-day', 'partly-cloudy-day']);
// Set as speed, not duration: lottie-react-native rounds the speed it works
// out from a duration to a whole number, so 6s → 18s became speed 0.
const SLOW_SUN_SPEED = 1 / 3;

export function WeatherIcon({ condition, size, onSky, animated }: Props) {
  const { scheme } = useTheme();
  const source = scheme === 'light' && !onSky ? LIGHT_THEME[condition] : STOCK[condition];
  const still = !onSky && !animated;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={CONDITION_LABELS[condition]}>
      <LottieView
        // Remount when the icon changes so the new animation starts cleanly.
        key={`${condition}-${scheme}-${onSky ? 'sky' : 'surface'}`}
        source={source}
        autoPlay={!still}
        loop={!still}
        progress={still ? 0 : undefined}
        speed={HAS_SUN.has(condition) && !still ? SLOW_SUN_SPEED : 1}
        style={{ width: size, height: size }}
      />
    </View>
  );
}
