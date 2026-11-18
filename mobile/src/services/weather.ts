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
import { cleanInstruction, parseAlertDescription, sentenceCaseLabel, splitWatchCoverage } from '../utils/alertText';
import { API_BASE_URL as BASE_URL } from '../constants/api';
import { fetchWithTimeout } from './http';
import { compareAlerts } from '../utils/alertLevel';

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
  const { description, coverage } = splitWatchCoverage(raw.description ?? '');
  return {
    id: raw.id ?? `${locationId}-alert-${index}`,
    locationId,
    severity: toSeverity(raw.severity),
    // NWS's own headline is "<event> issued <date> by <office>" — too dense
    // for a title, so the short event name ("Air Quality Alert") is used.
    headline: raw.event ?? raw.headline ?? 'Weather alert',
    sections: parseAlertDescription(description),
    ...(coverage ? { coverage } : {}),
    ...(raw.instruction ? { instruction: cleanInstruction(raw.instruction) } : {}),
    effective: raw.effective ?? '',
    expires: raw.expires ?? '',
    ends: raw.ends ?? undefined,
  };
}

/** All active alerts for a location, most urgent first (see compareAlerts). */
export async function fetchActiveAlerts(location: SavedLocation): Promise<WeatherAlert[]> {
  const url = `${BASE_URL}/api/weather/alerts?lat=${location.latitude}&lon=${location.longitude}`;
  const response = await fetchWithTimeout(url);
  if (!response.ok) {
    throw new Error(`Alerts request failed for ${location.city} (${response.status})`);
  }
  const data: BackendAlert[] = await response.json();
  return data
    .map((raw, i) => toAlert(raw, location.id, i))
    .sort(compareAlerts);
}

/**
 * Alerts for a location that ended in about the last 7 days (all NWS keeps),
 * newest first. The backend already merges updates of the same alert.
 */
export async function fetchAlertHistory(location: SavedLocation): Promise<AlertHistoryEntry[]> {
  const url = `${BASE_URL}/api/weather/alerts/history?lat=${location.latitude}&lon=${location.longitude}`;
  const response = await fetchWithTimeout(url);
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
      startedAt: raw.effective ?? undefined,
      endedAt: ended ?? undefined,
      cancelled,
    };
  });
}

export interface TopAlertsResult {
  /** The single most severe active alert per location id. */
  alerts: Record<string, WeatherAlert>;
  /** Every active alert per location id, most urgent first. */
  allAlerts: Record<string, WeatherAlert[]>;
  /** How many locations' requests failed (backend down, NWS error, ...). */
  failedCount: number;
  failedIds: string[];
}

/**
 * For a repeat load: a place that failed this time keeps what it last showed,
 * so a brief network problem can't wipe its weather or hide an active warning.
 * Callers still report the failure.
 */
export function keepWhereFailed<T>(
  previous: Record<string, T>,
  next: Record<string, T>,
  failedIds: string[],
): Record<string, T> {
  const merged = { ...next };
  failedIds.forEach(id => {
    if (id in previous) merged[id] = previous[id];
  });
  return merged;
}

/**
 * Locations with no alerts — or whose request failed — are left out of
 * `alerts`, so one bad request doesn't blank the whole dashboard. Callers
 * should use `failedCount` so a failure isn't mistaken for "all clear".
 */
export async function fetchTopAlerts(locations: SavedLocation[]): Promise<TopAlertsResult> {
  const results = await Promise.allSettled(locations.map(fetchActiveAlerts));
  const alerts: Record<string, WeatherAlert> = {};
  const allAlerts: Record<string, WeatherAlert[]> = {};
  const failedIds: string[] = [];
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      failedIds.push(locations[i].id);
      console.warn(result.reason);
    } else if (result.value.length > 0) {
      alerts[locations[i].id] = result.value[0];
      allAlerts[locations[i].id] = result.value;
    }
  });
  return { alerts, allAlerts, failedCount: failedIds.length, failedIds };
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

// Under 30% (NWS's "Slight Chance ..." wording) precipitation is ignored so
// the icon shows the likely sky — otherwise a mostly clear hour shows rain.
const MIN_PRECIP_CHANCE = 30;

type Sky = 'clear' | 'partly-cloudy' | 'cloudy' | 'overcast' | 'fog' | 'haze' | 'smoke';
type Precip = 'thunderstorms' | 'sleet' | 'snow' | 'rain';

