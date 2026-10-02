import {
    WeatherAlert,
    HourlyForecast,
    DailyForecast,
    ConditionStat,
    AlertHistoryEntry,
} from '../types';

// MOCK DATA — Sprint 1 only, matches the Stillwater, OK scenario already used
// in dashboardMockData.ts. Delete/replace once real NWS calls are wired.

export const MOCK_DETAIL_ALERT: WeatherAlert = {
    id: 'alert-1',
    locationId: 'loc-1',
    severity: 'extreme',
    headline: 'Tornado warning',
    description:
        'A tornado warning is in effect for this area. Take shelter immediately in a sturdy building, away from windows.',
    effective: new Date().toISOString(),
    expires: new Date(Date.now() + 3600_000).toISOString(),
};

export const MOCK_CONDITION_STATS: ConditionStat[] = [
    { label: 'Wind', value: '22 mph SW' },
    { label: 'Precip. chance', value: '70%' },
    { label: 'Humidity', value: '64%' },
    { label: 'Pressure', value: '29.82 in' },
    { label: 'Dew point', value: '68°F' },
    { label: 'UV index', value: '6 · High' },
    { label: 'Sunrise', value: '6:42 AM' },
    { label: 'Sunset', value: '7:58 PM' },
];

export const MOCK_HOURLY_FORECAST: HourlyForecast[] = [
    { label: 'Now', temperatureF: 78, precipitationChance: 70, condition: 'storm' },
    { label: '3PM', temperatureF: 76, precipitationChance: 65, condition: 'storm' },
    { label: '6PM', temperatureF: 73, precipitationChance: 40, condition: 'rain' },
    { label: '9PM', temperatureF: 70, precipitationChance: 20, condition: 'cloud' },
    { label: '12AM', temperatureF: 68, precipitationChance: 10, condition: 'cloud' },
    { label: '3AM', temperatureF: 66, precipitationChance: 5, condition: 'cloud' },
    { label: '6AM', temperatureF: 65, precipitationChance: 0, condition: 'sun' },
    { label: '9AM', temperatureF: 70, precipitationChance: 0, condition: 'sun' },
];

// 7 days — NWS's actual forecast range. Do not extend to 10 without
// checking the API first (this was wrong once already, see Sprint 1 notes).
export const MOCK_DAILY_FORECAST: DailyForecast[] = [
    { label: 'Today', highF: 82, lowF: 68, precipitationChance: 70, condition: 'storm' },
    { label: 'Tue', highF: 79, lowF: 64, precipitationChance: 45, condition: 'rain' },
    { label: 'Wed', highF: 75, lowF: 60, precipitationChance: 20, condition: 'cloud' },
    { label: 'Thu', highF: 80, lowF: 62, precipitationChance: 5, condition: 'sun' },
    { label: 'Fri', highF: 83, lowF: 65, precipitationChance: 0, condition: 'sun' },
    { label: 'Sat', highF: 81, lowF: 63, precipitationChance: 15, condition: 'cloud' },
    { label: 'Sun', highF: 77, lowF: 61, precipitationChance: 35, condition: 'rain' },
];

export const MOCK_ALERT_HISTORY: AlertHistoryEntry[] = [
    {
        id: 'hist-1',
        headline: 'Severe thunderstorm warning',
        severity: 'severe',
        dateRangeLabel: 'Expired Sep 15 — 6:40 PM',
    },
    {
        id: 'hist-2',
        headline: 'Flash flood watch',
        severity: 'moderate',
        dateRangeLabel: 'Expired Sep 12 — 11:00 AM',
    },
];