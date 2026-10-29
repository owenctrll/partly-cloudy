const DAY_MS = 24 * 60 * 60 * 1000;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/**
 * When an alert ends, in words: "until 7:45 PM" today, "until tomorrow
 * 6:00 AM", "until Fri 6:00 AM" later this week, or with the date after
 * that. In the phone's time zone, like the rest of the app's times.
 */
export function formatUntil(iso: string, now: Date = new Date()): string {
  const end = new Date(iso);
  const time = end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((startOfDay(end) - startOfDay(now)) / DAY_MS);
  if (days <= 0) return `until ${time}`;
  if (days === 1) return `until tomorrow ${time}`;
  if (days < 7) return `until ${end.toLocaleDateString([], { weekday: 'short' })} ${time}`;
  return `until ${end.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}
