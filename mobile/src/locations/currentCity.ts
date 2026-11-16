import { searchLocations, type LocationSearchResult } from '../services/locations';
import type { SavedLocation } from '../types';

// Alerts only cover saved places, and the current-location card isn't one.
// Someone whose home city is always on that card may never search for it,
// so the dashboard offers to save it. These helpers decide when to offer
// and find the city the way search would, so it saves like any other.

type City = Pick<SavedLocation, 'city' | 'state'>;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** One key per city, for remembering "Not now" on this phone. */
export function cityKey({ city, state }: City): string {
  return `${city.trim().toLowerCase()}|${state.trim().toLowerCase()}`;
}

/** Whether a saved place is this city. Matched by name, like search does. */
export function isCitySaved(locations: City[], current: City): boolean {
  return locations.some(loc => same(loc.city, current.city) && same(loc.state, current.state));
}

/**
 * The search result for this city, which has the place ID saving needs.
 * Throws if search fails or doesn't return this exact city.
 */
export async function findCity(current: City): Promise<LocationSearchResult> {
  const results = await searchLocations(`${current.city}, ${current.state}`);
  const match = results.find(r => same(r.city, current.city) && same(r.state, current.state));
  if (!match) {
    throw new Error(`Search didn’t find ${current.city}, ${current.state}`);
  }
  return match;
}
