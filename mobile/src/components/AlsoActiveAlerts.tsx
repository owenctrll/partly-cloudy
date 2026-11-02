import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, ThemeColors, typography } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { alertEnds, formatUntil } from '../utils/alertTime';
import type { WeatherAlert } from '../types';
import { AlertBadge } from './AlertBadge';
import { AlertDetailCard } from './AlertDetailCard';
import { Chevron } from './Chevron';

// A location's other active alerts, inside the most urgent one's card. A long
// watch can outrank a storm that's arriving in minutes, so these need to stay
// easy to see, with one tap to read each.

export function AlsoActiveAlerts({ alerts, place }: { alerts: WeatherAlert[]; place: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [openId, setOpenId] = useState<string | null>(null);
  if (alerts.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.heading} accessibilityRole="header">Also active</Text>
      {alerts.map(alert => {
        const open = openId === alert.id;
        const until = formatUntil(alertEnds(alert));
        return (
          <View key={alert.id} style={styles.item}>
            <Pressable
              onPress={() => setOpenId(open ? null : alert.id)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={`${alert.headline}, ${until}`}
            >
              <View style={styles.rowText}>
                <AlertBadge alert={alert} />
                <Text style={styles.event}>{alert.headline}</Text>
                <Text style={styles.until}>{until}</Text>
              </View>
              <Chevron direction={open ? 'up' : 'down'} color={colors.text} />
            </Pressable>
            {open && <AlertDetailCard alert={alert} place={place} showExplainer={false} showHeader={false} />}
          </View>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  wrap: { gap: spacing.sm },
  heading: { ...typography.label, fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  item: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 44,
    padding: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  rowText: { flex: 1, gap: 3, alignItems: 'flex-start' },
  pressed: { opacity: 0.7 },
  event: { ...typography.body, fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  until: { ...typography.bodySmall, color: colors.textMuted },
});
