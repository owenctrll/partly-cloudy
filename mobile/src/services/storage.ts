import AsyncStorage from '@react-native-async-storage/async-storage';

// Small JSON wrapper over AsyncStorage for on-device settings. Failures are
// logged and swallowed: a storage error shouldn't break a screen, the
// setting just won't survive a restart.

export const STORAGE_KEYS = {
  themePreference: 'settings.themePreference',
  notifications: 'settings.notifications',
  dashboard: 'settings.dashboard',
  askedForNotifications: 'settings.askedForNotifications',
  deviceId: 'push.deviceId',
};

export async function loadJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw == null ? null : (JSON.parse(raw) as T);
  } catch (e) {
    console.warn(`Couldn't read ${key} from storage`, e);
    return null;
  }
}

export async function saveJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`Couldn't save ${key} to storage`, e);
  }
}

export async function removeStored(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (e) {
    console.warn(`Couldn't remove ${key} from storage`, e);
  }
}
