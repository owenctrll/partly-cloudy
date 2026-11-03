import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useThemedStyles } from '../theme/ThemeContext';
import { SavedLocation, WeatherAlert, WeatherSnapshot } from '../types';
import { AlertBadge } from './AlertBadge';
import { WeatherIcon } from './WeatherIcon';

// One row of a dashboard list. The rows of a list share one card, divided
// by lines, so `position` says which corners to round and where the
// dividers go. An alert shows as its level badge and name, not a color
// stripe, so it doesn't rely on color.

export type RowPosition = 'only' | 'first' | 'middle' | 'last';

interface Props {
  location: SavedLocation;
  snapshot?: WeatherSnapshot;
  activeAlert?: WeatherAlert;
  moreAlerts?: number; // active alerts besides activeAlert
  weatherLoading?: boolean; // first load still in flight
  isFavorite: boolean;
  position: RowPosition;
  onPress: () => void;
}

export function LocationCard({ location, snapshot, activeAlert, moreAlerts = 0, weatherLoading, isFavorite, position, onPress }: Props) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        (position === 'first' || position === 'only') && styles.top,
        (position === 'last' || position === 'only') && styles.bottom,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${location.city}, ${location.state}.${isFavorite ? ' Favorite.' : ''}${
        snapshot ? ` ${Math.round(snapshot.temperatureF)} degrees, ${snapshot.shortForecast}.` : ''
      } ${activeAlert ? `Active alert: ${activeAlert.headline}${moreAlerts > 0 ? `, and ${moreAlerts} more` : ''}` : 'No active alerts'}`}
    >
      <View style={styles.mainRow}>
        <View style={styles.icon}>
          {snapshot && <WeatherIcon condition={snapshot.condition} size={36} />}
        </View>
        <View style={styles.text}>
          <Text style={styles.cityText} numberOfLines={1}>
            {location.city}, {location.state}
          </Text>
          {snapshot ? (
            <Text style={styles.forecastText} numberOfLines={1}>{snapshot.shortForecast}</Text>
          ) : (
            <Text style={styles.mutedText}>{weatherLoading ? 'Loading weather…' : 'Weather unavailable'}</Text>
          )}
        </View>
        {snapshot && <Text style={styles.tempText}>{Math.round(snapshot.temperatureF)}°F</Text>}
      </View>

      {activeAlert && (
        <View style={styles.alertRow}>
          <AlertBadge alert={activeAlert} />
          <Text style={styles.alertText} numberOfLines={1}>
            {activeAlert.headline}{moreAlerts > 0 ? ` +${moreAlerts} more` : ''}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const ICON = 36;

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  // Every row draws its sides and a top line, which is the divider between
  // rows; the first row's top line is the card's edge.
  row: {
    backgroundColor: colors.surface,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: 14,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  top: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  bottom: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: radius.md,
    borderBottomRightRadius: radius.md,
    marginBottom: spacing.sm,
  },
  pressed: { opacity: 0.7 },
  mainRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  icon: { width: ICON, height: ICON },
  text: { flex: 1, minWidth: 0 },
  cityText: { ...typography.h2, fontFamily: fonts.heading, fontSize: 17, color: colors.text },
  forecastText: { ...typography.bodySmall, fontSize: 14, color: colors.textMuted },
  mutedText: { ...typography.bodySmall, fontSize: 14, color: colors.textMuted, fontFamily: fonts.italic },
  tempText: { ...typography.h2, fontFamily: fonts.heading, fontSize: 17, color: colors.text },
  // Lines up with the city name, past the icon.
  alertRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    columnGap: spacing.sm,
    marginTop: spacing.xs + 2,
    marginLeft: ICON + spacing.sm + 2,
  },
  alertText: { ...typography.body, fontFamily: fonts.semiBold, fontSize: 14, color: colors.text, flexShrink: 1 },
});
