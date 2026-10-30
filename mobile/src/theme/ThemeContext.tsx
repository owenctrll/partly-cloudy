import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenTint, ThemeColors, tintedColors } from '../constants/theme';
import { loadJSON, saveJSON, STORAGE_KEYS } from '../services/storage';

// 'system' follows the phone's dark/light setting. Choosing a mode in the
// app overrides it, and the choice is saved on the device.
export type ThemePreference = 'system' | 'light' | 'dark';
export type ColorScheme = 'light' | 'dark';

interface ThemeContextValue {
  colors: ThemeColors;
  scheme: ColorScheme;
  tint: ScreenTint;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  toggleScheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// The focused screen's tint, so App can paint the strip behind the status
// bar to match the top of that screen. Kept apart from ThemeContext so a
// tint change doesn't re-render every themed component.
interface ScreenTopValue {
  topColor: string;
  claim: (owner: object, tint: ScreenTint) => void;
  release: (owner: object) => void;
}
const ScreenTopContext = createContext<ScreenTopValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    loadJSON<ThemePreference>(STORAGE_KEYS.themePreference).then(stored => {
      if (stored === 'system' || stored === 'light' || stored === 'dark') setPreferenceState(stored);
    });
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    saveJSON(STORAGE_KEYS.themePreference, next);
  }, []);

  // Dark is the original design, so it's the fallback when the system
  // doesn't report a scheme.
  const scheme: ColorScheme =
    preference === 'system' ? (systemScheme === 'light' ? 'light' : 'dark') : preference;

  const value = useMemo<ThemeContextValue>(
    () => ({
      colors: tintedColors(scheme, 'cloudy'),
      scheme,
      tint: 'cloudy',
      preference,
      setPreference,
      toggleScheme: () => setPreference(scheme === 'light' ? 'dark' : 'light'),
    }),
    [scheme, preference, setPreference],
  );

  // A tinted screen claims the top strip while it's focused. Screens
  // without a sky claim nothing, so the strip falls back to the plain
  // background. The owner check stops a screen that's leaving from undoing
  // the claim of the screen that's arriving, whichever event comes first.
  const [claimed, setClaimed] = useState<{ owner: object; tint: ScreenTint } | null>(null);
  const claim = useCallback((owner: object, tint: ScreenTint) => setClaimed({ owner, tint }), []);
  const release = useCallback((owner: object) => setClaimed(c => (c?.owner === owner ? null : c)), []);
  const top = useMemo<ScreenTopValue>(
    () => ({
      topColor: claimed ? tintedColors(scheme, claimed.tint).wash : tintedColors(scheme, 'cloudy').background,
      claim,
      release,
    }),
    [claimed, scheme, claim, release],
  );

  return (
    <ThemeContext.Provider value={value}>
      <ScreenTopContext.Provider value={top}>{children}</ScreenTopContext.Provider>
    </ThemeContext.Provider>
  );
}

/**
 * The active palette. Pass a tint to get that sky's colors instead, for a
 * screen that styles itself before its own SkyTintProvider applies.
 */
export function useTheme(tint?: ScreenTint): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  const tinted = useMemo(
    () => (ctx && tint && tint !== ctx.tint ? { ...ctx, tint, colors: tintedColors(ctx.scheme, tint) } : ctx),
    [ctx, tint],
  );
  if (!tinted) throw new Error('useTheme must be used inside <ThemeProvider>');
  return tinted;
}

/** Gives everything inside it the colors for `tint`. */
export function SkyTintProvider({ tint, children }: { tint: ScreenTint; children: React.ReactNode }) {
  const value = useTheme(tint);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The color for the strip behind the status bar (see ScreenTopContext). */
export function useScreenTopColor(): string {
  const ctx = useContext(ScreenTopContext);
  if (!ctx) throw new Error('useScreenTopColor must be used inside <ThemeProvider>');
  return ctx.topColor;
}

/** Makes the status bar strip match this screen's tint while it's focused. */
export function useClaimScreenTint(tint: ScreenTint) {
  const ctx = useContext(ScreenTopContext);
  if (!ctx) throw new Error('useClaimScreenTint must be used inside <ThemeProvider>');
  const { claim, release } = ctx;
  useFocusEffect(
    useCallback(() => {
      const owner = {};
      claim(owner, tint);
      return () => release(owner);
    }, [claim, release, tint]),
  );
}

/**
 * The same for a screen outside the navigator (the login screen), which
 * has no focus to follow: it claims the strip while it's on screen.
 */
export function useClaimTintWhileMounted(tint: ScreenTint) {
  const ctx = useContext(ScreenTopContext);
  if (!ctx) throw new Error('useClaimTintWhileMounted must be used inside <ThemeProvider>');
  const { claim, release } = ctx;
  useEffect(() => {
    const owner = {};
    claim(owner, tint);
    return () => release(owner);
  }, [claim, release, tint]);
}

/**
 * Builds a component's StyleSheet from the active palette, rebuilt only when
 * the theme changes. Define `makeStyles` at module scope so it's stable.
 */
export function useThemedStyles<T>(makeStyles: (colors: ThemeColors) => T, tint?: ScreenTint): T {
  const { colors } = useTheme(tint);
  return useMemo(() => makeStyles(colors), [makeStyles, colors]);
}
