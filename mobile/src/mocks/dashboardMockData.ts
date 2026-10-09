import { SavedLocation, WeatherSnapshot } from '../types';

// MOCK DATA — the four default locations and their weather snapshots.
// Alerts are live now (services/weather.ts); delete the rest once saved
// locations come from Firestore and forecast data comes from NWS.

export const MOCK_LOCATIONS: SavedLocation[] = [
  { id: 'loc-1', city: 'Stillwater', state: 'OK', latitude: 36.1156, longitude: -97.0584, notificationsEnabled: true },
  { id: 'loc-2', city: 'Austin', state: 'TX', latitude: 30.2672, longitude: -97.7431, notificationsEnabled: true },
  { id: 'loc-3', city: 'Chicago', state: 'IL', latitude: 41.8781, longitude: -87.6298, notificationsEnabled: false },
  { id: 'loc-4', city: 'Denver', state: 'CO', latitude: 39.7392, longitude: -104.9903, notificationsEnabled: true },
];

export const MOCK_SNAPSHOTS: Record<string, WeatherSnapshot> = {
  'loc-1': { locationId: 'loc-1', temperatureF: 78, precipitationChance: 70, windSpeedMph: 22, windDirection: 'SW', shortForecast: 'Scattered thunderstorms', fetchedAt: new Date().toISOString(), isStale: false },
  'loc-2': { locationId: 'loc-2', temperatureF: 91, precipitationChance: 5, windSpeedMph: 12, windDirection: 'S', shortForecast: 'Sunny, breezy', fetchedAt: new Date().toISOString(), isStale: false },
  'loc-3': { locationId: 'loc-3', temperatureF: 64, precipitationChance: 10, windSpeedMph: 8, windDirection: 'NW', shortForecast: 'Partly cloudy', fetchedAt: new Date().toISOString(), isStale: false },
  'loc-4': { locationId: 'loc-4', temperatureF: 58, precipitationChance: 0, windSpeedMph: 5, windDirection: 'N', shortForecast: 'Clear skies', fetchedAt: new Date().toISOString(), isStale: false },
};
