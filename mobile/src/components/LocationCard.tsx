import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { SavedLocation, WeatherAlert, WeatherSnapshot } from '../types';
import { WeatherIcon } from './WeatherIcon';

interface Props {
  location: SavedLocation;
  snapshot?: WeatherSnapshot;
  activeAlert?: WeatherAlert;
  weatherLoading?: boolean; // first load still in flight
  isFavorite: boolean;
  onPress: () => void;
}

export function LocationCard({ location, snapshot, activeAlert, weatherLoading, isFavorite, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        activeAlert && {
          borderLeftWidth: ALERT_BORDER_WIDTH,
          borderLeftColor: colors.severity[activeAlert.severity],
          // Take the wider border out of the padding so the text lines up
          // with cards that have no alert.
          paddingLeft: spacing.md - (ALERT_BORDER_WIDTH - 1),
        },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${location.city}, ${location.state}.${isFavorite ? ' Favorite.' : ''} ${
        activeAlert ? `Active alert: ${activeAlert.headline}` : 'No active alerts'
      }`}
    >
      <View style={styles.headerRow}>
        <Text style={styles.cityText}>
          {location.city}, {location.state}
        </Text>
        {snapshot && (
          <View style={styles.tempGroup}>
            <WeatherIcon condition={snapshot.condition} size={36} />
            <Text style={styles.tempText}>{Math.round(snapshot.temperatureF)}°F</Text>
          </View>
        )}
      </View>

      {snapshot ? (
        <Text style={styles.forecastText}>{snapshot.shortForecast}</Text>
      ) : (
        <Text style={styles.mutedText}>{weatherLoading ? 'Loading weather…' : 'Weather unavailable'}</Text>
      )}

      {activeAlert && (
        <View style={styles.alertPill}>
          <Text
            style={[styles.alertText, { color: colors.severity[activeAlert.severity] }]}
            numberOfLines={1}
          >
            {activeAlert.headline}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const ALERT_BORDER_WIDTH = 4;

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.7 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cityText: { ...typography.h2, color: colors.text, flexShrink: 1 },
  // The icon's own padding keeps it from crowding the temperature.
  tempGroup: { flexDirection: 'row', alignItems: 'center', marginVertical: -6 },
  tempText: { ...typography.h2, color: colors.text },
  forecastText: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  mutedText: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.xs,
    fontFamily: fonts.italic,
  },
  alertPill: {
    marginTop: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceAlt,
  },
  alertText: { ...typography.caption, fontFamily: fonts.bold },
});
