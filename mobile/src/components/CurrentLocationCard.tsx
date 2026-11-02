import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { CurrentLocationState } from '../locations/useCurrentLocation';
import { alertColorKey, alertLevel  } from '../utils/alertLevel';
import { alertEnds, formatUntil } from '../utils/alertTime';
import { AlertLevelIcon } from './AlertBadge';
import { SkyCard, skyText } from './SkyCard';
import { WeatherIcon } from './WeatherIcon';

// The weather where the phone is, at the top of the dashboard: a compact
// sky card once it's loaded, otherwise a plain card saying what's needed.

interface Props {
  state: CurrentLocationState;
  onPress: () => void;
  onRetry: () => void;
  onAllow: () => void;
  onHide: () => void;
}

export function CurrentLocationCard({ state, onPress, onRetry, onAllow, onHide }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  if (state.status === 'off') return null;

  if (state.status === 'ready') {
    const { location, weather, alert } = state;
    const { snapshot } = weather;
    const place = location.state ? `${location.city}, ${location.state}` : location.city;
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.skyWrapper, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Current location, ${place}. ${Math.round(snapshot.temperatureF)} degrees, ${snapshot.shortForecast}.${
          alert ? ` Active alert: ${alert.headline}` : ''
        }`}
      >
        <SkyCard condition={snapshot.condition} compact style={alert ? styles.skyAttached : undefined}>
          <View style={styles.skyRow}>
            <WeatherIcon condition={snapshot.condition} size={64} onSky />
            <View style={styles.skyText}>
              <Text style={styles.eyebrow}>Current location</Text>
              <Text style={styles.skyCity} numberOfLines={1}>{place}</Text>
              <Text style={styles.skyForecast} numberOfLines={1}>{snapshot.shortForecast}</Text>
            </View>
            <Text style={styles.skyTemp}>{Math.round(snapshot.temperatureF)}°</Text>
          </View>
        </SkyCard>
        {/* Alerts now already shows this alert in full, so here it's a
            quiet one-line reminder under the card. */}
        {alert && (
          <View style={styles.alertRow}>
            <AlertLevelIcon
              level={alertLevel(alert.headline)}
              color={colors.severity[alertColorKey(alert.headline)]}
              cutout={colors.surface}
              size={16}
            />
            <Text style={styles.alertText} numberOfLines={1}>
              {alert.headline}, {formatUntil(alertEnds(alert))}
            </Text>
          </View>
        )}
      </Pressable>
    );
  }

  const message = MESSAGES[state.status];
  const actions: { label: string; onPress: () => void; primary?: boolean }[] = {
    loading: [],
    'needs-permission': [{ label: 'Allow location', onPress: onAllow, primary: true }, { label: 'Not now', onPress: onHide }],
    blocked: [{ label: 'Open settings', onPress: () => Linking.openSettings(), primary: true }, { label: 'Not now', onPress: onHide }],
    unavailable: [{ label: 'Try again', onPress: onRetry, primary: true }],
    'outside-us': [{ label: 'Hide', onPress: onHide }],
    failed: [{ label: 'Try again', onPress: onRetry, primary: true }],
  }[state.status];

  return (
    <View style={styles.plainCard}>
      <Text style={styles.plainEyebrow}>Current location</Text>
      <Text style={styles.plainMessage}>{message}</Text>
      {actions.length > 0 && (
        <View style={styles.actions}>
          {actions.map(action => (
            <Pressable
              key={action.label}
              onPress={action.onPress}
              style={({ pressed }) => [styles.action, action.primary && styles.actionPrimary, pressed && styles.pressed]}
              accessibilityRole="button"
            >
              <Text style={[styles.actionText, action.primary && styles.actionTextPrimary]}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

const MESSAGES: Record<Exclude<CurrentLocationState['status'], 'off' | 'ready'>, string> = {
  loading: 'Finding your location…',
  'needs-permission': 'Allow location access to see the weather where you are. You can turn this card off in Settings.',
  blocked: 'Location access is off for Partly Cloudy. Turn it on in your phone’s settings to see the weather where you are.',
  unavailable: 'Couldn’t find your location. Check that location is turned on for your phone.',
  'outside-us': 'Your location is outside the US. Forecasts come from the National Weather Service, which covers the US only.',
  failed: 'Couldn’t load the weather for your location.',
};

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  pressed: { opacity: 0.7 },
  skyWrapper: { marginBottom: spacing.sm },
  skyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.md,
  },
  skyText: { flex: 1, gap: 1 },
  eyebrow: { ...typography.label, ...skyText, opacity: 0.85 },
  skyCity: { ...typography.h2, ...skyText },
  skyForecast: { ...typography.caption, ...skyText, opacity: 0.9 },
  skyTemp: { ...typography.display, fontSize: 40, letterSpacing: -1, ...skyText },
  skyAttached: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colors.border,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
  alertText: { ...typography.bodySmall, fontFamily: fonts.semiBold, fontSize: 13.5, color: colors.text, flexShrink: 1 },
  plainCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.xs,
  },
  plainEyebrow: { ...typography.label, color: colors.textMuted },
  plainMessage: { ...typography.body, color: colors.text },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  action: {
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  actionText: { ...typography.caption, fontFamily: fonts.semiBold, color: colors.text },
  actionTextPrimary: { color: colors.onAccent },
});
