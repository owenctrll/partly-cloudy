import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

// Import Firebase Authentication functions.
// We use these to detect when someone signs in, signs out,
// or switches accounts.
import {
  getAuth,
  onAuthStateChanged,
} from '@react-native-firebase/auth';

// Import the functions that communicate with the backend.
// These retrieve and save notification preferences in Firestore.
import {
  fetchNotificationSettings,
  updateNotificationSettings,
} from '../services/auth';

// Import the types used to describe notification preferences
// and the saved locations associated with those preferences.
import {
  AlertSeverity,
  NotificationChannel,
  NotificationSettings,
  SavedLocation,
} from '../types';

// Import the alert level type used by the notification settings.
import type { AlertLevel } from '../utils/alertLevel';

// Default notification preferences used when a user has not saved
// any settings yet. These also match the defaults provided by the backend.
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: true,
  notifyFor: 'prepare',
  channels: {
    push: true,
    email: false,
  },
  locations: {},
  favorites: [],
  favoritesOnly: false,
};

// Before alert levels were introduced, notification settings used
// NWS severity values. This converts those older values to the
// closest matching alert level so existing preferences are preserved.
const NOTIFY_FOR_FROM_SEVERITY: Record<AlertSeverity, AlertLevel> = {
  extreme: 'act',
  severe: 'prepare',
  moderate: 'aware',
  minor: 'aware',
};

// The backend may return older settings that still contain minimumSeverity.
// This type allows us to handle that field while converting to the new format.
type StoredSettings = Partial<NotificationSettings> & {
  minimumSeverity?: AlertSeverity;
};

// Converts settings received from the backend into the current format.
// Any missing settings are filled in with their default values.
export function readStoredSettings(
  stored: StoredSettings,
  ): NotificationSettings {
  // Separate the older minimumSeverity field from the current settings.
  // We only want to use its value for the conversion below.
  const { minimumSeverity, ...rest } = stored;

  return {
    // Start with the default settings so every preference has a value.
    ...DEFAULT_NOTIFICATION_SETTINGS,

    // If the older minimumSeverity field exists, convert it to
    // the equivalent alert level used by the current app.
    ...(minimumSeverity && NOTIFY_FOR_FROM_SEVERITY[minimumSeverity]
      ? { notifyFor: NOTIFY_FOR_FROM_SEVERITY[minimumSeverity] }
      : {}),

    // Apply the settings received from the backend.
    // These values take priority over the defaults.
    ...rest,

    // Merge the channel settings separately so missing values
    // still use their defaults instead of becoming undefined.
    channels: {
      ...DEFAULT_NOTIFICATION_SETTINGS.channels,
      ...stored.channels,
    },

    // Store each location's notification preference using its ID.
    locations: { ...stored.locations },

    // Load saved favorites, or use an empty list for older accounts.
    favorites: Array.isArray(stored.favorites)
      ? stored.favorites.filter(
          (favorite): favorite is string => typeof favorite === 'string',
        )
      : [],

    // Load the favorites-only preference, or use false for older accounts.
    favoritesOnly:
      typeof stored.favoritesOnly === 'boolean'
        ? stored.favoritesOnly
        : false,
  };
}

// These are the settings and functions that other components
// can access through the useNotificationSettings() hook.
interface NotificationSettingsContextValue {
  settings: NotificationSettings;

  // Track whether preferences are currently loading or saving.
  loading: boolean;
  saving: boolean;

  // Indicates whether the user has made changes that are not saved yet.
  dirty: boolean;

  // Stores an error message if loading or saving fails.
  saveError: string | null;

  // Functions used to retrieve and save preferences through the backend.
  loadSettings: () => Promise<void>;
  saveSettings: () => Promise<boolean>;

  // Functions used by the Settings screen to change individual preferences.
  setEnabled: (enabled: boolean) => void;
  setFavoritesOnly: (enabled: boolean) => void;
  setNotifyFor: (level: AlertLevel) => void;
  setChannel: (channel: NotificationChannel, enabled: boolean) => void;
  setLocationEnabled: (locationId: string, enabled: boolean) => void;
  // Synchronizes notification preferences with the user's complete
  // list of saved locations.
  syncLocations: (locations: SavedLocation[]) => Promise<void>;

