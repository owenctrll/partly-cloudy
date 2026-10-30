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
  return hasTime(iso) ? `until ${describeWhen(iso, now)}` : 'no end time given';
}

/**
 * Whether the backend gave a usable time. It sends '' when the NWS leaves
 * a time out, which would otherwise show as "Invalid Date".
 */
export function hasTime(iso: string | undefined): iso is string {
  return !!iso && !Number.isNaN(new Date(iso).getTime());
}

/**
 * How long an alert has left, in words ("38 minutes left", "5 hours left"),
 * and how far through it we are (0 to 1), for the time-left bar.
 */
export function timeLeft(effective: string, expires: string, now: Date = new Date()): { text: string; fraction: number } {
  const start = new Date(effective).getTime();
  const end = new Date(expires).getTime();
  if (Number.isNaN(end)) return { text: 'No end time given', fraction: 0 };
  const left = end - now.getTime();
  const fraction = end > start ? Math.min(1, Math.max(0, (now.getTime() - start) / (end - start))) : 1;
  if (left <= 60 * 1000) return { text: 'Ending now', fraction };
  const minutes = Math.round(left / 60000);
  if (minutes < 60) return { text: `${minutes} minute${minutes === 1 ? '' : 's'} left`, fraction };
  const hours = Math.round(left / HOUR_MS);
  if (hours < 48) return { text: `${hours} hour${hours === 1 ? '' : 's'} left`, fraction };
  return { text: `${Math.round(left / DAY_MS)} days left`, fraction };
}

/**
 * A past alert's span in words: "Mon 10:00 AM to 7:00 PM" within a day,
 * "yesterday 9:00 PM to today 6:00 AM" across days, or "Ended Oct 23, 6:30
 * PM" when the start isn't known.
 */
export function formatRange(start: string | undefined, end: string, now: Date = new Date()): string {
  if (!start) return `Ended ${describeWhen(end, now)}`;
  // Cancelled the moment it took effect: one time, not "6:43 AM to 6:43 AM".
  if (Math.abs(new Date(end).getTime() - new Date(start).getTime()) < 60 * 1000) return describeWhen(start, now);
  const sameDay = startOfDay(new Date(start)) === startOfDay(new Date(end));
  const endTime = new Date(end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  // describeWhen gives a bare time for today, so a span that started on
  // another day says "today" for its end.
  const endsToday = startOfDay(new Date(end)) === startOfDay(now);
  const endText = sameDay ? endTime : endsToday ? `today ${endTime}` : describeWhen(end, now);
  return `${describeWhen(start, now)} to ${endText}`;
}
