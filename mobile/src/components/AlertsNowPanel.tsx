import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fonts, radius, spacing, ThemeColors, typography } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { ALERT_LEVELS, alertLevel, compareAlerts } from '../utils/alertLevel';
import { formatUntil } from '../utils/alertTime';
import type { WeatherAlert } from '../types';
import { AlertBadge } from './AlertBadge';

// The top of the dashboard: every active alert across the user's places,
// most urgent first. The app is about alerts, so this comes before the
// weather. When there are none it shrinks to one calm line, and when the
// check failed it says so plainly: "couldn't check" must never look like
// "no alerts".

export interface AlertEntry {
  key: string;
  place: string; // "Stillwater, OK"
  isCurrentLocation: boolean;
  alert: WeatherAlert;
  onPress: () => void;
}

interface Props {
  entries: AlertEntry[];
  status: 'loading' | 'ready' | 'failed';
  placeCount: number; // places checked, for "No alerts in your 5 places"
  failedCount: number; // places whose alerts couldn't be loaded
}

// More than this and the rest fold behind "Show N more", so a bad day for
// one region doesn't push everything else off the screen.
const SHOWN = 3;

export function AlertsNowPanel({ entries, status, placeCount, failedCount }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [expanded, setExpanded] = useState(false);
  const [explained, setExplained] = useState(false);

  if (status === 'loading') {
    return <Text style={styles.quietText}>Checking for alerts…</Text>;
  }

  if (status === 'failed') {
    return (
      <View style={styles.notice} accessible accessibilityRole="alert">
        <Text style={styles.noticeTitle}>Couldn’t check for alerts</Text>
        <Text style={styles.noticeText}>Pull down to try again.</Text>
      </View>
    );
  }

  const partial = failedCount > 0
    ? `Couldn’t check ${failedCount} place${failedCount === 1 ? '' : 's'}. Pull down to try again.`
    : null;

  if (entries.length === 0) {
    const checked = placeCount - failedCount;
    return (
      <View style={styles.allClear} accessible>
        <Svg width={26} height={26} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={10} fill="none" stroke={colors.text} strokeWidth={2} />
          <Path d="m7.5 12.3 3 3 6-6.3" fill="none" stroke={colors.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <View style={styles.allClearText}>
          <Text style={styles.allClearTitle}>
            {partial
              ? `No alerts in the ${checked} place${checked === 1 ? '' : 's'} checked`
              : `No alerts in your ${placeCount} place${placeCount === 1 ? '' : 's'}`}
          </Text>
          <Text style={styles.quietText}>{partial ?? 'Pull down to check again.'}</Text>
        </View>
      </View>
    );
  }

  const sorted = [...entries].sort((a, b) => compareAlerts(a.alert, b.alert));
  const shown = expanded ? sorted : sorted.slice(0, SHOWN);
  const hidden = sorted.length - shown.length;

  return (
    <View style={styles.panel}>
      <Text style={styles.heading} accessibilityRole="header">Alerts now</Text>
      <View style={styles.card}>
        {shown.map((entry, i) => {
          const until = formatUntil(entry.alert.expires);
          const where = `${entry.place}${entry.isCurrentLocation ? ' (your location)' : ''}`;
          const level = alertLevel(entry.alert.headline);
          // The most urgent warning gets a pale wash of its color, so the one
          // that needs acting on stands out from the rest.
          const lead = i === 0 && level === 'act';
          return (
            <Pressable
              key={entry.key}
              onPress={entry.onPress}
              style={({ pressed }) => [
                styles.row,
                i > 0 && styles.divider,
                lead && { backgroundColor: colors.severitySoft[entry.alert.severity] },
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${ALERT_LEVELS[level].label}: ${entry.alert.headline}, ${where}, ${until}.`}
            >
              <AlertBadge alert={entry.alert} />
              <Text style={styles.event}>{entry.alert.headline}</Text>
              <Text style={styles.where}>{where}, {until}</Text>
            </Pressable>
          );
        })}
        {hidden > 0 && (
          <Pressable
            onPress={() => setExpanded(true)}
            style={({ pressed }) => [styles.row, styles.divider, styles.more, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.moreText}>Show {hidden} more alert{hidden === 1 ? '' : 's'}</Text>
          </Pressable>
        )}
      </View>
      {partial && <Text style={styles.quietText}>{partial}</Text>}
      <Pressable
        onPress={() => setExplained(e => !e)}
        style={styles.explainToggle}
        accessibilityRole="button"
        accessibilityLabel="What do these mean?"
        accessibilityState={{ expanded: explained }}
      >
        <Text style={styles.explainToggleText}>{explained ? '▾' : '▸'}  What do these mean?</Text>
      </Pressable>
      {explained && (
        <View style={styles.explain}>
          {Object.values(ALERT_LEVELS).map(level => (
            <Text key={level.label} style={styles.explainText}>
              <Text style={styles.explainLabel}>{level.label}  </Text>
              {level.meaning}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  panel: { marginBottom: spacing.sm },
  heading: { ...typography.heading, color: colors.text, marginBottom: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: { paddingVertical: 11, paddingHorizontal: 14, gap: 3 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  pressed: { opacity: 0.7 },
  event: { ...typography.body, fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  where: { ...typography.bodySmall, color: colors.textMuted },
  more: { minHeight: 44, justifyContent: 'center' },
  moreText: { ...typography.body, fontFamily: fonts.semiBold, fontSize: 14, color: colors.accent },
  explainToggle: { minHeight: 44, justifyContent: 'center' },
  explainToggleText: { ...typography.body, fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  explain: { gap: spacing.xs, marginBottom: spacing.xs },
  explainText: { ...typography.bodySmall, color: colors.textMuted },
  explainLabel: { fontFamily: fonts.bold, color: colors.text },
  quietText: { ...typography.bodySmall, color: colors.textMuted, marginBottom: spacing.sm },
  notice: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: 2,
  },
  noticeTitle: { ...typography.body, fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  noticeText: { ...typography.bodySmall, color: colors.textMuted },
  allClear: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: spacing.xs, marginBottom: spacing.xs },
  allClearText: { flex: 1 },
  allClearTitle: { ...typography.body, fontFamily: fonts.bold, fontSize: 16, color: colors.text },
});
