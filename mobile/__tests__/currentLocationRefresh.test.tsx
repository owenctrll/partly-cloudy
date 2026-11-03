import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  fetchCurrentLocation,
  hasLocationPermission,
  LocationUnavailableError,
  OutsideUSError,
} from '../src/services/currentLocation';
import { fetchActiveAlerts, fetchWeather } from '../src/services/weather';
import { useCurrentLocation } from '../src/locations/useCurrentLocation';

jest.mock('../src/services/currentLocation', () => {
  class LocationUnavailable extends Error {}
  class OutsideUS extends Error {}
  return {
    fetchCurrentLocation: jest.fn(),
    hasLocationPermission: jest.fn(),
    requestLocationPermission: jest.fn(),
    LocationUnavailableError: LocationUnavailable,
    OutsideUSError: OutsideUS,
  };
});
jest.mock('../src/services/weather', () => ({ fetchActiveAlerts: jest.fn(), fetchWeather: jest.fn() }));
jest.mock('../src/settings/DashboardSettingsContext', () => {
  // One object, like the real context: a new function each render would
  // restart the hook's first load every time.
  const settings = {
    loaded: true,
    showCurrentLocation: true,
    askedForLocation: true,
    markAskedForLocation: jest.fn(),
  };
  return { useDashboardSettings: () => settings };
});

const stillwater = { id: 'current', city: 'Stillwater', state: 'OK' };
const warning = { id: 'alert-1', headline: 'Tornado Warning' };
const sunny = { snapshot: { condition: 'clear' } };

let hook: ReturnType<typeof useCurrentLocation>;
function Harness() {
  hook = useCurrentLocation();
  return null;
}

let renderer: ReactTestRenderer.ReactTestRenderer;
// Two steps, because effects only run once the first act finishes.
const settle = async (action: () => unknown) => {
  await ReactTestRenderer.act(async () => {
    await action();
  });
  await ReactTestRenderer.act(async () => {
    await new Promise<void>(resolve => setImmediate(resolve));
  });
};

// Starts with the card showing a Tornado Warning.
async function mountWithWarning() {
  await settle(() => {
    renderer = ReactTestRenderer.create(<Harness />);
  });
  expect(hook.state).toMatchObject({ status: 'ready', alert: warning, alertsFailed: false });
}

describe('refreshing the current location card', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    (hasLocationPermission as jest.Mock).mockResolvedValue(true);
    (fetchCurrentLocation as jest.Mock).mockReset().mockResolvedValue(stillwater);
    (fetchWeather as jest.Mock).mockReset().mockResolvedValue(sunny);
    (fetchActiveAlerts as jest.Mock).mockReset().mockResolvedValue([warning]);
  });

  afterEach(async () => {
    await settle(() => renderer.unmount());
    jest.restoreAllMocks();
  });

  it.each([
    ['pull-to-refresh', () => hook.refresh()],
    ['automatic refresh', () => hook.refreshInBackground()],
  ])('keeps the card and its warning when a %s fails', async (_, refresh) => {
    await mountWithWarning();
    (fetchWeather as jest.Mock).mockRejectedValue(new Error('offline'));
    await settle(refresh);
    expect(hook.state).toMatchObject({ status: 'ready', alert: warning, alertsFailed: true });
  });

  it('keeps the warning when only the alert check fails', async () => {
    await mountWithWarning();
    (fetchActiveAlerts as jest.Mock).mockRejectedValue(new Error('offline'));
    await settle(() => hook.refresh());
    expect(hook.state).toMatchObject({ status: 'ready', alert: warning, alertsFailed: true });
  });

  it('clears the warning once a check says it has ended', async () => {
    await mountWithWarning();
    (fetchActiveAlerts as jest.Mock).mockResolvedValue([]);
    await settle(() => hook.refresh());
    expect(hook.state).toMatchObject({ status: 'ready', alert: undefined, alertsFailed: false });
  });

  it('tells someone refreshing by hand that location is off', async () => {
    await mountWithWarning();
    (fetchCurrentLocation as jest.Mock).mockRejectedValue(new LocationUnavailableError('no fix'));
    await settle(() => hook.refresh());
    expect(hook.state).toEqual({ status: 'unavailable' });
  });

  it('keeps the card when an automatic refresh gets no position', async () => {
    await mountWithWarning();
    (fetchCurrentLocation as jest.Mock).mockRejectedValue(new LocationUnavailableError('no fix'));
    await settle(() => hook.refreshInBackground());
    expect(hook.state).toMatchObject({ status: 'ready', alert: warning, alertsFailed: true });
  });

  it.each([
    ['pull-to-refresh', () => hook.refresh()],
    ['automatic refresh', () => hook.refreshInBackground()],
  ])('says so when a %s finds the phone outside the US', async (_, refresh) => {
    await mountWithWarning();
    (fetchCurrentLocation as jest.Mock).mockRejectedValue(new OutsideUSError('no forecast'));
    await settle(refresh);
    expect(hook.state).toEqual({ status: 'outside-us' });
  });

  it('shows the error when there was no card to keep', async () => {
    (fetchWeather as jest.Mock).mockRejectedValue(new Error('offline'));
    await settle(() => {
      renderer = ReactTestRenderer.create(<Harness />);
    });
    expect(hook.state).toEqual({ status: 'failed' });
  });
});
