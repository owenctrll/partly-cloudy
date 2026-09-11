import { AlertSeverity } from '../types';

const SEVERITY_RANK: Record<AlertSeverity, number> = {
  extreme: 0,
  severe: 1,
  moderate: 2,
  minor: 3,
};

/** Undefined (no active alert) always sorts last. */
export function severityRank(severity?: AlertSeverity): number {
  if (!severity) return 99;
  return SEVERITY_RANK[severity];
}
