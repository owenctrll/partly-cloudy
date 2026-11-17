import { conditionFromNwsIcon, conditionFromText, isDaytimeAt, periodCondition } from '../src/services/weather';

// Icon URLs and descriptions are real ones from GET /api/weather/current.
const icon = (path: string) => `https://api.weather.gov/icons/land/${path}?size=small`;

test('sky codes, with day and night', () => {
  expect(conditionFromNwsIcon(icon('day/skc'))).toBe('clear-day');
  expect(conditionFromNwsIcon(icon('night/few'))).toBe('clear-night');
  expect(conditionFromNwsIcon(icon('day/sct'))).toBe('partly-cloudy-day');
  expect(conditionFromNwsIcon(icon('night/sct'))).toBe('partly-cloudy-night');
  expect(conditionFromNwsIcon(icon('day/bkn'))).toBe('cloudy');
  expect(conditionFromNwsIcon(icon('night/ovc'))).toBe('overcast');
  expect(conditionFromNwsIcon(icon('day/wind_sct'))).toBe('partly-cloudy-day');
  expect(conditionFromNwsIcon(icon('day/fog'))).toBe('fog');
  expect(conditionFromNwsIcon(icon('day/haze'))).toBe('haze');
  expect(conditionFromNwsIcon(icon('day/dust'))).toBe('haze');
  expect(conditionFromNwsIcon(icon('night/smoke'))).toBe('smoke');
});

test('likely precipitation wins over the sky', () => {
  expect(conditionFromNwsIcon(icon('day/tsra,50/tsra,60'))).toBe('thunderstorms');
  expect(conditionFromNwsIcon(icon('day/rain_showers,60/rain_showers,50'))).toBe('rain');
  expect(conditionFromNwsIcon(icon('day/bkn/tsra_hi,90'))).toBe('thunderstorms');
  expect(conditionFromNwsIcon(icon('day/rain,40/tsra_sct,50'))).toBe('thunderstorms');
  expect(conditionFromNwsIcon(icon('night/snow,80'))).toBe('snow');
});

test('a wintry mix shows sleet', () => {
  expect(conditionFromNwsIcon(icon('night/rain_snow,70'))).toBe('sleet');
  expect(conditionFromNwsIcon(icon('day/fzra,60'))).toBe('sleet');
  expect(conditionFromNwsIcon(icon('day/snow,60/sleet,40'))).toBe('sleet');
  expect(conditionFromNwsIcon(icon('day/rain,40/rain_sleet,50'))).toBe('sleet');
});

test('unlikely precipitation shows the sky instead', () => {
  expect(conditionFromNwsIcon(icon('day/rain_showers,20/bkn'))).toBe('cloudy');
  expect(conditionFromNwsIcon(icon('day/few/tsra_hi,20'))).toBe('clear-day');
  // Only a slight chance and no sky code: mostly fair.
  expect(conditionFromNwsIcon(icon('night/rain,20'))).toBe('partly-cloudy-night');
});

test('no icon URL', () => {
  expect(conditionFromNwsIcon(null)).toBeNull();
  expect(conditionFromNwsIcon('')).toBeNull();
});

test('station descriptions', () => {
  expect(conditionFromText('Clear', false)).toBe('clear-night');
  expect(conditionFromText('Fair', true)).toBe('clear-day');
  expect(conditionFromText('Partly Cloudy', true)).toBe('partly-cloudy-day');
  expect(conditionFromText('Mostly Cloudy', true)).toBe('cloudy');
  expect(conditionFromText('Overcast', true)).toBe('overcast');
  expect(conditionFromText('Light Rain and Fog/Mist', true)).toBe('rain');
  expect(conditionFromText('Thunderstorms and Rain', false)).toBe('thunderstorms');
  expect(conditionFromText('Fog/Mist', true)).toBe('fog');
  expect(conditionFromText('Light Snow', true)).toBe('snow');
  expect(conditionFromText('Light Drizzle', true)).toBe('drizzle');
  expect(conditionFromText('Drizzle and Fog/Mist', false)).toBe('drizzle');
  expect(conditionFromText('Light Rain and Drizzle', true)).toBe('rain');
  expect(conditionFromText('Freezing Drizzle', true)).toBe('sleet');
  expect(conditionFromText('Ice Pellets', true)).toBe('sleet');
  expect(conditionFromText('Hail', true)).toBe('hail');
  expect(conditionFromText('Thunderstorms and Hail', true)).toBe('thunderstorms');
  expect(conditionFromText('Haze', true)).toBe('haze');
  expect(conditionFromText('Smoke', true)).toBe('smoke');
  expect(conditionFromText('Areas Of Smoke', true)).toBe('smoke');
  expect(conditionFromText('Widespread Dust', true)).toBe('haze');
});

test('forecast text ignores unlikely precipitation', () => {
  expect(conditionFromText('Slight Chance Rain Showers', true, 20)).toBe('cloudy');
  expect(conditionFromText('Rain Showers Likely', true, 60)).toBe('rain');
});

test('forecast periods take drizzle and hail from the text', () => {
  const period = (code: string, description: string, precipitationChance: number | null = null) => ({
    icon: icon(code),
    description,
    precipitationChance,
  });
  expect(periodCondition(period('day/rain,60', 'Drizzle Likely', 60))).toBe('drizzle');
  // The period's chance can be below the icon's; the icon already says it's likely.
  expect(periodCondition(period('day/rain', 'Slight Chance Drizzle', 20))).toBe('drizzle');
  expect(periodCondition(period('night/rain_showers,70', 'Hail', 70))).toBe('hail');
  expect(periodCondition(period('day/rain,60', 'Rain Likely', 60))).toBe('rain');
  // Storms stay storms, as with station text.
  expect(periodCondition(period('day/tsra,70', 'Thunderstorms And Hail', 70))).toBe('thunderstorms');
  // Unlikely drizzle still shows the sky.
  expect(periodCondition(period('day/bkn/rain,20', 'Slight Chance Drizzle', 20))).toBe('cloudy');
});

test('day or night for a UTC station observation', () => {
  // Phoenix (UTC-7), with sunrise and sunset from the day before.
  const sunrise = '2026-10-27T07:20:00-07:00';
  const sunset = '2026-10-27T17:40:00-07:00';
  expect(isDaytimeAt('2026-10-28T18:00:00+00:00', sunrise, sunset)).toBe(true); // 11 AM local
  expect(isDaytimeAt('2026-10-29T03:00:00+00:00', sunrise, sunset)).toBe(false); // 8 PM local
  expect(isDaytimeAt('2026-10-28T13:30:00+00:00', sunrise, sunset)).toBe(false); // 6:30 AM local
  expect(isDaytimeAt(null, sunrise, sunset)).toBe(true);
});
