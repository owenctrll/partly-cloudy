const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/**
 * A moment in words relative to now: "7:45 PM" today, "tomorrow 6:00 AM",
 * "yesterday 9:00 PM", "Fri 6:00 AM" within the week, or with the date
 * beyond that. In the phone's time zone, like the rest of the app's times.
 */
export function describeWhen(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((startOfDay(date) - startOfDay(now)) / DAY_MS);
  if (days === 0) return time;
  if (days === 1) return `tomorrow ${time}`;
  if (days === -1) return `yesterday ${time}`;
  if (Math.abs(days) < 7) return `${date.toLocaleDateString([], { weekday: 'short' })} ${time}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

/**
 * When the hazard ends: the alert's `ends`, or its `expires` when the NWS
 * gives no end. `expires` alone can be well before the hazard is over: a
 * Flood Watch for Friday can expire Thursday night, when an update is due.
 */
export function alertEnds(alert: { ends?: string; expires: string }): string {
  return alert.ends || alert.expires;
}

/** When an alert ends: "until 7:45 PM", "until tomorrow 6:00 AM". */
export function formatUntil(iso: string, now: Date = new Date()): string {
  return `until ${describeWhen(iso, now)}`;
}

/**
 * How long an alert has left, in words ("38 minutes left", "5 hours left"),
 * and how far through it we are (0 to 1), for the time-left bar.
 */
export function timeLeft(effective: string, expires: string, now: Date = new Date()): { text: string; fraction: number } {
  const start = new Date(effective).getTime();
  const end = new Date(expires).getTime();
  const left = end - now.getTime();
  const fraction = end > start ? Math.min(1, Math.max(0, (now.getTime() - start) / (end - start))) : 1;
  if (left <= 60 * 1000) return { text: 'Ending now', fraction };
  const minutes = Math.round(left / 60000);
  if (minutes < 60) return { text: `${minutes} minute${minutes === 1 ? '' : 's'} left`, fraction };
  const hours = Math.round(left / HOUR_MS);
  if (hours < 48) return { text: `${hours} hour${hours === 1 ? '' : 's'} left`, fraction };
  return { text: `${Math.round(left / DAY_MS)} days left`, fraction };
}
