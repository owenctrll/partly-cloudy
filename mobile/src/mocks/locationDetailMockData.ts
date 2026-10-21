import { AlertHistoryEntry } from '../types';

// MOCK DATA — alert history for the detail screen, the Stillwater, OK
// scenario. Weather is live now; replace this once the backend keeps past
// alerts.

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