// NWS icon codes (https://api.weather.gov/icons), grouped by what they show.
// NWS has no drizzle or hail codes; those come from the text.
const NWS_SKY: Record<string, Sky> = {
  skc: 'clear', few: 'clear', hot: 'clear', cold: 'clear', wind_skc: 'clear', wind_few: 'clear',
  sct: 'partly-cloudy', wind_sct: 'partly-cloudy',
  bkn: 'cloudy', wind_bkn: 'cloudy',
  ovc: 'overcast', wind_ovc: 'overcast',
  fog: 'fog', haze: 'haze', dust: 'haze', smoke: 'smoke',
};
// Sleet stands in for any wintry mix: ice pellets, freezing rain, and rain
// with snow.
const NWS_PRECIP: Record<string, Precip> = {
  tsra: 'thunderstorms', tsra_sct: 'thunderstorms', tsra_hi: 'thunderstorms',
  tornado: 'thunderstorms', hurricane: 'thunderstorms', tropical_storm: 'thunderstorms',
  sleet: 'sleet', fzra: 'sleet',
  rain_snow: 'sleet', rain_sleet: 'sleet', snow_sleet: 'sleet', rain_fzra: 'sleet', snow_fzra: 'sleet',
  snow: 'snow', blizzard: 'snow',
  rain: 'rain', rain_showers: 'rain', rain_showers_hi: 'rain',
};
const PRECIP_RANK: Precip[] = ['thunderstorms', 'sleet', 'snow', 'rain'];

function withTimeOfDay(sky: Sky, isDaytime: boolean): WeatherCondition {
  if (sky === 'clear' || sky === 'partly-cloudy') return `${sky}-${isDaytime ? 'day' : 'night'}`;
  return sky;
}

// A forecast period's icon URL carries day/night and one or two codes with
// precipitation chances, e.g. ".../icons/land/day/bkn/tsra_hi,90?size=small"
// for "Partly Sunny then Showers And Thunderstorms Likely". Likely
// precipitation wins over the sky; otherwise the first sky code is shown.
export function conditionFromNwsIcon(icon: string | null): WeatherCondition | null {
  const match = icon?.match(/\/icons\/land\/(day|night)\/([^?]+)/);
  if (!match) return null;
  const isDaytime = match[1] === 'day';
  const parts = match[2].split('/').map(part => {
    const [code, chance] = part.split(',');
    return { code, chance: chance === undefined ? 100 : Number(chance) };
  });
  const likely = parts
    .filter(part => NWS_PRECIP[part.code] && part.chance >= MIN_PRECIP_CHANCE)
    .map(part => NWS_PRECIP[part.code]);
  const precip = PRECIP_RANK.find(kind => likely.includes(kind));
  if (precip) return precip;
  const sky = parts.map(part => NWS_SKY[part.code]).find(Boolean);
  // Only unlikely precipitation (e.g. "Slight Chance Showers"): mostly fair.
  return withTimeOfDay(sky ?? 'partly-cloudy', isDaytime);
}

// For station observations ("Light Rain and Fog/Mist", "Mostly Cloudy"),
// which have text but no icon code, and for forecast periods missing one.
export function conditionFromText(
  description: string | null,
  isDaytime: boolean,
  precipitationChance: number | null = null,
): WeatherCondition {
  const text = description?.toLowerCase() ?? '';
  if (precipitationChance === null || precipitationChance >= MIN_PRECIP_CHANCE) {
    if (/thunder|t-storm/.test(text)) return 'thunderstorms';
    if (text.includes('hail')) return 'hail';
    if (/sleet|freezing|ice pellets|wintry mix|rain and snow|snow and rain/.test(text)) return 'sleet';
    if (/snow|flurr|ice|blizzard/.test(text)) return 'snow';
    if (/rain|shower/.test(text)) return 'rain';
    if (text.includes('drizzle')) return 'drizzle';
  }
  if (text.includes('smoke')) return 'smoke';
  if (/haze|dust/.test(text)) return 'haze';
  if (/fog|mist/.test(text)) return 'fog';
  if (text.includes('overcast')) return 'overcast';
  if (/partly|mostly sunny|mostly clear/.test(text)) return withTimeOfDay('partly-cloudy', isDaytime);
  if (text.includes('cloudy')) return 'cloudy';
  if (/clear|sunny|fair/.test(text)) return withTimeOfDay('clear', isDaytime);
  return 'cloudy';
}

function minutesOfDay(iso: string | null): number | null {
  const clock = localClock(iso);
  return clock ? clock.hour * 60 + clock.minute : null;
}

// The UTC offset an NWS time was written in, in minutes ("-05:00" → -300).
function utcOffsetMinutes(iso: string | null): number | null {
  const match = iso?.match(/([+-])(\d{2}):(\d{2})$/);
  if (!match) return null;
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]));
}

// Compares clock times of day, so sunrise/sunset from the day before still
// give the right answer. Station observation times are in UTC, so `at` is
// moved to the location's own offset (taken from sunrise) first.
export function isDaytimeAt(at: string | null, sunrise: string | null, sunset: string | null): boolean {
  const rise = minutesOfDay(sunrise);
  const set = minutesOfDay(sunset);
  const offset = utcOffsetMinutes(sunrise);
  const instant = at ? Date.parse(at) : NaN;
  if (rise === null || set === null || offset === null || Number.isNaN(instant)) return true;
  const now = (((Math.floor(instant / 60000) + offset) % 1440) + 1440) % 1440;
  return now >= rise && now < set;
}

