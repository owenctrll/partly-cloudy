import React from 'react';
import { View } from 'react-native';
import LottieView, { type AnimationObject } from 'lottie-react-native';
import type { StatIcon as StatIconName } from '../types';
import { useTheme } from '../theme/ThemeContext';

// Meteocons (Monochrome style, in the theme's muted text color) for the
// detail screen's stat tiles, from scripts/build-weather-icons.js. Quiet on
// purpose: Fill's colors competed with the sky card. They also hold still:
// with seven tiles under the sky card and the forecast icons, more motion
// would be too much.
const DARK_THEME: Record<StatIconName, AnimationObject> = {
  wind: require('../assets/meteocons/stats/dark/wind.json'),
  raindrop: require('../assets/meteocons/stats/dark/raindrop.json'),
  humidity: require('../assets/meteocons/stats/dark/humidity.json'),
  'thermometer-raindrop': require('../assets/meteocons/stats/dark/thermometer-raindrop.json'),
  sunrise: require('../assets/meteocons/stats/dark/sunrise.json'),
  sunset: require('../assets/meteocons/stats/dark/sunset.json'),
  barometer: require('../assets/meteocons/stats/dark/barometer.json'),
  'wind-direction-n': require('../assets/meteocons/stats/dark/wind-direction-n.json'),
  'wind-direction-ne': require('../assets/meteocons/stats/dark/wind-direction-ne.json'),
  'wind-direction-e': require('../assets/meteocons/stats/dark/wind-direction-e.json'),
  'wind-direction-se': require('../assets/meteocons/stats/dark/wind-direction-se.json'),
  'wind-direction-s': require('../assets/meteocons/stats/dark/wind-direction-s.json'),
  'wind-direction-sw': require('../assets/meteocons/stats/dark/wind-direction-sw.json'),
  'wind-direction-w': require('../assets/meteocons/stats/dark/wind-direction-w.json'),
  'wind-direction-nw': require('../assets/meteocons/stats/dark/wind-direction-nw.json'),
};
const LIGHT_THEME: Record<StatIconName, AnimationObject> = {
  wind: require('../assets/meteocons/stats/light/wind.json'),
  raindrop: require('../assets/meteocons/stats/light/raindrop.json'),
  humidity: require('../assets/meteocons/stats/light/humidity.json'),
  'thermometer-raindrop': require('../assets/meteocons/stats/light/thermometer-raindrop.json'),
  sunrise: require('../assets/meteocons/stats/light/sunrise.json'),
  sunset: require('../assets/meteocons/stats/light/sunset.json'),
  barometer: require('../assets/meteocons/stats/light/barometer.json'),
  'wind-direction-n': require('../assets/meteocons/stats/light/wind-direction-n.json'),
  'wind-direction-ne': require('../assets/meteocons/stats/light/wind-direction-ne.json'),
  'wind-direction-e': require('../assets/meteocons/stats/light/wind-direction-e.json'),
  'wind-direction-se': require('../assets/meteocons/stats/light/wind-direction-se.json'),
  'wind-direction-s': require('../assets/meteocons/stats/light/wind-direction-s.json'),
  'wind-direction-sw': require('../assets/meteocons/stats/light/wind-direction-sw.json'),
  'wind-direction-w': require('../assets/meteocons/stats/light/wind-direction-w.json'),
  'wind-direction-nw': require('../assets/meteocons/stats/light/wind-direction-nw.json'),
};

interface Props {
  name: StatIconName;
  size: number;
}

// Decorative: the tile's label already says what it is.
export function StatIcon({ name, size }: Props) {
  const { scheme } = useTheme();
  return (
    <View importantForAccessibility="no-hide-descendants">
      <LottieView
        key={`${name}-${scheme}`}
        source={scheme === 'light' ? LIGHT_THEME[name] : DARK_THEME[name]}
        autoPlay={false}
        loop={false}
        progress={0}
        style={{ width: size, height: size }}
      />
    </View>
  );
}
