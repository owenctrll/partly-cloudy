import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { SavedLocation, WeatherAlert } from '../types';

interface Props {
  topAlert?: WeatherAlert;
  topLocation?: SavedLocation;
  alertCount: number;
  onPress: (location: SavedLocation) => void;
}

export function AlertSummaryBanner({ topAlert, topLocation, alertCount, onPress }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (!topAlert || !topLocation || alertCount === 0) return null;

  const severityColor = colors.severity[topAlert.severity];
  const countLabel =
    alertCount > 1
      ? `+${alertCount - 1} more location${alertCount > 2 ? 's' : ''}`
      : '1 location affected';

  return (
    <Pressable
      onPress={() => onPress(topLocation)}
      style={styles.banner}
      accessibilityRole="alert"
      accessibilityLabel={`${topAlert.headline}, ${topLocation.city}, ${topLocation.state}. ${countLabel}.`}
    >
      <View style={[styles.dot, { backgroundColor: severityColor }]} />
      <View style={styles.textGroup}>
        <Text style={styles.headline}>{topAlert.headline}</Text>
        <Text style={styles.subtext}>
          {topLocation.city}, {topLocation.state} · {countLabel}
        </Text>
      </View>
    </Pressable>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  textGroup: { flex: 1 },
  headline: { ...typography.body, fontFamily: fonts.bold, color: colors.text },
  subtext: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
});