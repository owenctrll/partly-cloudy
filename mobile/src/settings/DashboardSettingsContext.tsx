import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { loadJSON, saveJSON, STORAGE_KEYS } from '../services/storage';
import { useNotificationSettings } from './NotificationSettingsContext';
import { getAuth, onAuthStateChanged } from '@react-native-firebase/auth';

// Dashboard display preferences are saved on this device.
// Favorite locations are stored with the user's notification settings in Firestore.

interface DashboardSettings {
  showCurrentLocation: boolean;
  // Whether the app has shown the location prompt yet. It's only shown on
  // its own once; after that the card offers a button instead.
  askedForLocation: boolean;
  // Cities (see cityKey) where the person said "Not now" to saving their
  // current location, so it isn't offered there again.
  dismissedCityOffers: string[];
}

const DEFAULT_DASHBOARD_SETTINGS: DashboardSettings = {
  showCurrentLocation: true,
  askedForLocation: false,
  dismissedCityOffers: [],
};

interface DashboardSettingsContextValue extends DashboardSettings {
  loaded: boolean;
  setShowCurrentLocation: (show: boolean) => void;
  markAskedForLocation: () => void;
  dismissCityOffer: (key: string) => void;
}

const DashboardSettingsContext = createContext<DashboardSettingsContextValue | null>(null);

export function DashboardSettingsProvider({ children }: { children: React.ReactNode }) {
  const { migrateFavorites } = useNotificationSettings();
  const migrateFavoritesRef = React.useRef(migrateFavorites);

  useEffect(() => {
    migrateFavoritesRef.current = migrateFavorites;
  }, [migrateFavorites]);

  const [settings, setSettings] = useState(DEFAULT_DASHBOARD_SETTINGS);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Don't save until the stored copy has loaded, or the defaults would
  // overwrite it on launch.
  const [loaded, setLoaded] = useState(false);

  // Keep old local favorites until they have been saved to Firestore.
  const legacyFavoriteIdsRef = useRef<string[]>([]);

  // Prevent multiple favorite migrations from running at the same time.
  const migrationInProgressRef = React.useRef(false);

  // Move old locally saved favorites into the signed-in user's Firestore settings.
  const migrateLegacyFavorites = React.useCallback(async () => {
    if (
      !loaded ||
      legacyFavoriteIdsRef.current.length === 0 ||
      migrationInProgressRef.current
    ) {
      return;
    }

    migrationInProgressRef.current = true;

    try {
      const migrated = await migrateFavoritesRef.current(
        legacyFavoriteIdsRef.current,
      );

      // Keep the local favorites if the migration did not succeed.
      if (!migrated) {
        return;
      }

      // Clear the old local favorites after they are safely saved.
      legacyFavoriteIdsRef.current = [];

      await saveJSON(STORAGE_KEYS.dashboard, settingsRef.current);
    } finally {
      migrationInProgressRef.current = false;
    }
  }, [loaded]);

  // Wait for Firebase authentication before migrating old favorites.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(getAuth(), user => {
      if (user) {
        void migrateLegacyFavorites();
      }
    });

    return unsubscribe;
  }, [migrateLegacyFavorites]);

  useEffect(() => {
    const loadDashboardSettings = async () => {
      // Load the existing dashboard preferences from device storage.
      const stored = await loadJSON<
        Partial<DashboardSettings> & { favoriteIds?: string[] }
      >(STORAGE_KEYS.dashboard);

      // Keep the non-favorite dashboard preferences on this device.
      if (stored) {
        setSettings({
          showCurrentLocation: stored.showCurrentLocation ?? true,
          askedForLocation: stored.askedForLocation ?? false,
          dismissedCityOffers: Array.isArray(stored.dismissedCityOffers)
            ? stored.dismissedCityOffers.filter((key): key is string => typeof key === 'string')
            : [],
        });
      }

      // Read favorites from the old local settings format.
      const oldFavoriteIds = Array.isArray(stored?.favoriteIds)
        ? stored.favoriteIds.filter(
            (id): id is string => typeof id === 'string',
          )
        : [];

      // Keep old favorites until they have been saved to Firestore.
      legacyFavoriteIdsRef.current = oldFavoriteIds;

      // The dashboard preferences have finished loading.
      setLoaded(true);
    };

    void loadDashboardSettings();
  }, []);

  useEffect(() => {
    if (loaded) {
      saveJSON(STORAGE_KEYS.dashboard, {
        ...settings,

        // Keep old favorites on the device if migration has not succeeded.
        ...(legacyFavoriteIdsRef.current.length > 0
          ? { favoriteIds: legacyFavoriteIdsRef.current }
          : {}),
      });
    }
  }, [loaded, settings]);

  // Stable, so effects that call them don't rerun when a setting changes.
  const setShowCurrentLocation = useCallback(
    (showCurrentLocation: boolean) => setSettings(prev => ({ ...prev, showCurrentLocation })),
    [],
  );
  const markAskedForLocation = useCallback(() => setSettings(prev => ({ ...prev, askedForLocation: true })), []);
  const dismissCityOffer = useCallback(
    (key: string) =>
      setSettings(prev =>
        prev.dismissedCityOffers.includes(key)
          ? prev
          : { ...prev, dismissedCityOffers: [...prev.dismissedCityOffers, key] },
      ),
    [],
  );

  const value = useMemo<DashboardSettingsContextValue>(
    () => ({
      ...settings,
      loaded,
      setShowCurrentLocation,
      markAskedForLocation,
      dismissCityOffer,
    }),
    [settings, loaded, setShowCurrentLocation, markAskedForLocation, dismissCityOffer],
  );

  return <DashboardSettingsContext.Provider value={value}>{children}</DashboardSettingsContext.Provider>;
}

export function useDashboardSettings(): DashboardSettingsContextValue {
  const context = useContext(DashboardSettingsContext);
  if (!context) throw new Error('useDashboardSettings must be used inside DashboardSettingsProvider');
  return context;
}
