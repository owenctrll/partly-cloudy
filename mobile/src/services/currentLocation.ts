import { PermissionsAndroid } from 'react-native';
import { oneAtATime } from '../utils/permissionPrompts';
import Geolocation from '@react-native-community/geolocation';
import type { SavedLocation } from '../types';
import { fetchWithTimeout } from './http';

// The phone's own location, for the dashboard's current-location card.
// Android only for now, like the rest of the app.

// Permission is asked for by locationPermission() below, and Android's own
// location service is used rather than Google Play Services.
Geolocation.setRNConfiguration({ skipPermissionRequests: true, locationProvider: 'android' });

// Id of the current location in place of a saved location's database id.
export const CURRENT_LOCATION_ID = 'current-location';

// granted: either approximate or precise. blocked: denied with "don't ask
// again", so only the system settings can turn it back on.
export type LocationPermission = 'granted' | 'denied' | 'blocked';

const { ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION } = PermissionsAndroid.PERMISSIONS;

export async function hasLocationPermission(): Promise<boolean> {
  return (await PermissionsAndroid.check(ACCESS_COARSE_LOCATION)) || PermissionsAndroid.check(ACCESS_FINE_LOCATION);
}

/** Shows Android's permission prompt, which lets the user pick approximate or precise. */
export async function requestLocationPermission(): Promise<LocationPermission> {
  const result = await oneAtATime(() =>
    PermissionsAndroid.requestMultiple([ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION]),
  );
  const values = Object.values(result);
  if (values.includes(PermissionsAndroid.RESULTS.GRANTED)) return 'granted';
  if (values.includes(PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN)) return 'blocked';
  return 'denied';
}

export class LocationUnavailableError extends Error {}
export class OutsideUSError extends Error {}

interface Position { latitude: number; longitude: number }

// maxAgeMs: how old a position the phone already has can be and still be
// used, which is much quicker than a new fix.
function getPosition(highAccuracy: boolean, maxAgeMs: number): Promise<Position> {
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      pos => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      error => reject(new LocationUnavailableError(error.message)),
      { enableHighAccuracy: highAccuracy, timeout: 15000, maximumAge: maxAgeMs },
    );
  });
}

// Shape of the part of NWS's /points response used here.
interface NwsPoint {
  properties: {
    relativeLocation?: { properties: { city: string; state: string } };
  };
}

/**
 * Where the phone is, as a location the weather calls accept. The city is
 * the nearest one NWS knows for that point. Throws LocationUnavailableError
 * when there's no position, and OutsideUSError when NWS has no forecast
 * there. fresh: get a new position rather than one from the last few
 * minutes, for pull-to-refresh.
 */
export async function fetchCurrentLocation(fresh = false): Promise<SavedLocation> {
  const maxAgeMs = fresh ? 0 : 5 * 60 * 1000;
  // The network provider is quicker and enough for weather, but it isn't on
  // every device (or the emulator), so fall back to GPS.
  const position = await getPosition(false, maxAgeMs).catch(() => getPosition(true, maxAgeMs));
  // NWS takes at most 4 decimal places.
  const lat = position.latitude.toFixed(4);
  const lon = position.longitude.toFixed(4);
  const response = await fetchWithTimeout(`https://api.weather.gov/points/${lat},${lon}`, {
    headers: { Accept: 'application/geo+json', 'User-Agent': 'PartlyCloudy (Android app)' },
  });
  if (response.status === 404) throw new OutsideUSError(`No NWS forecast for ${lat},${lon}`);
  if (!response.ok) throw new Error(`NWS points lookup failed (${response.status})`);
  const place = ((await response.json()) as NwsPoint).properties.relativeLocation?.properties;
  return {
    id: CURRENT_LOCATION_ID,
    city: place?.city ?? 'Current location',
    state: place?.state ?? '',
    latitude: position.latitude,
    longitude: position.longitude,
    notificationsEnabled: false,
  };
}
