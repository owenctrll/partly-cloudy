import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, ThemeColors, typography } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { AlertHistoryEntry } from '../types';
import { alertLevel } from '../utils/alertLevel';
import { formatRange } from '../utils/alertTime';
import { AlertLevelIcon } from './AlertBadge';

// A location's alerts from about the last 7 days (all the NWS keeps), on
// one card at the bottom of its detail screen. They keep their level's
// shape, but in the muted color: nothing that's over should look urgent.

export function PastAlertsList({ history }: { history: AlertHistoryEntry[] }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.card}>
      {history.map((item, i) => {
        const range = item.endedAt ? formatRange(item.startedAt, item.endedAt) : '';
        const status = item.cancelled ? 'Cancelled' : 'Expired';
        return (
          <View
            key={item.id}
            style={[styles.row, i > 0 && styles.divider]}
            accessible
            accessibilityLabel={`${item.headline}. ${range}. ${status}.`}
          >
            <AlertLevelIcon level={alertLevel(item.headline)} color={colors.textMuted} cutout={colors.surface} size={18} />
            <View style={styles.text}>
              <Text style={styles.headline}>{item.headline}</Text>
              {range !== '' && <Text style={styles.range}>{range}</Text>}
            </View>
            <Text style={styles.tag}>{status}</Text>
          </View>
        );
      })}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2, paddingVertical: spacing.sm + 2, paddingHorizontal: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  text: { flex: 1, minWidth: 0, gap: 1 },
  headline: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
  range: { ...typography.bodySmall, color: colors.textMuted },
  tag: {
    ...typography.caption,
    fontFamily: fonts.semiBold,
    color: colors.textMuted,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    paddingVertical: 3,
    paddingHorizontal: 9,
    overflow: 'hidden',
  },
});
