import { getIdToken } from './auth';
import type { ForecastConfidence, ForecastersTake, SavedLocation } from '../types';
import { API_BASE_URL as BASE_URL } from '../constants/api';
import { fetchWithTimeout } from './http';

// The Forecaster's Take from GET /api/ai/summary
// (backend/.../controller/GeminiController.java). The backend makes one per
// NWS discussion and caches it, so asking again on every refresh is cheap.
// It answers 503 when there's nothing to show; the screen hides the card then.

const CONFIDENCE: ForecastConfidence[] = ['high', 'medium', 'low'];

interface BackendTake {
  headline?: string;
  confidence?: string;
  confidenceReason?: string;
  keyPoints?: unknown;
  whatCouldChange?: string;
  office?: string;
  issuedAt?: string;
}

/**
 * Checks the backend's answer before the card shows it. The text is written
 * by AI, so a missing field should hide the card, not show a broken one.
 */
export function toForecastersTake(raw: BackendTake): ForecastersTake {
  const keyPoints = Array.isArray(raw.keyPoints)
    ? raw.keyPoints.filter((p): p is string => typeof p === 'string' && p.trim() !== '')
    : [];
  const confidence = raw.confidence as ForecastConfidence;
  if (!raw.headline || !CONFIDENCE.includes(confidence) || keyPoints.length === 0
      || !raw.office || !raw.issuedAt) {
    throw new Error('The Forecaster’s Take is missing fields');
  }
  return {
    headline: raw.headline,
    confidence,
    confidenceReason: raw.confidenceReason ?? '',
    keyPoints,
    whatCouldChange: raw.whatCouldChange ?? '',
    office: raw.office,
    issuedAt: raw.issuedAt,
  };
}

// A take this old talks about days that have already gone by, so the card
// is better left out. The backend won't send one either; this covers an
// older backend.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

const TAKE_TIMEOUT_MS = 60_000;

/** The Forecaster's Take for a location's NWS office. Throws if there isn't a recent one. */
export async function fetchForecastersTake(location: SavedLocation): Promise<ForecastersTake> {
  const url = `${BASE_URL}/api/ai/summary?lat=${location.latitude}&lon=${location.longitude}`;
  // Longer than other requests: a new take means a Gemini call, and the
  // backend may ask Gemini again for a rewrite or after a busy answer.
  const response = await fetchWithTimeout(
    url,
    { headers: { Authorization: `Bearer ${await getIdToken()}` } },
    TAKE_TIMEOUT_MS,
  );
  if (!response.ok) {
    throw new Error(`Forecaster’s Take request failed for ${location.city} (${response.status})`);
  }
  const take = toForecastersTake(await response.json());
  if (Date.now() - new Date(take.issuedAt).getTime() > MAX_AGE_MS) {
    throw new Error(`The Forecaster’s Take for ${location.city} is over a day old`);
  }
  return take;
}
