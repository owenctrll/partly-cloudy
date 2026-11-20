import React from 'react';
import { Alert, PermissionsAndroid, Platform } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getAuth } from '@react-native-firebase/auth';
import {
  deleteToken,
  getInitialNotification,
  getToken,
  hasPermission,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import { deleteAccount, signOut } from '../src/services/auth';
import { usePushNotifications } from '../src/notifications/usePushNotifications';
import { askForNotificationsOnce, getDeviceId } from '../src/services/pushNotifications';
import { oneAtATime } from '../src/utils/permissionPrompts';
import { fetchTopAlerts } from '../src/services/weather';
import { useLocations } from '../src/locations/LocationsContext';

jest.mock('../src/locations/LocationsContext', () => ({ useLocations: jest.fn() }));
jest.mock('../src/services/weather', () => ({ fetchTopAlerts: jest.fn() }));

const stillwater = { id: 'stillwater', city: 'Stillwater', state: 'OK' };
const warning = { id: 'alert-1', headline: 'Tornado Warning' };
const fetchMock = jest.fn();
const navigation = { isReady: jest.fn(() => true), navigate: jest.fn(), dispatch: jest.fn() };

function Harness({ ready = true }: { ready?: boolean }) {
  usePushNotifications(navigation as never, ready);
  return null;
}

const flush = () => ReactTestRenderer.act(async () => {
  await new Promise<void>(resolve => setImmediate(resolve));
});

let mounted: ReactTestRenderer.ReactTestRenderer[] = [];
async function mount(ready = true) {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<Harness ready={ready} />);
  });
  await flush();
  mounted.push(renderer);
  return renderer;
}

const deviceTokenCalls = () =>
  fetchMock.mock.calls.filter(([url]) => String(url).includes('/device-token'));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  globalThis.fetch = fetchMock;
  fetchMock.mockResolvedValue({ ok: true, status: 200 });
  (useLocations as jest.Mock).mockReturnValue({ locations: [stillwater], loading: false });
  (fetchTopAlerts as jest.Mock).mockResolvedValue({ alerts: { stillwater: warning }, failedCount: 0 });
  (getAuth() as unknown as { currentUser: unknown }).currentUser = { email: 'test@example.com' };
});

afterEach(() => {
  ReactTestRenderer.act(() => mounted.forEach(renderer => renderer.unmount()));
  mounted = [];
  jest.useRealTimers();
});

describe('registering this phone', () => {
  test('sends the backend this phone’s id and token', async () => {
    await mount();

    expect(deviceTokenCalls()).toHaveLength(1);
    const [, request] = deviceTokenCalls()[0];
    expect(request.method).toBe('POST');
    expect(JSON.parse(request.body)).toEqual({ deviceId: await getDeviceId(), fcmToken: 'test-push-token' });
  });

  test('tries again when the first attempt fails, as it can right after sign-up', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 });
    await mount();
    expect(deviceTokenCalls()).toHaveLength(1);

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(3000);
    });
    await flush();
    expect(deviceTokenCalls()).toHaveLength(2);
  });

  test('stops retrying once signed out', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
    const renderer = await mount();
    ReactTestRenderer.act(() => renderer.unmount());
    mounted = [];

    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(60000);
    });
    expect(deviceTokenCalls()).toHaveLength(1);
  });

  test('registers again when Firebase replaces the token', async () => {
    await mount();
    (getToken as jest.Mock).mockResolvedValueOnce('new-token');
    const refresh = (onTokenRefresh as jest.Mock).mock.calls[0][1];

    await ReactTestRenderer.act(async () => refresh('new-token'));
    await flush();

    expect(JSON.parse(deviceTokenCalls()[1][1].body).fcmToken).toBe('new-token');
  });

  test('keeps the same device id on this phone', async () => {
    expect(await getDeviceId()).toBe(await getDeviceId());
  });
});

