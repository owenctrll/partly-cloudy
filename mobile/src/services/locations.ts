import { getIdToken } from './auth';
import { MOCK_LOCATIONS } from '../mocks/dashboardMockData';

// Saved-location calls to the backend (backend/.../LocationController.java).

const BASE_URL = 'http://10.0.2.2:8080';

// Shape of one saved location from GET /api/locations. The id field is
// `id` on main and `locationId` after the dashboard-database-integration
// branch standardizes it, so both are read.
interface BackendLocation {
  id?: string;
  locationId?: string;
  cityName: string;
  stateName: string;
}

async function authHeaders(): Promise<Record<string, string>> {
  return { Authorization: `Bearer ${await getIdToken()}` };
}

/**
 * Removes a saved location for the signed-in user. Should throw on failure
 * so the dashboard can keep the card and show an error.
 *
 * TODO(backend): wire to DELETE /api/locations/{locationId} with the
 * Firebase ID token as `Authorization: Bearer <token>` (expects 204). Until
 * then this resolves immediately and the dashboard only removes the card
 * locally — the mock locations come back on the next app launch.
 */
export async function deleteLocation(locationId: string): Promise<void> {
  console.log(`deleteLocation(${locationId}) — not wired to the backend yet`);
}

const sameCity = (a: { city: string; state: string }, b: { city: string; state: string }) =>
  a.city === b.city && a.state === b.state;

/**
 * TEMP (testing delete, until location search can add cities): re-adds any
 * of the four default locations missing from the user's saved locations in
 * the backend. Checks GET /api/locations first so pressing it repeatedly
 * doesn't create duplicates. Throws if not signed in or a request fails.
 * Returns how many locations were added.
 */
export async function restoreDefaultLocations(): Promise<number> {
  const headers = await authHeaders();

  const listResponse = await fetch(`${BASE_URL}/api/locations`, { headers });
  if (!listResponse.ok) {
    throw new Error(`GET /api/locations failed (${listResponse.status})`);
  }
  const saved = ((await listResponse.json()) as BackendLocation[]).map(raw => ({
    city: raw.cityName,
    state: raw.stateName,
  }));

  const missing = MOCK_LOCATIONS.filter(loc => !saved.some(s => sameCity(s, loc)));
  for (const loc of missing) {
    const response = await fetch(`${BASE_URL}/api/locations`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // No real place ID without location search; placeholder is unique per city.
        placeId: `default-${loc.city}-${loc.state}`,
        cityName: loc.city,
        stateName: loc.state,
        latitude: loc.latitude,
        longitude: loc.longitude,
      }),
    });
    if (!response.ok) {
      throw new Error(`POST /api/locations failed for ${loc.city} (${response.status})`);
    }
  }
  return missing.length;
}
