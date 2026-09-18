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
  fetchedAt: string;
  isStale: boolean;
}

export type AlertSeverity = 'extreme' | 'severe' | 'moderate' | 'minor';

export interface WeatherAlert {
  id: string;
  locationId: string;
  severity: AlertSeverity;
  headline: string;
  description: string;
  effective: string;
  expires: string;
}
