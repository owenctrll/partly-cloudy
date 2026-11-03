import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  fetchCurrentLocation,
  hasLocationPermission,
  LocationUnavailableError,
  OutsideUSError,
  requestLocationPermission,
} from '../services/currentLocation';
import { fetchActiveAlerts, fetchWeather } from '../services/weather';
import { useDashboardSettings } from '../settings/DashboardSettingsContext';
import type { LocationWeather, SavedLocation, WeatherAlert } from '../types';

// Weather where the phone is, for the dashboard's current-location card.
//
// The location prompt is shown on its own the first time the dashboard
// opens. If the user says no, the card offers a button to ask again (or to
// open system settings once Android stops asking).

export type CurrentLocationState =
  | { status: 'off' } // turned off in Settings
  | { status: 'loading' }
  | { status: 'needs-permission' }
  | { status: 'blocked' } // only system settings can allow it now
  | { status: 'unavailable' } // location is off on the phone, or no fix
  | { status: 'outside-us' }
  | { status: 'failed' }
  // alertsFailed: the weather loaded but the alert check didn't, which must
  // never read as "no alerts".
  | { status: 'ready'; location: SavedLocation; weather: LocationWeather; alert?: WeatherAlert; alertsFailed: boolean };

export function useCurrentLocation() {
  const { loaded, showCurrentLocation, askedForLocation, markAskedForLocation } = useDashboardSettings();
  const [state, setState] = useState<CurrentLocationState>({ status: 'loading' });
  // Bumped per load, so an older load that finishes late (a cached fix
  // still running when a refresh asks for a fresh one) can't overwrite it.
  const latestLoad = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  const load = useCallback(async (fresh = false, background = false) => {
    const loadId = ++latestLoad.current;
    const stale = () => loadId !== latestLoad.current;
    if (!(await hasLocationPermission())) {
      if (stale()) return;
      setState({ status: 'needs-permission' });
      return;
    }
    // On a refresh, keep showing the last weather until the new one arrives.
    setState(prev => (prev.status === 'ready' ? prev : { status: 'loading' }));
    try {
      const location = await fetchCurrentLocation(fresh);
      const [weather, alerts] = await Promise.all([
        fetchWeather(location),
        // The card still works without alerts, but says it couldn't check.
        fetchActiveAlerts(location).catch(e => {
          console.warn(e);
          return null;
        }),
      ]);
      if (stale()) return;
      setState(prev => ({
        status: 'ready',
        location,
        weather,
        // A failed check shouldn't hide a warning that was already showing.
        alert: alerts ? alerts[0] : prev.status === 'ready' ? prev.alert : undefined,
        alertsFailed: alerts === null,
      }));
    } catch (e) {
      if (stale()) return;
      console.warn('Couldn’t load current location', e);
      // A brief problem shouldn't replace the card with an error or hide a warning
      // it's showing, so the card stays, marked as not checked. Someone refreshing
      // by hand does need to hear that the phone's location is off.
      const keepCard =
        stateRef.current.status === 'ready' &&
        !(e instanceof OutsideUSError) &&
        (background || !(e instanceof LocationUnavailableError));
      if (keepCard) {
        setState(prev => (prev.status === 'ready' ? { ...prev, alertsFailed: true } : prev));
      } else if (e instanceof OutsideUSError) setState({ status: 'outside-us' });
      else if (e instanceof LocationUnavailableError) setState({ status: 'unavailable' });
      else setState({ status: 'failed' });
    }
  }, []);

  const requestPermission = useCallback(async () => {
    markAskedForLocation();
    const result = await requestLocationPermission();
    if (result === 'granted') await load();
    else setState({ status: result === 'blocked' ? 'blocked' : 'needs-permission' });
  }, [load, markAskedForLocation]);

  // Read in the effect below without rerunning it once the prompt is marked
  // as shown.
  const askedRef = useRef(askedForLocation);
  askedRef.current = askedForLocation;

  // First load, and again whenever the setting is turned back on.
  useEffect(() => {
    if (!loaded || !showCurrentLocation) return;
    (async () => {
      if (!askedRef.current && !(await hasLocationPermission())) await requestPermission();
      else await load();
    })();
  }, [loaded, showCurrentLocation, load, requestPermission]);

  // Back from system settings: pick up a permission that was just allowed.
  useEffect(() => {
    if (!showCurrentLocation) return;
    const subscription = AppState.addEventListener('change', next => {
      const { status } = stateRef.current;
      if (next === 'active' && (status === 'blocked' || status === 'needs-permission' || status === 'unavailable')) {
        load();
      }
    });
    return () => subscription.remove();
  }, [showCurrentLocation, load]);

  return {
    state: showCurrentLocation ? state : ({ status: 'off' } as const),
    // Pull-to-refresh and "Try again" get a new position, unless the card is
    // turned off: then the phone's location isn't read at all.
    refresh: () => (showCurrentLocation ? load(true) : Promise.resolve()),
    // A position from the last few minutes is fine here, and it saves battery.
    // Cards waiting on a permission or a location setting have their own check
    // above.
    refreshInBackground: () => {
      const { status } = stateRef.current;
      if (showCurrentLocation && (status === 'ready' || status === 'failed')) load(false, true);
    },
    requestPermission,
  };
}
