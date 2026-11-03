import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

// Keeps a screen's weather current while someone is looking at it: every few
// minutes, and on coming back to it if it's been a little while. Nothing runs
// while the app is in the background or another screen is on top.

export const AUTO_REFRESH_EVERY_MS = 5 * 60 * 1000;
// Glancing at another app or opening a location and coming straight back
// shouldn't refetch every saved place.
export const AUTO_REFRESH_RETURN_GAP_MS = 60 * 1000;

export function useAutoRefresh(refresh: () => void, enabled = true) {
  const focused = useIsFocused();
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const lastRun = useRef(Date.now());

  useEffect(() => {
    if (!focused || !enabled) return;
    let timer: ReturnType<typeof setInterval> | undefined;

    const run = () => {
      lastRun.current = Date.now();
      refreshRef.current();
    };
    const stop = () => clearInterval(timer);
    const start = () => {
      stop();
      if (Date.now() - lastRun.current >= AUTO_REFRESH_RETURN_GAP_MS) run();
      timer = setInterval(run, AUTO_REFRESH_EVERY_MS);
    };

    if (AppState.currentState === 'active') start();
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active') start();
      else stop();
    });
    return () => {
      stop();
      subscription.remove();
    };
  }, [focused, enabled]);
}