describe('stopping on sign-out', () => {
  test('signing out deletes the token', async () => {
    await signOut();
    await flush();
    expect(deleteToken).toHaveBeenCalled();
  });

  test('deleting the account deletes the token', async () => {
    await deleteAccount('secret');
    await flush();
    expect(deleteToken).toHaveBeenCalled();
  });

  test('a wrong password leaves the token alone', async () => {
    const { reauthenticateWithCredential } = require('@react-native-firebase/auth');
    reauthenticateWithCredential.mockRejectedValueOnce({ code: 'auth/invalid-credential' });

    await expect(deleteAccount('wrong')).rejects.toBeDefined();
    await flush();
    expect(deleteToken).not.toHaveBeenCalled();
  });

  test('a failed delete doesn’t fail sign-out', async () => {
    (deleteToken as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

    await expect(signOut()).resolves.toBeUndefined();
    await flush();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('asking for permission', () => {
  const originalVersion = Platform.Version;
  let request: jest.SpyInstance;

  beforeEach(() => {
    Object.defineProperty(Platform, 'Version', { value: 36, configurable: true });
    (hasPermission as jest.Mock).mockResolvedValue(0);
    request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
  });

  afterEach(() => {
    Object.defineProperty(Platform, 'Version', { value: originalVersion, configurable: true });
    (hasPermission as jest.Mock).mockResolvedValue(1);
    request.mockRestore();
  });

  test('asks once there’s a saved location', async () => {
    await mount();
    expect(request).toHaveBeenCalledWith('android.permission.POST_NOTIFICATIONS');
  });

  test('waits until there’s a saved location', async () => {
    (useLocations as jest.Mock).mockReturnValue({ locations: [], loading: false });
    await mount();
    expect(request).not.toHaveBeenCalled();
  });

  test('never asks twice, even after being declined', async () => {
    request.mockResolvedValue('denied');
    await askForNotificationsOnce();
    await askForNotificationsOnce();
    expect(request).toHaveBeenCalledTimes(1);
  });

  test('doesn’t ask when already allowed', async () => {
    (hasPermission as jest.Mock).mockResolvedValue(1);
    await askForNotificationsOnce();
    expect(request).not.toHaveBeenCalled();
  });

  test('doesn’t ask before Android 13, which has no prompt', async () => {
    Object.defineProperty(Platform, 'Version', { value: 32, configurable: true });
    await askForNotificationsOnce();
    expect(request).not.toHaveBeenCalled();
  });

  test('prompts take turns', async () => {
    const order: string[] = [];
    let finishFirst!: () => void;
    const first = oneAtATime(() => new Promise<void>(resolve => {
      order.push('first starts');
      finishFirst = () => {
        order.push('first ends');
        resolve();
      };
    }));
    const second = oneAtATime(async () => {
      order.push('second starts');
    });

    await flush();
    expect(order).toEqual(['first starts']);
    finishFirst();
    await Promise.all([first, second]);
    expect(order).toEqual(['first starts', 'first ends', 'second starts']);
  });
});

describe('opening a tapped notification', () => {
  const openFromBackground = async (data: Record<string, string>) => {
    const opened = (onNotificationOpenedApp as jest.Mock).mock.calls[0][1];
    await ReactTestRenderer.act(async () => opened({ data }));
    await flush();
  };
  const pushed = () => navigation.dispatch.mock.calls.map(([action]) => action.payload);

  test('opens the location with its alert showing', async () => {
    await mount();
    await openFromBackground({ locationId: 'stillwater' });

    expect(pushed()).toEqual([
      { name: 'LocationDetail', params: { location: stillwater, alert: warning } },
    ]);
  });

  test('works when the tap is what launched the app', async () => {
    (getInitialNotification as jest.Mock).mockResolvedValueOnce({ data: { locationId: 'stillwater' } });
    await mount();
    expect(pushed()).toHaveLength(1);
  });

  test('waits for saved locations to load', async () => {
    (useLocations as jest.Mock).mockReturnValue({ locations: [], loading: true });
    (getInitialNotification as jest.Mock).mockResolvedValueOnce({ data: { locationId: 'stillwater' } });
    const renderer = await mount();
    expect(pushed()).toHaveLength(0);
    expect(navigation.navigate).not.toHaveBeenCalled();

    (useLocations as jest.Mock).mockReturnValue({ locations: [stillwater], loading: false });
    await ReactTestRenderer.act(async () => renderer.update(<Harness />));
    await flush();
    expect(pushed()).toHaveLength(1);
  });

  test('waits for the navigator', async () => {
    (getInitialNotification as jest.Mock).mockResolvedValueOnce({ data: { locationId: 'stillwater' } });
    const renderer = await mount(false);
    expect(pushed()).toHaveLength(0);

    await ReactTestRenderer.act(async () => renderer.update(<Harness ready />));
    await flush();
    expect(pushed()).toHaveLength(1);
  });

  test('goes to the dashboard for a location that’s been removed', async () => {
    await mount();
    await openFromBackground({ locationId: 'gone' });

    expect(pushed()).toHaveLength(0);
    expect(navigation.navigate).toHaveBeenCalledWith('Dashboard');
  });

  test('goes to the dashboard if the alert check fails, instead of looking all clear', async () => {
    (fetchTopAlerts as jest.Mock).mockResolvedValue({ alerts: {}, failedCount: 1 });
    await mount();
    await openFromBackground({ locationId: 'stillwater' });

    expect(pushed()).toHaveLength(0);
    expect(navigation.navigate).toHaveBeenCalledWith('Dashboard');
  });

  test('opens the location without an alert if it has ended', async () => {
    (fetchTopAlerts as jest.Mock).mockResolvedValue({ alerts: {}, failedCount: 0 });
    await mount();
    await openFromBackground({ locationId: 'stillwater' });

    expect(pushed()).toEqual([
      { name: 'LocationDetail', params: { location: stillwater, alert: undefined } },
    ]);
  });

  test('says the alert ended when a late notification’s alert is gone', async () => {
    (fetchTopAlerts as jest.Mock).mockResolvedValue({ alerts: {}, allAlerts: {}, failedCount: 0 });
    await mount();
    await openFromBackground({
      locationId: 'stillwater',
      alertId: 'old-warning',
      event: 'Severe Thunderstorm Warning',
      ends: '2026-11-19T17:45:00Z',
    });

    expect(pushed()).toEqual([
      {
        name: 'LocationDetail',
        params: {
          location: stillwater,
          alert: undefined,
          endedAlert: { event: 'Severe Thunderstorm Warning', ends: '2026-11-19T17:45:00Z' },
        },
      },
    ]);
  });

  test('reads the alert from the title of a message sent before event and ends were added', async () => {
    (fetchTopAlerts as jest.Mock).mockResolvedValue({ alerts: {}, allAlerts: {}, failedCount: 0 });
    await mount();
    const opened = (onNotificationOpenedApp as jest.Mock).mock.calls[0][1];
    await ReactTestRenderer.act(async () =>
      opened({
        notification: { title: 'Severe Thunderstorm Warning - Los Angeles' },
        data: { locationId: 'stillwater', alertId: 'old-warning' },
      }),
    );
    await flush();

    expect(pushed()[0].params.endedAlert).toEqual({ event: 'Severe Thunderstorm Warning', ends: undefined });
  });

  test('an alert NWS reissued under a new id still counts as active', async () => {
    await mount();
    await openFromBackground({ locationId: 'stillwater', alertId: 'first-version', event: 'Tornado Warning' });

    expect(pushed()).toEqual([
      { name: 'LocationDetail', params: { location: stillwater, alert: warning } },
    ]);
  });

  test('ignores a notification that doesn’t name a location', async () => {
    await mount();
    await openFromBackground({});

    expect(pushed()).toHaveLength(0);
    expect(navigation.navigate).not.toHaveBeenCalled();
  });
});

describe('a notification while the app is open', () => {
  let alert: jest.SpyInstance;
  beforeEach(() => {
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => alert.mockRestore());

  const receive = async (message: object) => {
    const received = (onMessage as jest.Mock).mock.calls[0][1];
    await ReactTestRenderer.act(async () => received(message));
  };

  test('shows it, and View opens the location', async () => {
    await mount();
    await receive({
      notification: { title: 'Tornado Warning', body: 'Stillwater, OK' },
      data: { locationId: 'stillwater' },
    });

    const [title, body, buttons] = alert.mock.calls[0];
    expect(title).toBe('Tornado Warning');
    expect(body).toBe('Stillwater, OK');
    expect(buttons.map((button: { text: string }) => button.text)).toEqual(['Close', 'View']);

    await ReactTestRenderer.act(async () => buttons[1].onPress());
    await flush();
    expect(navigation.dispatch).toHaveBeenCalledTimes(1);
  });

  test('doesn’t show one whose alert has already ended', async () => {
    await mount();
    await receive({
      notification: { title: 'Severe Thunderstorm Warning - Los Angeles' },
      data: { locationId: 'stillwater', alertId: 'old', ends: '2000-01-01T00:00:00Z' },
    });

    expect(alert).not.toHaveBeenCalled();
  });

  test('shows one whose alert is still going', async () => {
    await mount();
    await receive({
      notification: { title: 'Tornado Warning - Stillwater' },
      data: { locationId: 'stillwater', alertId: 'new', ends: '2999-01-01T00:00:00Z' },
    });

    expect(alert).toHaveBeenCalledTimes(1);
  });

  test('has no View button without a location', async () => {
    await mount();
    await receive({ notification: { title: 'Tornado Warning' }, data: {} });

    const buttons = alert.mock.calls[0][2];
    expect(buttons.map((button: { text: string }) => button.text)).toEqual(['OK']);
  });
});
