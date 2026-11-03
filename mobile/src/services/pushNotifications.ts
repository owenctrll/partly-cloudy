import { PermissionsAndroid, Platform } from 'react-native';
import {
  deleteToken,
  getMessaging,
  getToken,
  hasPermission,
} from '@react-native-firebase/messaging';
import { oneAtATime } from '../utils/permissionPrompts';
import { loadJSON, saveJSON, STORAGE_KEYS } from './storage';

// This phone's side of push notifications. auth.ts calls in here on sign-out,
// so this file can't import from auth.ts; talking to the backend happens in
// notifications/usePushNotifications.ts.

const messaging = getMessaging();

// Android 13 is the first version that asks for this permission. Before that,
// notifications are allowed unless the person turns them off in system settings.
const NOTIFICATION_PROMPT_API_LEVEL = 33;
const AUTHORIZED = 1;

// Covers both ways of blocking: declining the prompt, and turning the app's
// notifications off in system settings later.
export async function notificationsAllowed(): Promise<boolean> {
  return (await hasPermission(messaging)) === AUTHORIZED;
}

// Only asks once. Android stops showing the prompt after it's been declined
// anyway, so after that Settings offers a way to system settings instead.
export async function askForNotificationsOnce(): Promise<void> {
  if (Number(Platform.Version) < NOTIFICATION_PROMPT_API_LEVEL) return;
  if (await loadJSON<boolean>(STORAGE_KEYS.askedForNotifications)) return;
  if (await notificationsAllowed()) return;
  await saveJSON(STORAGE_KEYS.askedForNotifications, true);
  await oneAtATime(() => PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS));
}

// Names this phone in the user's devices list, so signing in again updates its
// entry instead of adding another. It doesn't need to mean anything or be
// secret, only to stay the same on this phone.
export async function getDeviceId(): Promise<string> {
  const stored = await loadJSON<string>(STORAGE_KEYS.deviceId);
  if (stored) return stored;
  const deviceId = `android-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  await saveJSON(STORAGE_KEYS.deviceId, deviceId);
  return deviceId;
}

// Waited on below, so signing back in right after signing out can't get the
// old token just before it's deleted.
let stopping: Promise<void> = Promise.resolve();

export async function getPushToken(): Promise<string> {
  await stopping;
  return getToken(messaging);
}

// Deleting the token is how this phone stops getting the account's alerts, since
// the backend has no way to remove a device yet. The next sign-in gets a new one.
// If this fails (no signal, say), the old token keeps working, but that shouldn't
// stand in the way of signing out.
export function stopPushOnThisDevice(): Promise<void> {
  stopping = stopping
    .then(() => deleteToken(messaging))
    .catch(e => console.warn('Couldn’t stop push notifications on this phone', e));
  return stopping;
}