export function periodCondition(
  period: Pick<BackendForecastPeriod, 'description' | 'icon' | 'precipitationChance'>,
): WeatherCondition {
  const isDaytime = !period.icon?.includes('/night/');
  const fromIcon = conditionFromNwsIcon(period.icon);
  // NWS draws drizzle and hail with its rain icon; only the text says which.
  // The icon has already decided precipitation is likely, so the text is
  // read without the period's chance, which can be lower than the icon's.
  if (fromIcon === 'rain') {
    const kind = conditionFromText(period.description, isDaytime);
    if (kind === 'drizzle' || kind === 'hail') return kind;
  }
  return fromIcon ?? conditionFromText(period.description, isDaytime, period.precipitationChance);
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
  return `${h} ${suffix}`;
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
  // The hero, dashboard card and the "Now" hour all show this one, so they
  // always match. The station's own description wins over the forecast's.
  const currentCondition = current?.description
    ? conditionFromText(
        current.description,
        isDaytimeAt(current.observationTime ?? nextHour?.startTime ?? null, raw.sunrise, raw.sunset),
      )
    : nextHour
      ? periodCondition(nextHour)
      : 'cloudy';
  const windDirection = current?.windDirection != null
    ? toCompass(current.windDirection)
    : nextHour?.windDirection ?? '';
  const windSpeedMph = current?.windSpeed ?? nextHour?.windSpeed ?? null;
  const precipitationChance = current?.precipitationChance ?? nextHour?.precipitationChance ?? 0;

  const allStats: ConditionStat[] = [
    { label: 'Wind', value: formatWind(windSpeedMph, windDirection), icon: 'wind' },
    { label: 'Precip. chance', value: `${Math.round(precipitationChance)}%`, icon: 'raindrop' },
    { label: 'Humidity', value: current?.humidity != null ? `${Math.round(current.humidity)}%` : NO_VALUE, icon: 'humidity' },
    { label: 'Dew point', value: current?.dewPoint != null ? `${Math.round(current.dewPoint)}°F` : NO_VALUE, icon: 'thermometer-raindrop' },
    { label: 'Sunrise', value: formatClockTime(raw.sunrise), icon: 'sunrise' },
    { label: 'Sunset', value: formatClockTime(raw.sunset), icon: 'sunset' },
    { label: 'Pressure', value: current?.pressure != null ? `${current.pressure.toFixed(2)} in` : NO_VALUE, icon: 'barometer' },
  ];
  // A detail with just "—" isn't worth showing; WeatherDetailsCard lays out
  // whichever are left.
  const stats = allStats.filter(stat => stat.value !== NO_VALUE);

  const hourlyPeriods = hourlyRaw.filter(period => period.temperature !== null);
  // NWS times are written in the location's own offset, so the date at the
  // start of the string is the location's date.
  const firstDate = hourlyPeriods[0]?.startTime?.slice(0, 10);
  const hourly: HourlyForecast[] = hourlyPeriods.map((period, i) => {
    const isDaytime = isDaytimeAt(period.startTime, raw.sunrise, raw.sunset);
    const day = period.startTime?.slice(0, 10) !== firstDate ? 'Tomorrow' : isDaytime ? 'Today' : 'Tonight';
    return {
      label: i === 0 ? 'Now' : formatHourLabel(period.startTime),
      when: i === 0 ? 'Now' : `${day}, ${formatHourLabel(period.startTime)}`,
      isDaytime,
      // 'Now' matches the hero (the station reading) where it has one.
      temperatureF: Math.round(i === 0 ? temperatureF : period.temperature!),
      precipitationChance: Math.round(period.precipitationChance ?? 0),
      condition: i === 0 ? currentCondition : periodCondition(period),
    };
  });

  const daily: DailyForecast[] = dailyRaw
    .filter(period => period.temperature !== null || period.lowTemperature !== null)
    .map(period => ({
      label: formatDayLabel(period),
      // NWS short forecasts are in title case ("Chance Showers And
      // Thunderstorms"); the app shows them in sentence case.
      shortForecast: sentenceCaseLabel(period.description ?? ''),
      ...(period.temperature !== null ? { highF: Math.round(period.temperature) } : {}),
      ...(period.lowTemperature !== null ? { lowF: Math.round(period.lowTemperature) } : {}),
      precipitationChance: Math.round(period.precipitationChance ?? 0),
      condition: periodCondition(period),
    }));

  return {
    snapshot: {
      locationId: location.id,
      temperatureF: Math.round(temperatureF),
      precipitationChance: Math.round(precipitationChance),
      windSpeedMph: Math.round(windSpeedMph ?? 0),
      windDirection,
      shortForecast: current?.description ?? nextHour?.description ?? 'No description',
      condition: currentCondition,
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
  const response = await fetchWithTimeout(url);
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
  failedIds: string[];
}

/** Same partial-failure handling as fetchTopAlerts. */
export async function fetchAllWeather(locations: SavedLocation[]): Promise<AllWeatherResult> {
  const results = await Promise.allSettled(locations.map(fetchWeather));
  const weather: Record<string, LocationWeather> = {};
  const failedIds: string[] = [];
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      failedIds.push(locations[i].id);
      console.warn(result.reason);
    } else {
      weather[locations[i].id] = result.value;
    }
  });
  return { weather, failedCount: failedIds.length, failedIds };
}
