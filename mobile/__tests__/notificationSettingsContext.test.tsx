
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

import {
  getAuth,
  onAuthStateChanged,
} from '@react-native-firebase/auth';

import {
  fetchNotificationSettings,
  updateNotificationSettings,
} from '../src/services/auth';

import {
  NotificationSettingsProvider,
  useNotificationSettings,
} from '../src/settings/NotificationSettingsContext';

import type { NotificationSettings, SavedLocation } from '../src/types';

jest.mock('../src/services/auth', () => ({
  fetchNotificationSettings: jest.fn(),
  updateNotificationSettings: jest.fn(),
}));

const mockFetchSettings =
  fetchNotificationSettings as jest.MockedFunction<
    typeof fetchNotificationSettings
  >;

const mockUpdateSettings =
  updateNotificationSettings as jest.MockedFunction<
    typeof updateNotificationSettings
  >;

const testLocation: SavedLocation = {
  id: 'location-1',
  city: 'Stillwater',
  state: 'Oklahoma',
  latitude: 36.1156,
  longitude: -97.0584,
  notificationsEnabled: true,
};

const defaultSettings: NotificationSettings = {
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

let currentContext:
  | ReturnType<typeof useNotificationSettings>
  | undefined;

function TestConsumer() {
  currentContext = useNotificationSettings();
  return null;
}

function renderProvider() {
  return TestRenderer.create(
    <NotificationSettingsProvider>
      <TestConsumer />
    </NotificationSettingsProvider>,
  );
}

function signInTestUser() {
  const auth = getAuth() as unknown as {
    currentUser: { uid: string } | null;
  };

  auth.currentUser = { uid: 'test-user' };

  (onAuthStateChanged as jest.Mock).mockImplementation(
    (_auth, callback) => {
      callback({ uid: 'test-user' });
      return jest.fn();
    },
  );
}

describe('NotificationSettingsProvider location synchronization', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    currentContext = undefined;

    signInTestUser();

    mockUpdateSettings.mockResolvedValue(undefined);
  });

  test('preserves a disabled location preference after loading and synchronization', async () => {
    mockFetchSettings.mockResolvedValue({
      ...defaultSettings,
      locations: {
        'location-1': false,
      },
    });

    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = renderProvider();
      await Promise.resolve();
    });

    expect(currentContext?.settings.locations['location-1']).toBe(false);

    await act(async () => {
      await currentContext!.syncLocations([testLocation]);
    });

    expect(currentContext?.settings.locations['location-1']).toBe(false);
    expect(mockUpdateSettings).not.toHaveBeenCalled();

    await act(async () => {
        renderer!.unmount();
    });
  });

  test('waits for an in-progress settings request before synchronizing locations', async () => {
    let resolveSettings!: (settings: NotificationSettings) => void;

    mockFetchSettings.mockReturnValue(
      new Promise(resolve => {
        resolveSettings = resolve;
      }),
    );

    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = renderProvider();
      await Promise.resolve();
    });

    let syncPromise!: Promise<void>;

    await act(async () => {
      syncPromise = currentContext!.syncLocations([testLocation]);
      await Promise.resolve();
    });

    expect(mockFetchSettings).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSettings({
        ...defaultSettings,
        locations: {
          'location-1': false,
        },
      });

      await syncPromise;
    });

    expect(currentContext?.settings.locations['location-1']).toBe(false);
    expect(mockUpdateSettings).not.toHaveBeenCalled();

    await act(async () => {
        renderer!.unmount();
    });
  });

  test('removes deleted locations from preferences and favorites', async () => {
    mockFetchSettings.mockResolvedValue({
      ...defaultSettings,
      locations: {
        'location-1': true,
        'deleted-location': false,
      },
      favorites: ['location-1', 'deleted-location'],
      favoritesOnly: true,
    });

    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = renderProvider();
      await Promise.resolve();
    });

    await act(async () => {
      await currentContext!.syncLocations([testLocation]);
    });

    expect(currentContext?.settings.locations).toEqual({
      'location-1': true,
    });

    expect(currentContext?.settings.favorites).toEqual([
      'location-1',
    ]);

    expect(currentContext?.settings.favoritesOnly).toBe(true);

    expect(mockUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        locations: {
          'location-1': true,
        },
        favorites: ['location-1'],
        favoritesOnly: true,
      }),
    );

    await act(async () => {
        renderer!.unmount();
    });
  });

  test('keeps favorites-only enabled when the last favorite is deleted', async () => {
    mockFetchSettings.mockResolvedValue({
      ...defaultSettings,
      locations: {
        'deleted-location': true,
      },
      favorites: ['deleted-location'],
      favoritesOnly: true,
    });

    let renderer: TestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = renderProvider();
      await Promise.resolve();
    });

    await act(async () => {
      await currentContext!.syncLocations([]);
    });

    expect(currentContext?.settings.locations).toEqual({});
    expect(currentContext?.settings.favorites).toEqual([]);
    expect(currentContext?.settings.favoritesOnly).toBe(true);

    expect(mockUpdateSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        locations: {},
        favorites: [],
        favoritesOnly: true,
      }),
    );

    await act(async () => {
        renderer!.unmount();
    });
  });
});
