import { alertHasEnded, isPastEnd, readAlertNotification } from '../src/notifications/alertNotification';
import type { WeatherAlert } from '../src/types';

const active = (id: string, headline: string) => ({ id, headline }) as WeatherAlert;

describe('reading an alert notification', () => {
  test('takes everything from the data the backend sends', () => {
    expect(
      readAlertNotification({
        notification: { title: 'Severe Thunderstorm Warning - Los Angeles' },
        data: { locationId: 'la', alertId: 'a1', event: 'Severe Thunderstorm Warning', ends: '2026-11-19T17:45:00Z' },
      }),
    ).toEqual({ locationId: 'la', alertId: 'a1', event: 'Severe Thunderstorm Warning', ends: '2026-11-19T17:45:00Z' });
  });

  test('falls back to the title for the event, but only for a real alert', () => {
    expect(readAlertNotification({ notification: { title: 'Flood Watch - Austin' }, data: { alertId: 'a1' } })?.event).toBe('Flood Watch');
    expect(readAlertNotification({ notification: { title: 'Test Alert for Austin' }, data: {} })?.event).toBeUndefined();
  });

  test('drops an end time it can’t read', () => {
    expect(readAlertNotification({ data: { ends: 'soon' } })?.ends).toBeUndefined();
  });
});

describe('whether the alert is over', () => {
  const now = new Date('2026-11-20T18:27:00Z');

  test('past its end time', () => {
    expect(isPastEnd({ locationId: 'la', ends: '2026-11-19T17:45:00Z' }, now)).toBe(true);
    expect(isPastEnd({ locationId: 'la', ends: '2026-11-20T19:00:00Z' }, now)).toBe(false);
    expect(isPastEnd({ locationId: 'la' }, now)).toBe(false);
  });

  test('gone from the active alerts, unless reissued as the same kind', () => {
    const notification = { locationId: 'la', alertId: 'a1', event: 'Severe Thunderstorm Warning' };
    expect(alertHasEnded(notification, [])).toBe(true);
    expect(alertHasEnded(notification, [active('other', 'Wind Advisory')])).toBe(true);
    expect(alertHasEnded(notification, [active('a1', 'Severe Thunderstorm Warning')])).toBe(false);
    expect(alertHasEnded(notification, [active('a2', 'Severe Thunderstorm Warning')])).toBe(false);
  });

  test('never for a message that names no alert', () => {
    expect(alertHasEnded({ locationId: 'la' }, [])).toBe(false);
  });
});
