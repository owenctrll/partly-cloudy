import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { loadJSON, saveJSON, STORAGE_KEYS } from '../services/storage';
import { AlertSeverity, NotificationChannel, NotificationSettings, SavedLocation } from '../types';
import type { AlertLevel } from '../utils/alertLevel';

// Notification preferences, saved on this device. Nothing sends
// notifications yet and the backend has no preferences endpoint, so for now
// this only records what the user chose. Move to Firestore once that exists.

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  notifyFor: 'prepare',
  channels: { push: true, email: false },
  locations: {},
};

interface NotificationSettingsContextValue {
  settings: NotificationSettings;
  setEnabled: (enabled: boolean) => void;
  setNotifyFor: (level: AlertLevel) => void;
  setChannel: (channel: NotificationChannel, enabled: boolean) => void;
  setLocationEnabled: (locationId: string, enabled: boolean) => void;
  isLocationEnabled: (location: SavedLocation) => boolean;
}

// Before alert levels, the setting was a minimum NWS severity. Severity
// doesn't map exactly onto levels, so this keeps roughly the same amount of
// notifications: Extreme was mostly warnings, Severe added watches.
const NOTIFY_FOR_FROM_SEVERITY: Record<AlertSeverity, AlertLevel> = {
  extreme: 'act',
  severe: 'prepare',
  moderate: 'aware',
  minor: 'aware',
};

type StoredSettings = Partial<NotificationSettings> & { minimumSeverity?: AlertSeverity };

/** Settings as saved on the phone, merged over the defaults and moved to the current shape. */
export function readStoredSettings(stored: StoredSettings): NotificationSettings {
  // Settings added in later versions still get their default.
  const { minimumSeverity, ...rest } = stored;
  return {
    ...DEFAULT_NOTIFICATION_SETTINGS,
    ...(minimumSeverity && NOTIFY_FOR_FROM_SEVERITY[minimumSeverity]
      ? { notifyFor: NOTIFY_FOR_FROM_SEVERITY[minimumSeverity] }
      : {}),
    ...rest,
    channels: { ...DEFAULT_NOTIFICATION_SETTINGS.channels, ...stored.channels },
    locations: { ...stored.locations },
  };
}

const NotificationSettingsContext = createContext<NotificationSettingsContextValue | null>(null);

export function NotificationSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_NOTIFICATION_SETTINGS);
  // Don't save until the stored copy has loaded, or the defaults would
  // overwrite it on launch.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadJSON<StoredSettings>(STORAGE_KEYS.notifications).then(stored => {
      if (stored) setSettings(readStoredSettings(stored));
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) saveJSON(STORAGE_KEYS.notifications, settings);
  }, [loaded, settings]);

  const value = useMemo<NotificationSettingsContextValue>(
    () => ({
      settings,
      setEnabled: enabled => setSettings(prev => ({ ...prev, enabled })),
      setNotifyFor: notifyFor => setSettings(prev => ({ ...prev, notifyFor })),
      setChannel: (channel, enabled) =>
        setSettings(prev => ({ ...prev, channels: { ...prev.channels, [channel]: enabled } })),
      setLocationEnabled: (locationId, enabled) =>
        setSettings(prev => ({ ...prev, locations: { ...prev.locations, [locationId]: enabled } })),
      isLocationEnabled: location => settings.locations[location.id] ?? location.notificationsEnabled,
    }),
    [settings],
  );

  return (
    <NotificationSettingsContext.Provider value={value}>{children}</NotificationSettingsContext.Provider>
  );
}

export function useNotificationSettings(): NotificationSettingsContextValue {
  const ctx = useContext(NotificationSettingsContext);
  if (!ctx) throw new Error('useNotificationSettings must be used inside <NotificationSettingsProvider>');
  return ctx;
}
