import type { WeatherAlert } from '../types';
import { hasTime } from '../utils/alertTime';

// What an alert notification says about its alert, read from the push
// message the backend sends (NotificationService.sendWeatherAlertToDevice):
// data.locationId, data.alertId, data.event and data.ends. Messages sent
// before event and ends were added have only the title, "<event> - <city>".
//
// A phone that's off or out of signal can get a notification late, after
// its alert has ended. The backend now tells Firebase to drop it by then,
// but the app still checks, so an old warning never looks like a new one.

export interface AlertNotification {
  locationId: string | null;
  alertId?: string;
  event?: string;
  ends?: string; // ISO time the alert ends, when the NWS gave one
}

interface PushMessage {
  data?: Record<string, unknown>;
  notification?: { title?: string };
}

const text = (value: unknown) => (typeof value === 'string' && value.trim() !== '' ? value : undefined);

export function readAlertNotification(message: PushMessage | null | undefined): AlertNotification | null {
  if (!message) return null;
  const data = message.data ?? {};
  const alertId = text(data.alertId);
  // Only a real alert's title is "<event> - <city>"; a test message's isn't.
  const titleEvent = alertId ? text(message.notification?.title?.split(' - ')[0]) : undefined;
  return {
    locationId: text(data.locationId) ?? null,
    alertId,
    event: text(data.event) ?? titleEvent,
    ends: hasTime(text(data.ends)) ? text(data.ends) : undefined,
  };
}

/** True when the notification itself says its alert is already over. */
export function isPastEnd(notification: AlertNotification, now: Date = new Date()): boolean {
  return notification.ends !== undefined && new Date(notification.ends).getTime() <= now.getTime();
}

/**
 * Whether the notification's alert is gone from the location's active
 * alerts. NWS gives an updated or extended alert a new id, so an active
 * alert of the same kind counts as the same one still going. A message
 * that names no alert (a test send) is never called ended.
 */
export function alertHasEnded(notification: AlertNotification, active: WeatherAlert[]): boolean {
  const { alertId, event } = notification;
  if (!alertId && !event) return false;
  return !active.some(alert => alert.id === alertId || (event !== undefined && alert.headline === event));
}
