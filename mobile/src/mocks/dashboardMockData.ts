import { SavedLocation } from '../types';

// MOCK DATA — the four default locations. Alerts and weather are live now
// (services/weather.ts); delete this once saved locations come from Firestore.

export const MOCK_LOCATIONS: SavedLocation[] = [
  { id: 'loc-1', city: 'Stillwater', state: 'OK', latitude: 36.1156, longitude: -97.0584, notificationsEnabled: true },
  { id: 'loc-2', city: 'Austin', state: 'TX', latitude: 30.2672, longitude: -97.7431, notificationsEnabled: true },
  { id: 'loc-3', city: 'Chicago', state: 'IL', latitude: 41.8781, longitude: -87.6298, notificationsEnabled: false },
  { id: 'loc-4', city: 'Denver', state: 'CO', latitude: 39.7392, longitude: -104.9903, notificationsEnabled: true },
];
