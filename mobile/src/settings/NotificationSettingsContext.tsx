import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { loadJSON, saveJSON, STORAGE_KEYS } from '../services/storage';
import { AlertSeverity, NotificationChannel, NotificationSettings, SavedLocation } from '../types';

// Notification preferences, saved on this device. Nothing sends
// notifications yet and the backend has no preferences endpoint, so for now
// this only records what the user chose. Move to Firestore once that exists.

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  minimumSeverity: 'severe',
  channels: { push: true, email: false },
  locations: {},
};

interface NotificationSettingsContextValue {
  settings: NotificationSettings;
  setEnabled: (enabled: boolean) => void;
  setMinimumSeverity: (severity: AlertSeverity) => void;
  setChannel: (channel: NotificationChannel, enabled: boolean) => void;
  setLocationEnabled: (locationId: string, enabled: boolean) => void;
  isLocationEnabled: (location: SavedLocation) => boolean;
}

const NotificationSettingsContext = createContext<NotificationSettingsContextValue | null>(null);

export function NotificationSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_NOTIFICATION_SETTINGS);
  // Don't save until the stored copy has loaded, or the defaults would
  // overwrite it on launch.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadJSON<Partial<NotificationSettings>>(STORAGE_KEYS.notifications).then(stored => {
      if (stored) {
        // Merge over the defaults so settings added in later versions
        // still get a value.
        setSettings({
          ...DEFAULT_NOTIFICATION_SETTINGS,
          ...stored,
          channels: { ...DEFAULT_NOTIFICATION_SETTINGS.channels, ...stored.channels },
          locations: { ...stored.locations },
        });
      }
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
      setMinimumSeverity: minimumSeverity => setSettings(prev => ({ ...prev, minimumSeverity })),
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
