import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { StackActions, type NavigationContainerRefWithCurrent } from '@react-navigation/native';
import {
  getInitialNotification,
  getMessaging,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
  type RemoteMessage,
} from '@react-native-firebase/messaging';
import { useLocations } from '../locations/LocationsContext';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { registerDeviceToken } from '../services/auth';
import { askForNotificationsOnce, getDeviceId, getPushToken } from '../services/pushNotifications';
import { fetchTopAlerts } from '../services/weather';
import { alertHasEnded, isPastEnd, readAlertNotification, type AlertNotification } from './alertNotification';

// Everything push notifications need while someone is signed in. It's used
// inside LocationsProvider, which restarts for each account, so this stops when
// they sign out and starts over for the next person.
//
// A notification names its location in its data as `locationId`, the same id
// as the location's id in Firestore, and its alert (see alertNotification.ts).

// Registering can fail at first for a good reason: right after sign-up, the
// profile it attaches to is still being created. A later launch tries again too.
const RETRY_DELAYS_MS = [3000, 10000, 30000];

// Only notifications that name a location open anything.
const toOpen = (message: RemoteMessage | null): AlertNotification | null => {
  const notification = readAlertNotification(message);
  return notification?.locationId ? notification : null;
};

export function usePushNotifications(
  navigation: NavigationContainerRefWithCurrent<RootStackParamList>,
  navigationReady: boolean,
) {
  const { locations, loading } = useLocations();
  // A tapped notification can arrive before the saved locations or the
  // navigator are ready, so it waits here until they are.
  const [notificationToOpen, setNotificationToOpen] = useState<AlertNotification | null>(null);

  useEffect(() => {
    let stopped = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const register = async (attempt = 0) => {
      clearTimeout(retryTimer);
      try {
        const [deviceId, token] = await Promise.all([getDeviceId(), getPushToken()]);
        if (!stopped) await registerDeviceToken(deviceId, token);
      } catch (e) {
        if (stopped) return;
        if (attempt < RETRY_DELAYS_MS.length) {
          retryTimer = setTimeout(() => register(attempt + 1), RETRY_DELAYS_MS[attempt]);
        } else {
          console.warn('Couldn’t register for push notifications', e);
        }
      }
    };

    register();
    const stopListening = onTokenRefresh(getMessaging(), () => register());
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      stopListening();
    };
  }, []);

  // Wait for a saved location, so the prompt comes when there's something to be
  // alerted about instead of as soon as the app opens.
  const hasLocations = !loading && locations.length > 0;
  useEffect(() => {
    if (hasLocations) {
      askForNotificationsOnce().catch(e => console.warn('Couldn’t ask for notifications', e));
    }
  }, [hasLocations]);

  useEffect(() => {
    const messaging = getMessaging();

    // Android doesn't show notifications while the app is open, and an alert
    // shouldn't be missed just because someone is looking at the app.
    // One that arrives after its alert ended (the phone was off) isn't news,
    // so it isn't shown at all.
    const stopForeground = onMessage(messaging, async message => {
      const notification = readAlertNotification(message);
      if (notification && isPastEnd(notification)) return;
      const target = toOpen(message);
      Alert.alert(message.notification?.title ?? 'Weather alert', message.notification?.body, [
        { text: target ? 'Close' : 'OK', style: 'cancel' },
        ...(target ? [{ text: 'View', onPress: () => setNotificationToOpen(target) }] : []),
      ]);
    });

    // Tapped while the app was in the background.
    const stopOpened = onNotificationOpenedApp(messaging, message => setNotificationToOpen(toOpen(message)));

    // Tapped while the app was closed, which is what launched it.
    getInitialNotification(messaging)
      .then(message => {
        const target = toOpen(message);
        if (target) setNotificationToOpen(target);
      })
      .catch(e => console.warn('Couldn’t read the notification that opened the app', e));

    return () => {
      stopForeground();
      stopOpened();
    };
  }, []);

  useEffect(() => {
    if (!notificationToOpen || loading || !navigationReady) return;
    const notification = notificationToOpen;
    setNotificationToOpen(null);

    const openDashboard = () => {
      if (navigation.isReady()) navigation.navigate('Dashboard');
    };

    // The location may have been removed since the alert was sent.
    const location = locations.find(loc => loc.id === notification.locationId);
    if (!location) {
      openDashboard();
      return;
    }

    // The detail screen only shows an alert it's given. Without one it would
    // look like an all clear, so if the check fails, go to the dashboard, which
    // says it couldn't check. If the alert has ended, the location opens saying
    // so, instead of an empty screen that leaves the notification unexplained.
    fetchTopAlerts([location]).then(({ alerts, allAlerts, failedCount }) => {
      if (failedCount > 0) openDashboard();
      else if (navigation.isReady()) {
        const top = alerts[location.id];
        const active = allAlerts?.[location.id] ?? (top ? [top] : []);
        const ended = alertHasEnded(notification, active);
        // Pushed, because the detail screen keeps the weather it first loaded
        // and could already be open on another location.
        navigation.dispatch(
          StackActions.push('LocationDetail', {
            location,
            alert: top,
            ...(ended ? { endedAlert: { event: notification.event, ends: notification.ends } } : {}),
          }),
        );
      }
    });
  }, [notificationToOpen, loading, navigationReady, locations, navigation]);
}
