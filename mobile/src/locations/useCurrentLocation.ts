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
  | { status: 'ready'; location: SavedLocation; weather: LocationWeather; alert?: WeatherAlert };

export function useCurrentLocation() {
  const { loaded, showCurrentLocation, askedForLocation, markAskedForLocation } = useDashboardSettings();
  const [state, setState] = useState<CurrentLocationState>({ status: 'loading' });

  const load = useCallback(async (fresh = false) => {
    if (!(await hasLocationPermission())) {
      setState({ status: 'needs-permission' });
      return;
    }
    // On a refresh, keep showing the last weather until the new one arrives.
    setState(prev => (prev.status === 'ready' ? prev : { status: 'loading' }));
    try {
      const location = await fetchCurrentLocation(fresh);
      const [weather, alerts] = await Promise.all([
        fetchWeather(location),
        // The card still works without alerts.
        fetchActiveAlerts(location).catch(e => {
          console.warn(e);
          return [];
        }),
      ]);
      setState({ status: 'ready', location, weather, alert: alerts[0] });
    } catch (e) {
      console.warn('Couldn’t load current location', e);
      if (e instanceof OutsideUSError) setState({ status: 'outside-us' });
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
  const stateRef = useRef(state);
  stateRef.current = state;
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
    // Pull-to-refresh and "Try again" get a new position.
    refresh: () => load(true),
    requestPermission,
  };
}
