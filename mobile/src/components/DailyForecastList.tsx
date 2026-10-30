import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, ThemeColors, typography } from '../constants/theme';
import { useThemedStyles } from '../theme/ThemeContext';
import type { DailyForecast, WeatherAlert } from '../types';
import { AlertBadge } from './AlertBadge';
import { WeatherIcon } from './WeatherIcon';

// The week as lean rows, nothing to open: the day, the NWS's few words for
// it, the high and low, and the rain chance when it's 20% or more (the NWS
// doesn't mention less). The first day carries the location's alert, so
// the forecast shows when there's something to plan around.

const RAIN_SHOWN = 20;

export function DailyForecastList({ days, alert }: { days: DailyForecast[]; alert?: WeatherAlert }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      {days.map((day, i) => (
        <View
          key={i}
          style={[styles.row, i > 0 && styles.divider]}
          accessible
          accessibilityLabel={[
            `${day.label}: ${day.shortForecast}`,
            day.highF !== undefined ? `high ${day.highF}°` : '',
            day.lowF !== undefined ? `low ${day.lowF}°` : '',
            day.precipitationChance >= RAIN_SHOWN ? `${day.precipitationChance}% chance of rain` : '',
            i === 0 && alert ? `Active alert: ${alert.headline}` : '',
          ].filter(Boolean).join(', ')}
        >
          <View style={styles.line}>
            <WeatherIcon condition={day.condition} size={30} />
            <View style={styles.text}>
              <Text style={styles.day}>{day.label}</Text>
              <Text style={styles.words} numberOfLines={2}>{day.shortForecast}</Text>
            </View>
            {/* High and low in fixed columns so they line up down the list;
                an evening "Tonight" leaves the high blank. */}
            <View style={styles.right}>
              <View style={styles.temps}>
                <Text style={[styles.temp, styles.high]}>{day.highF !== undefined ? `↑${day.highF}°` : ''}</Text>
                <Text style={[styles.temp, styles.low]}>{day.lowF !== undefined ? `↓${day.lowF}°` : ''}</Text>
              </View>
              {day.precipitationChance >= RAIN_SHOWN && <Text style={styles.rain}>{day.precipitationChance}%</Text>}
            </View>
          </View>
          {i === 0 && alert && (
            <View style={styles.alertRow}>
              <AlertBadge alert={alert} />
              <Text style={styles.alertText} numberOfLines={1}>{alert.headline}</Text>
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const ICON = 30;

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  row: { paddingVertical: 6, paddingHorizontal: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  text: { flex: 1, minWidth: 0 },
  day: { ...typography.body, fontFamily: fonts.semiBold, lineHeight: 19, color: colors.text },
  words: { ...typography.bodySmall, lineHeight: 17, color: colors.textMuted },
  right: { alignItems: 'flex-end' },
  temps: { flexDirection: 'row', gap: spacing.sm },
  temp: { ...typography.body, fontFamily: fonts.semiBold, lineHeight: 19, width: 42, textAlign: 'right', fontVariant: ['tabular-nums'] },
  high: { color: colors.text },
  low: { color: colors.textMuted },
  rain: { ...typography.caption, fontFamily: fonts.semiBold, fontSize: 12.5, color: colors.rain },
  alertRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.sm,
    rowGap: spacing.xs,
    marginLeft: ICON + 10,
    marginTop: 2,
    marginBottom: 4,
  },
  alertText: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.text, flexShrink: 1 },
});
