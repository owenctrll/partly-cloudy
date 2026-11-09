import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { addLocation, fetchLocations, type LocationSearchResult } from '../services/locations';
import type { SavedLocation } from '../types';
import { useNotificationSettings } from '../settings/NotificationSettingsContext';

// The signed-in user's saved locations from GET /api/locations, shared by
// the dashboard, detail, search, and settings screens. Mounted inside the
// signed-in branch of App.tsx, so it loads fresh for each user.

interface LocationsContextValue {
  locations: SavedLocation[];
  loading: boolean; // first load only; reload() doesn't set it
  loadFailed: boolean;
  reload: () => Promise<void>;
  // POSTs a search result, then shows it. Throws if the save fails.
  add: (result: LocationSearchResult) => Promise<void>;
  // Drops it from the list. Call after deleteLocation succeeds (see
  // utils/confirmDeleteLocation.ts).
  remove: (locationId: string) => void;
}

const LocationsContext = createContext<LocationsContextValue | null>(null);

const sameLocations = (a: SavedLocation[], b: SavedLocation[]) =>
  a.length === b.length &&
  a.every((loc, i) => loc.id === b[i].id && loc.latitude === b[i].latitude && loc.longitude === b[i].longitude);

export function LocationsProvider({ children }: { children: React.ReactNode }) {
  const [locations, setLocations] = useState<SavedLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  // Access notification preferences so they stay synchronized
  // whenever the user's saved locations change.
  const { syncLocations } = useNotificationSettings();

  // Keep the latest synchronization function available to async operations.
  const syncLocationsRef = React.useRef(syncLocations);

  useEffect(() => {
    syncLocationsRef.current = syncLocations;
  }, [syncLocations]);

  // Persist notification preferences whenever the saved-location list changes.
  // This works even when the user never opens the Settings screen.
  useEffect(() => {
    // Do not synchronize until the initial location request succeeds.
    // An empty list after a failed request must not delete saved preferences.
    if (!loading && !loadFailed) {
      syncLocations(locations).catch(error => {
        console.warn(
          'Could not synchronize location notification settings',
          error,
        );
      });
    }
  }, [locations, loading, loadFailed, syncLocations]);

  const reload = useCallback(async () => {
    try {
      const fresh = await fetchLocations();
      // Keep the same array when nothing changed, so screens don't refetch
      // weather for an identical list.
      setLocations(prev => (sameLocations(prev, fresh) ? prev : fresh));
      setLoadFailed(false);
    } catch (e) {
      console.warn('Couldn’t load saved locations', e);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo<LocationsContextValue>(
    () => ({
      locations,
      loading,
      loadFailed,
      reload,
      add: async result => {
        const location = await addLocation(result);
        setLocations(prev => (prev.some(loc => loc.id === location.id) ? prev : [...prev, location]));
      },
      remove: locationId => setLocations(prev => prev.filter(loc => loc.id !== locationId)),
    }),
    [locations, loading, loadFailed, reload],
  );

  return <LocationsContext.Provider value={value}>{children}</LocationsContext.Provider>;
}

export function useLocations(): LocationsContextValue {
  const context = useContext(LocationsContext);
  if (!context) throw new Error('useLocations must be used inside LocationsProvider');
  return context;
}
