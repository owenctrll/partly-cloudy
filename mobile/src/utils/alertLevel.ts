import type { WeatherAlert } from '../types';
import { severityRank } from './severity';

// What an alert asks of people, in the NWS's own plain words. The level
// comes from the kind of alert (its event name, which the app shows as the
// headline), not from its severity: a Tornado Watch can be "severe" and
// still only mean "be prepared".
export type AlertLevel = 'act' | 'prepare' | 'aware';

export const ALERT_LEVELS: Record<AlertLevel, { label: string; meaning: string }> = {
  act: { label: 'Take action', meaning: 'A warning. The danger is happening now or about to. Act on it.' },
  prepare: { label: 'Be prepared', meaning: 'A watch. Conditions could turn dangerous. Have a plan ready.' },
  aware: { label: 'Be aware', meaning: 'An advisory or statement. Less serious, but it could get in the way.' },
};

/**
 * Warnings and emergencies (Tornado Emergency, Civil Emergency Message) are
 * "Take action", watches are "Be prepared", and everything else (advisories,
 * statements, outlooks, Air Quality Alert) is "Be aware".
 */
export function alertLevel(event: string): AlertLevel {
  const name = event.toLowerCase();
  if (/\b(warning|emergency)\b/.test(name)) return 'act';
  if (/\bwatch\b/.test(name)) return 'prepare';
  return 'aware';
}

// An alert's color comes from its level too, so a watch never looks like a
// warning. NWS rates a Tornado Watch "Extreme", the same as a Tornado Warning,
// but only one of them means take shelter now. These name colors in the theme.
const LEVEL_COLOR = { act: 'extreme', prepare: 'severe', aware: 'moderate' } as const;

export function alertColorKey(event: string) {
  return LEVEL_COLOR[alertLevel(event)];
}

const LEVEL_RANK: Record<AlertLevel, number> = { act: 0, prepare: 1, aware: 2 };

/** Whether an alert at `level` gets a notification when the user chose `notifyFor`. */
export function notifiesFor(level: AlertLevel, notifyFor: AlertLevel): boolean {
  return LEVEL_RANK[level] <= LEVEL_RANK[notifyFor];
}

/** Most urgent first: by level, then by the NWS severity within a level. */
export function compareAlerts(
  a: Pick<WeatherAlert, 'headline' | 'severity'>,
  b: Pick<WeatherAlert, 'headline' | 'severity'>,
): number {
  return (
    LEVEL_RANK[alertLevel(a.headline)] - LEVEL_RANK[alertLevel(b.headline)] ||
    severityRank(a.severity) - severityRank(b.severity)
  );
}
