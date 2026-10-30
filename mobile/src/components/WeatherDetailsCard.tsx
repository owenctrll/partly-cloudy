import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, ThemeColors, typography } from '../constants/theme';
import { useThemedStyles } from '../theme/ThemeContext';
import type { ConditionStat, WeatherSnapshot } from '../types';
import { compassName, rainWords, windArrowIcon, windWords } from '../utils/weatherWords';
import { StatIcon } from './StatIcon';

// The detail screen's current conditions, on one card. The two things most
// people check, rain and wind, are large on top with plain words under the
// numbers. The rest sit below as a quiet two-column list with no boxes, so
// a missing value just shortens the list instead of leaving a hole.

// The big two come from the snapshot's numbers; these are the rest.
const LEFT = ['Humidity', 'Dew point', 'Pressure'];
const RIGHT = ['Sunrise', 'Sunset'];

interface Props {
  snapshot: WeatherSnapshot;
  stats: ConditionStat[];
}

export function WeatherDetailsCard({ snapshot, stats }: Props) {
  const styles = useThemedStyles(makeStyles);
  const byLabel = (labels: string[]) =>
    labels.map(label => stats.find(stat => stat.label === label)).filter((stat): stat is ConditionStat => !!stat);
  const left = byLabel(LEFT);
  const right = byLabel(RIGHT);

  const rain = snapshot.precipitationChance;
  // Wind is only in stats when the station reported it.
  const hasWind = stats.some(stat => stat.label === 'Wind');
  const mph = snapshot.windSpeedMph;
  const calm = mph < 1;
  const from = compassName(snapshot.windDirection);
  const arrow = calm ? null : windArrowIcon(snapshot.windDirection);
  const windSummary = calm ? 'Calm' : `${windWords(mph)}${from ? `, from the ${from}` : ''}`;

  return (
    <View style={styles.card}>
      <View style={styles.bigRow}>
        <View style={styles.big} accessible accessibilityLabel={`Rain chance ${rain} percent. ${rainWords(rain)}.`}>
          <StatIcon name="raindrop" size={36} />
          <View style={styles.bigText}>
            <Text style={styles.label}>Rain chance</Text>
            <Text style={styles.bigValue}>{rain}%</Text>
            <Text style={styles.words}>{rainWords(rain)}</Text>
          </View>
        </View>
        {hasWind && (
          <View
            style={[styles.big, styles.bigDivider]}
            accessible
            accessibilityLabel={calm ? 'Wind calm.' : `Wind ${mph} miles per hour. ${windSummary}.`}
          >
            {/* The arrow points the way the wind is blowing. */}
            <StatIcon name={arrow ?? 'wind'} size={36} />
            <View style={styles.bigText}>
              <Text style={styles.label}>Wind</Text>
              <Text style={styles.bigValue}>{calm ? 'Calm' : `${mph} mph`}</Text>
              {!calm && <Text style={styles.words}>{windSummary}</Text>}
            </View>
          </View>
        )}
      </View>

      {left.length + right.length > 0 && (
        <View style={styles.rest}>
          {[left, right].map((column, i) => (
            <View key={i} style={styles.column}>
              {column.map(stat => (
                <View key={stat.label} style={styles.line} accessible accessibilityLabel={`${stat.label} ${stat.value}`}>
                  <StatIcon name={stat.icon} size={22} />
                  <Text style={styles.lineLabel} numberOfLines={1}>{stat.label}</Text>
                  <Text style={styles.lineValue} numberOfLines={1}>{stat.value}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  bigRow: { flexDirection: 'row' },
  big: { flex: 1, flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm + 4, paddingHorizontal: spacing.sm + 2 },
  bigDivider: { borderLeftWidth: 1, borderLeftColor: colors.border },
  bigText: { flex: 1, minWidth: 0 },
  label: { ...typography.label, fontSize: 12.5, color: colors.textMuted },
  bigValue: { ...typography.display, fontSize: 26, letterSpacing: -0.5, color: colors.text, marginTop: 2 },
  words: { ...typography.label, color: colors.text, marginTop: 3 },
  rest: {
    flexDirection: 'row',
    gap: spacing.sm + 4,
    paddingHorizontal: spacing.sm + 2,
    paddingTop: spacing.xs + 2,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  column: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5 },
  lineLabel: { ...typography.bodySmall, color: colors.textMuted, flexShrink: 1 },
  lineValue: { ...typography.body, fontFamily: fonts.semiBold, fontSize: 14, color: colors.text, flex: 1, textAlign: 'right' },
});