  // Checks whether notifications are enabled for a particular location.
  isLocationEnabled: (location: SavedLocation) => boolean;

  // Checks whether a saved location is in the user's favorites.
  isFavorite: (locationId: string) => boolean;

  // Adds or removes a favorite and immediately saves the change to Firestore.
  toggleFavorite: (locationId: string) => Promise<boolean>;

  // Migrate favorites from the old device-local dashboard settings.
  migrateFavorites: (locationIds: string[]) => Promise<boolean>;
}

// Create the context that allows notification preferences
// to be shared between components without passing them through props.
const NotificationSettingsContext =
  createContext<NotificationSettingsContextValue | null>(null);

export function NotificationSettingsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Store the current notification preferences.
  // Changes are kept in React state until the user saves them.
  const [settings, setSettings] = useState<NotificationSettings>(
    DEFAULT_NOTIFICATION_SETTINGS,
  );

  // Track the status of backend requests so the screen
  // can show loading or saving feedback when needed.
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Tracks whether the current preferences have unsaved changes.
  // This helps us avoid sending unnecessary requests to the backend.
  const [dirty, setDirty] = useState(false);

  // Store an error message if a request fails.
  // Keeping the message allows the Settings screen to display the problem.
  const [saveError, setSaveError] = useState<string | null>(null);

  // A revision number that increases whenever the user changes a setting.
  // We use it to detect whether additional edits happen during a save request.
  const revisionRef = useRef(0);

  // Tracks whether a save request is already running.
  // A ref updates immediately, which helps prevent duplicate save requests.
  const savingRef = useRef(false);

  // Keep a current copy of the settings outside React's render cycle.
  // This lets asynchronous functions access the latest values.
  const settingsRef = useRef(settings);

  // Track whether notification preferences have been retrieved
  // from the backend for the current signed-in user.
  const hasLoadedSettingsRef = useRef(false);

  // Track an in-progress settings request so other functions can wait for it.
  const settingsLoadPromiseRef = useRef<Promise<void> | null>(null);

  // Identifies the latest settings load so older requests
  // cannot change the loading state or error for a newer account.
  const settingsLoadIdRef = useRef(0);

  // Keep the latest saved locations available while preferences load.
  const savedLocationsRef = useRef<SavedLocation[]>([]);

  // Tracks whether the initial saved-location list has loaded.
  // Notification settings must not be reconciled against an incomplete list.
  const hasLoadedLocationsRef = useRef(false);

  // Keep location synchronization requests in order so a newer
  // location list cannot be overwritten by an older request.
  const locationSyncQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Keep all notification-settings writes in order.
  // This prevents simultaneous saves from overwriting each other's changes.
  const settingsWriteQueueRef = useRef<Promise<void>>(Promise.resolve());

  // Keep a reference to the latest settings-loading function.
  // This allows the authentication listener to call it safely.
  const loadSettingsRef = useRef<(force?: boolean) => Promise<void>>(
    async () => {},
  );

  // Update the ref whenever the settings change.
  // This keeps it synchronized with the React state.
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Listen for changes to the signed-in Firebase account.
  // This prevents one user's notification preferences from carrying
  // over when another user signs in on the same device.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(getAuth(), user => {
      // Increase the revision so an older request cannot treat
      // the previous account's settings as the current version.
      settingsLoadIdRef.current += 1;
      revisionRef.current += 1;

      // Reset the preferences and request status for the new account.
      // The correct preferences are retrieved as soon as the user signs in, or when the Settings screen opens.
      settingsRef.current = DEFAULT_NOTIFICATION_SETTINGS;
      setSettings(DEFAULT_NOTIFICATION_SETTINGS);
      setDirty(false);
      setSaveError(null);
      setLoading(false);
      setSaving(false);
      savingRef.current = false;
      hasLoadedSettingsRef.current = false;
      savedLocationsRef.current = [];
      hasLoadedLocationsRef.current = false;
      locationSyncQueueRef.current = Promise.resolve();
      settingsWriteQueueRef.current = Promise.resolve();
      settingsLoadPromiseRef.current = null;

      // Retrieve notification settings as soon as a user signs in.
      // This makes favorites available to the Dashboard at startup.
      if (user) {
        void loadSettingsRef.current(true);
      }
    });

    // Remove the Firebase listener when the provider is unmounted.
    return unsubscribe;
  }, []);

  // Retrieve the signed-in user's notification preferences from the backend.
  // The Settings screen will call this when it opens.
  const loadSettings = React.useCallback(async (force = false): Promise<void> => {
    // Do not load over unsaved changes or while a save is running.
    // Otherwise, the response could overwrite changes the user just made.
    if ((!force && dirty) || savingRef.current) {
      return;
    }

    // Remember which version of the settings existed when loading started.
    // If anything changes during the request, we will not overwrite it.
    const startingRevision = revisionRef.current;
    const startingLoadId = settingsLoadIdRef.current;

    setLoading(true);
    setSaveError(null);

    try {
      // Request the saved preferences from the backend.
      // The auth service automatically includes the Firebase ID token.
      const response = await fetchNotificationSettings();

      // Convert the response to the current settings format
      // and fill in any missing default values.
      const normalized = readStoredSettings(response);

       // Do not overwrite any changes made while the request was running.
      if (
        revisionRef.current !== startingRevision ||
        settingsLoadIdRef.current !== startingLoadId ||
        savingRef.current
      ) {
        return;
      }

      // Only reconcile location preferences after the initial
      // saved-location list has finished loading.
      const locationsAreLoaded = hasLoadedLocationsRef.current;

      const updatedLocations: Record<string, boolean> = locationsAreLoaded ? {} : { ...normalized.locations };

      // Match backend preferences against the complete saved-location list.
      if (locationsAreLoaded) {
        savedLocationsRef.current.forEach(location => {
          updatedLocations[location.id] =
            normalized.locations[location.id] ??
            location.notificationsEnabled ??
            true;
        });
      }

      // Check whether reconciliation changed the location preferences.
      const currentIds = Object.keys(normalized.locations);
      const updatedIds = Object.keys(updatedLocations);

      const locationsChanged =
        locationsAreLoaded &&
        (currentIds.length !== updatedIds.length ||
          updatedIds.some(
            id => normalized.locations[id] !== updatedLocations[id],
          ));

      const mergedSettings: NotificationSettings = {
        ...normalized,
        locations: updatedLocations,
      };

      // Store the complete settings object.
      revisionRef.current += 1;
      settingsRef.current = mergedSettings;
      setSettings(mergedSettings);

      // Only mark settings as changed if reconciliation actually happened.
      setDirty(locationsChanged);

      // The backend preferences have now been successfully retrieved.
      hasLoadedSettingsRef.current = true;
    } catch (error) {
      if (settingsLoadIdRef.current === startingLoadId) {
        setSaveError(
          error instanceof Error
            ? error.message
            : 'Could not load notification settings.',
        );
      }
    } finally {
      if (settingsLoadIdRef.current === startingLoadId) {
        setLoading(false);
      }
    }
  }, [dirty]);

  // Start a settings request, or wait for the request already in progress.
  const startSettingsLoad = React.useCallback((force = false): Promise<void> => {
    if (settingsLoadPromiseRef.current) {
      return settingsLoadPromiseRef.current;
    }

    const loadRequest = loadSettings(force);
    settingsLoadPromiseRef.current = loadRequest;

    // Clear the tracked request when it finishes.
    const clearLoadRequest = () => {
      if (settingsLoadPromiseRef.current === loadRequest) {
        settingsLoadPromiseRef.current = null;
      }
    };

    void loadRequest.then(clearLoadRequest, clearLoadRequest);

    return loadRequest;
  }, [loadSettings]);

  loadSettingsRef.current = startSettingsLoad;

  // Save notification settings through a shared queue.
  // This ensures that only one Firestore update runs at a time.
  const saveSettingsToBackend = React.useCallback(
    (settingsToSave: NotificationSettings): Promise<void> => {
      // Record which account requested this save.
      const userId = getAuth().currentUser?.uid;

    if (!userId) {
      return Promise.reject(
        new Error('No user is currently signed in.'),
      );
    }

    // Wait for earlier settings updates before starting this one.
    const saveRequest = settingsWriteQueueRef.current.then(async () => {
      // Do not let a previous account's queued save affect another account.
      if (getAuth().currentUser?.uid !== userId) {
        throw new Error('Account changed before settings could be saved.');
      }

      await updateNotificationSettings(settingsToSave);
    });

    // Keep the queue usable even if a save request fails.
    settingsWriteQueueRef.current = saveRequest.catch(() => {});

    return saveRequest;
  }, []);

  // Save all notification preferences together in one backend request.
  // This will be called when the user leaves Settings or the app backgrounds.
  const saveSettings = React.useCallback(async (): Promise<boolean> => {
    // If nothing has changed, there is no need to send a request.
    if (!dirty) {
      return true;
    }

    // Prevent another save from starting while one is already running.
    if (savingRef.current) {
      return false;
    }

    savingRef.current = true;
    setSaving(true);
    setSaveError(null);

    // Keep a copy of the settings being saved and their revision number.
    // This lets us identify any newer changes made during the request.
    const settingsToSave = settingsRef.current;
    const savedRevision = revisionRef.current;

    try {
      // Send the complete notification preferences object to the backend.
      // The backend saves it under the signed-in user's Firestore document.
      await saveSettingsToBackend(settingsToSave);

      // Only mark the settings as saved if the user has not made
      // additional changes since this request started.
      if (revisionRef.current === savedRevision) {
        setDirty(false);
      }

      return true;
    } catch (error) {
      // Keep the user's changes if saving fails.
      // The dirty flag remains true so another save can be attempted.
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Could not save notification settings.',
      );

      return false;
    } finally {
      // Allow another save attempt after the current request finishes.
      savingRef.current = false;
      setSaving(false);
    }
  }, [dirty, saveSettingsToBackend]);

  // Update the temporary notification preferences without contacting
  // the backend. The user can change multiple settings before saving.
  const updateDraft = (
    updater: (previous: NotificationSettings) => NotificationSettings,
  ) => {
    // Record that a newer version of the settings now exists.
    revisionRef.current += 1;

    // Mark the preferences as unsaved and clear any previous error.
    setDirty(true);
    setSaveError(null);

    // Update the selected preference while keeping all other values.
    setSettings(previous => updater(previous));
  };

    // Add or remove a location from favorites and save the change immediately.
  const toggleFavorite = React.useCallback(async (
    locationId: string,
  ): Promise<boolean> => {
    // Make sure the user's saved preferences have loaded before changing favorites.
    if (!hasLoadedSettingsRef.current) {
      await loadSettingsRef.current(true);
    }

    // Do not save a favorite if the settings could not be loaded.
    if (!hasLoadedSettingsRef.current) {
      return false;
    }

    // Read the latest settings so other preference changes are preserved.
    const previous = settingsRef.current;

    // Check whether this location is already a favorite.
    const alreadyFavorite = previous.favorites.includes(locationId);

    // Create the updated favorites list.
    const updatedFavorites = alreadyFavorite
      ? previous.favorites.filter(id => id !== locationId)
      : [...previous.favorites, locationId];

    // Keep every other notification preference unchanged.
    const updatedSettings: NotificationSettings = {
      ...previous,
      favorites: updatedFavorites,
    };

    // Update the local settings immediately.
    revisionRef.current += 1;
    const currentRevision = revisionRef.current;

    settingsRef.current = updatedSettings;
    setSettings(updatedSettings);
    setDirty(true);
    setSaveError(null);

    try {
      // Save the complete settings object to Firestore.
      await saveSettingsToBackend(updatedSettings);

      // Only mark the settings as saved if no newer changes occurred.
      if (revisionRef.current === currentRevision) {
        setDirty(false);
      }

      return true;
    } catch (error) {
      // Keep the favorite change locally if the save fails.
      // The dirty flag allows the user to retry saving later.
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Could not save favorite location.',
      );

      return false;
    }
  }, [saveSettingsToBackend]);

  // Migrate favorites from the old device-local dashboard settings.
  const migrateFavorites = React.useCallback(async (
    locationIds: string[],
  ): Promise<boolean> => {
    // Make sure the user's Firestore settings have loaded first.
    if (!hasLoadedSettingsRef.current) {
      await loadSettingsRef.current(true);
    }

    // Do not migrate if settings could not be loaded.
    if (!hasLoadedSettingsRef.current) {
      return false;
    }

    // Read the latest settings from the context.
    const previous = settingsRef.current;

    // Merge local favorites with existing Firestore favorites.
    // Set removes duplicate location IDs.
    const mergedFavorites = Array.from(
      new Set([...previous.favorites, ...locationIds]),
    );

    // Check whether the merged list actually changed.
    const favoritesUnchanged =
      mergedFavorites.length === previous.favorites.length &&
      mergedFavorites.every(
        (id, index) => id === previous.favorites[index],
      );

    // Nothing needs to be saved if Firestore already has these favorites.
    if (favoritesUnchanged) {
      return true;
    }

    // Preserve all other notification preferences.
    const updatedSettings: NotificationSettings = {
      ...previous,
      favorites: mergedFavorites,
    };

    // Update the local settings immediately.
    revisionRef.current += 1;
    const currentRevision = revisionRef.current;

    settingsRef.current = updatedSettings;
    setSettings(updatedSettings);
    setDirty(true);
    setSaveError(null);

    try {
      // Save the merged settings to Firestore.
      await saveSettingsToBackend(updatedSettings);

      // Mark settings as saved only if no newer changes occurred.
      if (revisionRef.current === currentRevision) {
        setDirty(false);
      }

      return true;
    } catch (error) {
      // Keep the local copy so the migration can be retried.
      setSaveError(
        error instanceof Error
          ? error.message
          : 'Could not migrate favorite locations.',
      );

      return false;
    }
  }, [saveSettingsToBackend]);

  // Keep notification preferences synchronized with saved locations
  // and persist location additions or removals immediately.
  const syncLocations = React.useCallback((savedLocations: SavedLocation[]): Promise<void> => {
  // Keep the complete location list available to pending requests.
  savedLocationsRef.current = savedLocations;
  hasLoadedLocationsRef.current = true;

    // Queue requests so rapid additions or deletions are processed in order.
    const syncRequest = locationSyncQueueRef.current.then(async () => {
      // Retrieve the backend preferences if they have not loaded yet.
      // This allows location changes to work even if Settings was never opened.
      if (!hasLoadedSettingsRef.current) {
        await loadSettingsRef.current(true);
      }

      // Stop if the backend settings could not be loaded.
      if (!hasLoadedSettingsRef.current) {
        throw new Error('Could not load notification settings.');
      }

      // Use the latest settings so other notification preferences
      // are preserved when the location list changes.
      const previous = settingsRef.current;
      const updatedLocations: Record<string, boolean> = {};

      // Preserve existing preferences and assign defaults to new locations.
      savedLocationsRef.current.forEach(location => {
        updatedLocations[location.id] =
          previous.locations[location.id] ??
          location.notificationsEnabled ??
          true;
      });

    // Remove favorites that no longer belong to a saved location.
    const updatedFavorites = previous.favorites.filter(id =>
      Object.prototype.hasOwnProperty.call(updatedLocations, id),
    );

    // Check whether the location preferences changed.
    const currentIds = Object.keys(previous.locations);
    const updatedIds = Object.keys(updatedLocations);

    const locationsUnchanged =
      currentIds.length === updatedIds.length &&
      updatedIds.every(
        id => previous.locations[id] === updatedLocations[id],
      );

    const favoritesUnchanged =
      previous.favorites.length === updatedFavorites.length &&
      previous.favorites.every(
        (id, index) => id === updatedFavorites[index],
      );

    const unchanged = locationsUnchanged && favoritesUnchanged;

      // There is nothing to save if the location preferences already match.
      if (unchanged) {
        return;
      }

      const updatedSettings: NotificationSettings = {
        ...previous,
        locations: updatedLocations,
        favorites: updatedFavorites,
      };

      // Update the local settings immediately so the UI stays current.
      revisionRef.current += 1;
      const currentRevision = revisionRef.current;

      settingsRef.current = updatedSettings;
      setSettings(updatedSettings);
      setDirty(true);
      setSaveError(null);

     try {
        // Save the complete notification settings object to the backend.
        await saveSettingsToBackend(updatedSettings);

        // Only mark the settings as saved if no newer changes occurred.
        if (revisionRef.current === currentRevision) {
          setDirty(false);
        }
      } catch (error) {
        // Keep the updated preferences locally so they can be retried.
        setSaveError(
          error instanceof Error
            ? error.message
            : 'Could not save location notification settings.',
        );

        throw error;
      }
    });

    // Keep the queue usable even if one request fails.
    locationSyncQueueRef.current = syncRequest.catch(() => {});

    return syncRequest;
  }, [saveSettingsToBackend]);

  // Make the current preferences and their update functions
  // available to the rest of the app through the context.
  const value = useMemo<NotificationSettingsContextValue>(
    () => ({
      settings,
      loading,
      saving,
      dirty,
      saveError,
      loadSettings: startSettingsLoad,
      saveSettings,

      // Enable or disable all notifications without changing
      // the user's other notification preferences.
      setEnabled: enabled =>
        updateDraft(previous => ({ ...previous, enabled })),

      // Enable or disable notifications for favorites only without changing
      // the user's other notification preferences.
      setFavoritesOnly: enabled =>
        updateDraft(previous => ({ ...previous, favoritesOnly: enabled })),

      // Change which alert level the user wants to receive.
      setNotifyFor: notifyFor =>
        updateDraft(previous => ({ ...previous, notifyFor })),

      // Enable or disable a delivery channel while preserving the other.
      setChannel: (channel, enabled) =>
        updateDraft(previous => ({
          ...previous,
          channels: { ...previous.channels, [channel]: enabled },
        })),

      // Enable or disable notifications for a specific saved location.
      // The location ID identifies the preference in the settings object.
      setLocationEnabled: (locationId, enabled) =>
        updateDraft(previous => ({
          ...previous,
          locations: {
            ...previous.locations,
            [locationId]: enabled,
          },
        })),

      syncLocations,

      // Use the saved preference when available.
      // Otherwise, use the location's default notification setting.
      isLocationEnabled: location =>
        settings.locations[location.id] ?? location.notificationsEnabled,

      // Check whether a location is currently favorited.
      isFavorite: locationId => settings.favorites.includes(locationId),

      // Toggle a location's favorite status and save it immediately.
      toggleFavorite,

      // Migrate favorites from the old device-local dashboard settings.
      migrateFavorites,
    }),
    [settings, loading, saving, dirty, saveError, startSettingsLoad, saveSettings, syncLocations, toggleFavorite, migrateFavorites],
  );

  // Provide the context value to all child components.
  return (
    <NotificationSettingsContext.Provider value={value}>
      {children}
    </NotificationSettingsContext.Provider>
  );
}

// Allows components to access notification preferences and functions.
// Throws an error if the hook is used outside the provider.
export function useNotificationSettings(): NotificationSettingsContextValue {
  const context = useContext(NotificationSettingsContext);

  if (!context) {
    throw new Error(
      'useNotificationSettings must be used inside <NotificationSettingsProvider>',
    );
  }

  return context;
}