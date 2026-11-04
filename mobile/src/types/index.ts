import type { AlertLevel } from '../utils/alertLevel';

// Domain types derived from SRS §3.1. Shapes are my best guess pending
// confirmation against whatever the Spring Boot backend actually returns.

export type NotificationChannel = 'push' | 'email';

export interface SavedLocation {
  id: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  nwsGridId?: string;
  nwsGridX?: number;
  nwsGridY?: number;
  notificationsEnabled: boolean;
}

export interface WeatherSnapshot {
  locationId: string;
  temperatureF: number;
  precipitationChance: number;
  windSpeedMph: number;
  windDirection: string;
  shortForecast: string;
  condition: WeatherCondition;
  fetchedAt: string;
  isStale: boolean;
}

export type AlertSeverity = 'extreme' | 'severe' | 'moderate' | 'minor';

// What the user wants to be notified about. Saved on-device for now
// (settings/NotificationSettingsContext.tsx) — no backend endpoint yet.
export interface NotificationSettings {
  enabled: boolean; // master switch; off means nothing below applies
  // The least urgent alert level to notify for, e.g. 'prepare' means
  // warnings and watches but not advisories.
  notifyFor: AlertLevel;
  channels: Record<NotificationChannel, boolean>;
  // Per-location choices keyed by SavedLocation.id. A location with no
  // entry falls back to its own notificationsEnabled.
  locations: Record<string, boolean>;
  favorites: string[]; // Favorite locations, by SavedLocation.id, for the dashboard and map
  favoritesOnly: boolean; // If true, only favorite locations are given notifications
}

// One chunk of an NWS alert description, e.g. label 'WHAT' + text, or a
// label with a list of items. Unlabeled sections are plain paragraphs.
// Built by utils/alertText.ts.
export interface AlertSection {
  label?: string;
  text?: string;
  items?: string[];
}

// The places a watch covers, taken out of its description because the list
// can run past 100 names. Built by splitWatchCoverage in utils/alertText.ts.
export interface AlertCoverage {
  summary: string; // "Covers 47 counties in Oklahoma and Texas"
  groups: { label: string; names: string[] }[]; // "Central Oklahoma": its counties
  cities: string[];
}

export interface WeatherAlert {
  id: string;
  locationId: string;
  severity: AlertSeverity;
  headline: string;
  sections: AlertSection[];
  coverage?: AlertCoverage;
  instruction?: string; // NWS "what to do", when the alert has one
  effective: string;
  // When this message expires, often because an update is due. Not when
  // the hazard ends; use alertEnds() for that.
  expires: string;
  // When the hazard ends, when the NWS gives one.
  ends?: string;
}

// Named after the Meteocons icon files (src/assets/meteocons), so a
// condition is also its icon's file name.
export type WeatherCondition =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloudy'
  | 'overcast'
  | 'drizzle'
  | 'rain'
  | 'thunderstorms'
  | 'hail'
  | 'sleet'
  | 'snow'
  | 'fog'
  | 'haze'
  | 'smoke';

// The detail screen's stat tiles, also named after their Meteocons icons.
export type StatIcon =
  | 'wind'
  | 'raindrop'
  | 'humidity'
  | 'thermometer-raindrop'
  | 'sunrise'
  | 'sunset'
  | 'barometer'
  // Arrows pointing the way the wind blows (wind-direction-n points north).
  | 'wind-direction-n'
  | 'wind-direction-ne'
  | 'wind-direction-e'
  | 'wind-direction-se'
  | 'wind-direction-s'
  | 'wind-direction-sw'
  | 'wind-direction-w'
  | 'wind-direction-nw';

export interface HourlyForecast {
  label: string; // e.g. 'Now', '3PM'
  // The hour in words, with which day it falls on, since the 24 hours cross
  // midnight: 'Now', 'Today, 3 PM', 'Tonight, 9 PM', 'Tomorrow, 2 AM'.
  when: string;
  isDaytime: boolean; // between sunrise and sunset at the location
  temperatureF: number;
  precipitationChance: number;
  condition: WeatherCondition;
}

export interface DailyForecast {
  label: string; // e.g. 'Today', 'Tue'
  shortForecast: string; // the NWS's few words, in sentence case: 'Partly sunny'
  highF?: number; // missing on an evening "Tonight" card, which has only a low
  lowF?: number;
  precipitationChance: number;
  condition: WeatherCondition;
}

export interface ConditionStat {
  label: string; // e.g. 'Humidity', 'Dew point'
  value: string; // pre-formatted display string, e.g. '64%'
  icon: StatIcon;
}

export interface AlertHistoryEntry {
  id: string;
  headline: string;
  severity: AlertSeverity;
  startedAt?: string; // when it took effect
  endedAt?: string; // when it ended, or for a cancelled one, when it was cancelled
  cancelled: boolean; // NWS cancelled it before its planned end
}

// Everything the dashboard card and detail screen show for one location,
// built from GET /api/weather/current by services/weather.ts.
export interface LocationWeather {
  snapshot: WeatherSnapshot;
  stats: ConditionStat[];
  hourly: HourlyForecast[];
  daily: DailyForecast[];
}

// The Forecaster's Take: Gemini's plain-language summary of the NWS Area
// Forecast Discussion for the location's forecast office. Planned to come
// from GET /api/weather/discussion?lat=&lon= (not built yet).
export type ForecastConfidence = 'high' | 'medium' | 'low';

export interface ForecastersTake {
  headline: string;
  confidence: ForecastConfidence;
  confidenceReason: string; // why the forecasters are that sure, e.g. 'Models agree on the timing'
  keyPoints: string[]; // 2–4
  whatCouldChange: string;
  office: string; // the forecast office, e.g. 'Norman, OK'
  issuedAt: string; // ISO time NWS issued the discussion
}
