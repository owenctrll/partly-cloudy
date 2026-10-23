import { getIdToken } from './auth';
import type { SavedLocation } from '../types';

// Saved-location calls to the backend (backend/.../LocationController.java),
// plus city search (backend/.../controller/LocationIQController.java).

const BASE_URL = 'http://10.0.2.2:8080';

// Shape of one saved location from GET /api/locations. The id field is
// `id` on main and `locationId` after the dashboard-database-integration
// branch standardizes it, so both are read.
interface BackendLocation {
  id?: string;
  locationId?: string;
  cityName: string;
  stateName: string;
  latitude: number;
  longitude: number;
}

async function authHeaders(): Promise<Record<string, string>> {
  return { Authorization: `Bearer ${await getIdToken()}` };
}

// One match from GET /api/locations/search. state is the two-letter code;
// displayName is LocationIQ's full name, e.g. "Stillwater, Payne County,
// Oklahoma, United States".
export interface LocationSearchResult {
  displayName: string;
  city: string;
  state: string;
  placeId: string;
  latitude: number;
  longitude: number;
}

/** Up to 5 US cities matching the query. Throws if the request fails. */
export async function searchLocations(query: string): Promise<LocationSearchResult[]> {
  const response = await fetch(
    `${BASE_URL}/api/locations/search?query=${encodeURIComponent(query)}`,
  );
  if (!response.ok) {
    throw new Error(`GET /api/locations/search failed (${response.status})`);
  }
  return (await response.json()) as LocationSearchResult[];
}

/**
 * Saves a search result as one of the signed-in user's locations and
 * returns it in the app's shape. Throws if not signed in or the POST fails.
 */
export async function addLocation(result: LocationSearchResult): Promise<SavedLocation> {
  const response = await fetch(`${BASE_URL}/api/locations`, {
    method: 'POST',
    headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      placeId: result.placeId,
      cityName: result.city,
      stateName: result.state,
      latitude: result.latitude,
      longitude: result.longitude,
    }),
  });
  if (!response.ok) {
    throw new Error(`POST /api/locations failed (${response.status})`);
  }
  const { locationId } = (await response.json()) as { locationId: string };
  return {
    id: locationId,
    city: result.city,
    state: result.state,
    latitude: result.latitude,
    longitude: result.longitude,
    notificationsEnabled: true,
  };
}

/** The signed-in user's saved locations. Throws if not signed in or the request fails. */
export async function fetchLocations(): Promise<SavedLocation[]> {
  const response = await fetch(`${BASE_URL}/api/locations`, { headers: await authHeaders() });
  if (!response.ok) {
    throw new Error(`GET /api/locations failed (${response.status})`);
  }
  return ((await response.json()) as BackendLocation[]).map(raw => ({
    id: (raw.locationId ?? raw.id)!,
    city: raw.cityName,
    state: raw.stateName,
    latitude: raw.latitude,
    longitude: raw.longitude,
    // Not stored in Firestore; per-location choices live in
    // NotificationSettingsContext for now.
    notificationsEnabled: true,
  }));
}

/**
 * Removes a saved location for the signed-in user. Should throw on failure
 * so the dashboard can keep the card and show an error.
 *
 * TODO(backend): wire to DELETE /api/locations/{locationId} with the
 * Firebase ID token as `Authorization: Bearer <token>` (expects 204). Until
 * then this resolves immediately and the card is only removed locally — it
 * comes back the next time locations load (pull-to-refresh or relaunch).
 */
export async function deleteLocation(locationId: string): Promise<void> {
  console.log(`deleteLocation(${locationId}) — not wired to the backend yet`);
}
