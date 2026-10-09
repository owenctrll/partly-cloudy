import { AlertSeverity, SavedLocation, WeatherAlert } from '../types';
import { severityRank } from '../utils/severity';

// SPRINT 2: live NWS alerts via the backend's GET /api/weather/alerts
// (backend/.../controller/WeatherController.java). Forecast/snapshot data
// is still mock — no backend endpoint for it yet.

const BASE_URL = 'http://10.0.2.2:8080';

// Shape returned by the backend (backend/.../model/WeatherAlert.java).
// Any field can be null if NWS left it out.
interface BackendAlert {
  id: string | null;
  event: string | null;
  severity: string | null;
  headline: string | null;
  description: string | null;
  effective: string | null;
  expires: string | null;
}

// NWS severities are 'Extreme' | 'Severe' | 'Moderate' | 'Minor' | 'Unknown'.
// Unknown (and anything unexpected) is treated as minor so it still shows.
function toSeverity(nwsSeverity: string | null): AlertSeverity {
  switch (nwsSeverity?.toLowerCase()) {
    case 'extreme': return 'extreme';
    case 'severe': return 'severe';
    case 'moderate': return 'moderate';
    default: return 'minor';
  }
}

// NWS descriptions are hard-wrapped at ~70 characters, so rendering them
// as-is breaks lines mid-sentence. Blank lines are the real paragraph
// breaks; single newlines inside a paragraph become spaces. Some products
// also open with a bare product code (e.g. "AQAEWX"), which is dropped.
export function cleanDescription(text: string): string {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map(p => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
  if (paragraphs.length > 1 && /^[A-Z0-9]{4,10}$/.test(paragraphs[0])) {
    paragraphs.shift();
  }
  return paragraphs.join('\n\n');
}

function toAlert(raw: BackendAlert, locationId: string, index: number): WeatherAlert {
  return {
    id: raw.id ?? `${locationId}-alert-${index}`,
    locationId,
    severity: toSeverity(raw.severity),
    // NWS's own headline is "<event> issued <date> by <office>" — too dense
    // for a title, so the short event name ("Air Quality Alert") is used.
    headline: raw.event ?? raw.headline ?? 'Weather alert',
    description: cleanDescription(raw.description ?? ''),
    effective: raw.effective ?? '',
    expires: raw.expires ?? '',
  };
}

/** All active alerts for a location, most severe first. */
export async function fetchActiveAlerts(location: SavedLocation): Promise<WeatherAlert[]> {
  const url = `${BASE_URL}/api/weather/alerts?lat=${location.latitude}&lon=${location.longitude}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Alerts request failed for ${location.city} (${response.status})`);
  }
  const data: BackendAlert[] = await response.json();
  return data
    .map((raw, i) => toAlert(raw, location.id, i))
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity));
}

export interface TopAlertsResult {
  /** The single most severe active alert per location id. */
  alerts: Record<string, WeatherAlert>;
  /** How many locations' requests failed (backend down, NWS error, ...). */
  failedCount: number;
}

/**
 * Locations with no alerts — or whose request failed — are left out of
 * `alerts`, so one bad request doesn't blank the whole dashboard. Callers
 * should use `failedCount` so a failure isn't mistaken for "all clear".
 */
export async function fetchTopAlerts(locations: SavedLocation[]): Promise<TopAlertsResult> {
  const results = await Promise.allSettled(locations.map(fetchActiveAlerts));
  const alerts: Record<string, WeatherAlert> = {};
  let failedCount = 0;
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      failedCount++;
      console.warn(result.reason);
    } else if (result.value.length > 0) {
      alerts[locations[i].id] = result.value[0];
    }
  });
  return { alerts, failedCount };
}
