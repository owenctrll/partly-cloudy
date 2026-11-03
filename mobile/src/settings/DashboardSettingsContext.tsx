import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loadJSON, saveJSON, STORAGE_KEYS } from '../services/storage';

// Dashboard choices, saved on this device. Favorites are kept here too for
// now; they could move to the location in Firestore so they follow the
// account to other phones.

interface DashboardSettings {
  showCurrentLocation: boolean;
  // Whether the app has shown the location prompt yet. It's only shown on
  // its own once; after that the card offers a button instead.
  askedForLocation: boolean;
  favoriteIds: string[]; // SavedLocation ids, shown at the top of the dashboard
}

const DEFAULT_DASHBOARD_SETTINGS: DashboardSettings = {
  showCurrentLocation: true,
  askedForLocation: false,
  favoriteIds: [],
};

interface DashboardSettingsContextValue extends DashboardSettings {
  loaded: boolean;
  setShowCurrentLocation: (show: boolean) => void;
  markAskedForLocation: () => void;
  isFavorite: (locationId: string) => boolean;
  toggleFavorite: (locationId: string) => void;
  clearFavorites: () => void;
}

const DashboardSettingsContext = createContext<DashboardSettingsContextValue | null>(null);

export function DashboardSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_DASHBOARD_SETTINGS);
  // Don't save until the stored copy has loaded, or the defaults would
  // overwrite it on launch.
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadJSON<Partial<DashboardSettings>>(STORAGE_KEYS.dashboard).then(stored => {
      if (stored) setSettings({ ...DEFAULT_DASHBOARD_SETTINGS, ...stored });
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (loaded) saveJSON(STORAGE_KEYS.dashboard, settings);
  }, [loaded, settings]);

  // Stable, so effects that call them don't rerun when a setting changes.
  const setShowCurrentLocation = useCallback(
    (showCurrentLocation: boolean) => setSettings(prev => ({ ...prev, showCurrentLocation })),
    [],
  );
  const markAskedForLocation = useCallback(() => setSettings(prev => ({ ...prev, askedForLocation: true })), []);
  const toggleFavorite = useCallback(
    (locationId: string) =>
      setSettings(prev => ({
        ...prev,
        favoriteIds: prev.favoriteIds.includes(locationId)
          ? prev.favoriteIds.filter(id => id !== locationId)
          : [...prev.favoriteIds, locationId],
      })),
    [],
  );
  const clearFavorites = useCallback(() => setSettings(prev => ({ ...prev, favoriteIds: [] })), []);

  const value = useMemo<DashboardSettingsContextValue>(
    () => ({
      ...settings,
      loaded,
      setShowCurrentLocation,
      markAskedForLocation,
      isFavorite: locationId => settings.favoriteIds.includes(locationId),
      toggleFavorite,
      clearFavorites,
    }),
    [settings, loaded, setShowCurrentLocation, markAskedForLocation, toggleFavorite, clearFavorites],
  );

  return <DashboardSettingsContext.Provider value={value}>{children}</DashboardSettingsContext.Provider>;
}

export function useDashboardSettings(): DashboardSettingsContextValue {
  const context = useContext(DashboardSettingsContext);
  if (!context) throw new Error('useDashboardSettings must be used inside DashboardSettingsProvider');
  return context;
}
