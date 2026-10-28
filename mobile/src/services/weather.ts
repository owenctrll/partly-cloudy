import {
  AlertHistoryEntry,
  AlertSeverity,
  ConditionStat,
  DailyForecast,
  HourlyForecast,
  LocationWeather,
  SavedLocation,
  WeatherAlert,
  WeatherCondition,
} from '../types';
import { severityRank } from '../utils/severity';
import { cleanInstruction, parseAlertDescription } from '../utils/alertText';
import { API_BASE_URL as BASE_URL } from '../constants/api';

// Live NWS data via the backend: alerts from GET /api/weather/alerts and
// /alerts/history (backend/.../controller/AlertController.java) and current conditions +
// forecasts from GET /api/weather/current (controller/ForecastController.java).

// Shape returned by the backend (backend/.../model/WeatherAlert.java).
// Any field can be null if NWS left it out.
interface BackendAlert {
  id: string | null;
  event: string | null;
  severity: string | null;
  headline: string | null;
  description: string | null;
  instruction: string | null;
  effective: string | null;
  expires: string | null;
  ends: string | null;
  messageType: string | null; // 'Alert' | 'Update' | 'Cancel'
  sent: string | null;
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

function toAlert(raw: BackendAlert, locationId: string, index: number): WeatherAlert {
  return {
    id: raw.id ?? `${locationId}-alert-${index}`,
    locationId,
    severity: toSeverity(raw.severity),
    // NWS's own headline is "<event> issued <date> by <office>" — too dense
    // for a title, so the short event name ("Air Quality Alert") is used.
    headline: raw.event ?? raw.headline ?? 'Weather alert',
    sections: parseAlertDescription(raw.description ?? ''),
    ...(raw.instruction ? { instruction: cleanInstruction(raw.instruction) } : {}),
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

const formatEnded = (iso: string) => {
  const date = new Date(iso);
  const day = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `${day} — ${time}`;
};

/**
 * Alerts for a location that ended in about the last 7 days (all NWS keeps),
 * newest first. The backend already merges updates of the same alert.
 */
export async function fetchAlertHistory(location: SavedLocation): Promise<AlertHistoryEntry[]> {
  const url = `${BASE_URL}/api/weather/alerts/history?lat=${location.latitude}&lon=${location.longitude}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Alert history request failed for ${location.city} (${response.status})`);
  }
  const data: BackendAlert[] = await response.json();
  return data.map((raw, i) => {
    const cancelled = raw.messageType === 'Cancel';
    // Same end time the backend sorts by: a Cancel's `ends` is the
    // original planned end, so use when it was sent.
    const ended = (cancelled ? raw.sent : null) ?? raw.ends ?? raw.expires;
    return {
      id: raw.id ?? `${location.id}-history-${i}`,
      headline: raw.event ?? raw.headline ?? 'Weather alert',
      severity: toSeverity(raw.severity),
      dateRangeLabel: ended ? `${cancelled ? 'Cancelled' : 'Ended'} ${formatEnded(ended)}` : '',
      cancelled,
    };
  });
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

// Shapes returned by GET /api/weather/current (backend/.../model/
// WeatherResponse.java, CurrentWeather.java, ForecastPeriod.java). The
// backend converts to US units — °F, mph, inHg — even though the Java
// comments still say Celsius/km/h. Any field can be null.
interface BackendCurrentWeather {
  temperature: number | null;
  humidity: number | null;
  precipitationChance: number | null;
  windSpeed: number | null;
  windDirection: number | null; // degrees
  description: string | null;
  observationTime: string | null;
  pressure: number | null;
  dewPoint: number | null;
  uvIndex: number | null; // always null — NWS doesn't publish UV, so the app doesn't show it
}

interface BackendForecastPeriod {
  startTime: string | null;
  endTime: string | null;
  name: string | null; // daily only, e.g. 'Today', 'Thursday'
  temperature: number | null; // null on an evening "Tonight" daily card
  lowTemperature: number | null; // daily only: the following night's temperature
  temperatureUnit: string | null;
  precipitationChance: number | null;
  windSpeed: number | null; // null when NWS gives a range ("10 to 15 mph")
  windDirection: string | null; // compass, e.g. 'SW'
  description: string | null;
  icon: string | null;
}

interface BackendWeatherResponse {
  current: BackendCurrentWeather | null;
  stationId: string | null;
  stationDistanceKm: number | null;
  sunrise: string | null;
  sunset: string | null;
  hourlyForecast: BackendForecastPeriod[] | null; // next 24 hours
  dailyForecast: BackendForecastPeriod[] | null; // up to 7 days, each with its night's low
}

const NO_VALUE = '—';

// Matched against NWS shortForecast text, most dramatic first. Under 30%
// (NWS's "Slight Chance ..." wording) precipitation is ignored so the label
// shows the likely sky — otherwise a mostly clear hour reads as "Rain".
function toCondition(description: string | null, precipitationChance: number | null): WeatherCondition {
  const text = description?.toLowerCase() ?? '';
  if ((precipitationChance ?? 0) >= 30) {
    if (/thunder|t-storm/.test(text)) return 'storm';
    if (/snow|sleet|flurr|ice|freezing|blizzard/.test(text)) return 'snow';
    if (/rain|shower|drizzle/.test(text)) return 'rain';
  }
  if (/sunny|clear/.test(text) && !text.includes('partly sunny')) return 'sun';
  return 'cloud';
}

function toCompass(degrees: number | null): string {
  if (degrees === null) return '';
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];
}

// NWS times carry the location's own UTC offset ("...T15:00:00-05:00"), so
// reading the clock straight off the string shows the location's local time
// rather than the phone's.
function localClock(iso: string | null): { hour: number; minute: number } | null {
  const match = iso?.match(/T(\d{2}):(\d{2})/);
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

function to12Hour(hour: number): { h: number; suffix: string } {
  return { h: hour % 12 === 0 ? 12 : hour % 12, suffix: hour < 12 ? 'AM' : 'PM' };
}

function formatHourLabel(iso: string | null): string {
  const clock = localClock(iso);
  if (!clock) return NO_VALUE;
  const { h, suffix } = to12Hour(clock.hour);
  return `${h}${suffix}`;
}

function formatClockTime(iso: string | null): string {
  const clock = localClock(iso);
  if (!clock) return NO_VALUE;
  const { h, suffix } = to12Hour(clock.hour);
  return `${h}:${String(clock.minute).padStart(2, '0')} ${suffix}`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDayLabel(period: BackendForecastPeriod): string {
  if (period.name === 'Today' || period.name === 'This Afternoon') return 'Today';
  if (period.name === 'Tonight' || period.name === 'Overnight') return 'Tonight';
  const date = period.startTime?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!date) return period.name ?? NO_VALUE;
  const day = new Date(Date.UTC(Number(date[1]), Number(date[2]) - 1, Number(date[3])));
  return WEEKDAYS[day.getUTCDay()];
}

function formatWind(mph: number | null, direction: string): string {
  if (mph === null) return NO_VALUE;
  const rounded = Math.round(mph);
  return rounded === 0 ? 'Calm' : `${rounded} mph ${direction}`.trim();
}

function toLocationWeather(raw: BackendWeatherResponse, location: SavedLocation): LocationWeather {
  const current = raw.current;
  const hourlyRaw = raw.hourlyForecast ?? [];
  const dailyRaw = raw.dailyForecast ?? [];
  // The station observation can be missing fields; the first hourly
  // forecast period is the next-best "right now".
  const nextHour = hourlyRaw[0];

  const temperatureF = current?.temperature ?? nextHour?.temperature ?? null;
  if (temperatureF === null) {
    throw new Error(`No temperature for ${location.city}`);
  }
  const windDirection = current?.windDirection != null
    ? toCompass(current.windDirection)
    : nextHour?.windDirection ?? '';
  const windSpeedMph = current?.windSpeed ?? nextHour?.windSpeed ?? null;
  const precipitationChance = current?.precipitationChance ?? nextHour?.precipitationChance ?? 0;

  const stats: ConditionStat[] = [
    { label: 'Wind', value: formatWind(windSpeedMph, windDirection) },
    { label: 'Precip. chance', value: `${Math.round(precipitationChance)}%` },
    // The detail screen shows these in pairs (2 columns); keep Sunrise and
    // Sunset on the same row.
    { label: 'Humidity', value: current?.humidity != null ? `${Math.round(current.humidity)}%` : NO_VALUE },
    { label: 'Dew point', value: current?.dewPoint != null ? `${Math.round(current.dewPoint)}°F` : NO_VALUE },
    { label: 'Sunrise', value: formatClockTime(raw.sunrise) },
    { label: 'Sunset', value: formatClockTime(raw.sunset) },
    { label: 'Pressure', value: current?.pressure != null ? `${current.pressure.toFixed(2)} in` : NO_VALUE },
  ].filter(stat => stat.value !== NO_VALUE); // a tile with just "—" isn't worth showing

  // If a missing stat above them pushed Sunrise into the right column, move
  // the stat before Sunrise to after Sunset so the pair shares a row again.
  const sunrise = stats.findIndex(stat => stat.label === 'Sunrise');
  if (sunrise % 2 === 1 && stats[sunrise + 1]?.label === 'Sunset') {
    stats.splice(sunrise + 1, 0, ...stats.splice(sunrise - 1, 1));
  }

  const hourly: HourlyForecast[] = hourlyRaw
    .filter(period => period.temperature !== null)
    .map((period, i) => ({
      label: i === 0 ? 'Now' : formatHourLabel(period.startTime),
      // 'Now' matches the hero (the station reading) where it has one.
      temperatureF: Math.round(i === 0 ? temperatureF : period.temperature!),
      precipitationChance: Math.round(period.precipitationChance ?? 0),
      condition: toCondition(
        (i === 0 ? current?.description : null) ?? period.description,
        period.precipitationChance,
      ),
    }));

  const daily: DailyForecast[] = dailyRaw
    .filter(period => period.temperature !== null || period.lowTemperature !== null)
    .map(period => ({
      label: formatDayLabel(period),
      ...(period.temperature !== null ? { highF: Math.round(period.temperature) } : {}),
      ...(period.lowTemperature !== null ? { lowF: Math.round(period.lowTemperature) } : {}),
      precipitationChance: Math.round(period.precipitationChance ?? 0),
      condition: toCondition(period.description, period.precipitationChance),
    }));

  return {
    snapshot: {
      locationId: location.id,
      temperatureF: Math.round(temperatureF),
      precipitationChance: Math.round(precipitationChance),
      windSpeedMph: Math.round(windSpeedMph ?? 0),
      windDirection,
      shortForecast: current?.description ?? nextHour?.description ?? 'No description',
      fetchedAt: current?.observationTime ?? new Date().toISOString(),
      // The backend already skips observations older than 2 hours.
      isStale: false,
    },
    stats,
    hourly,
    daily,
  };
}

/** Current conditions plus hourly and 7-day forecasts for a location. */
export async function fetchWeather(location: SavedLocation): Promise<LocationWeather> {
  const url = `${BASE_URL}/api/weather/current?lat=${location.latitude}&lon=${location.longitude}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Weather request failed for ${location.city} (${response.status})`);
  }
  const data: BackendWeatherResponse = await response.json();
  return toLocationWeather(data, location);
}

export interface AllWeatherResult {
  /** Weather per location id; failed locations are left out. */
  weather: Record<string, LocationWeather>;
  failedCount: number;
}

/** Same partial-failure handling as fetchTopAlerts. */
export async function fetchAllWeather(locations: SavedLocation[]): Promise<AllWeatherResult> {
  const results = await Promise.allSettled(locations.map(fetchWeather));
  const weather: Record<string, LocationWeather> = {};
  let failedCount = 0;
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      failedCount++;
      console.warn(result.reason);
    } else {
      weather[locations[i].id] = result.value;
    }
  });
  return { weather, failedCount };
}
