import React from 'react';
import { Pressable, StyleSheet, Text, View, Alert } from 'react-native';
import { colors, radius, spacing, typography } from '../constants/theme';
import { SavedLocation, WeatherAlert } from '../types';

interface Props {
  topAlert?: WeatherAlert;
  topLocation?: SavedLocation;
  alertCount: number;
}

export function AlertSummaryBanner({ topAlert, topLocation, alertCount }: Props) {
  if (!topAlert || !topLocation || alertCount === 0) return null;

  const severityColor = colors.severity[topAlert.severity];
  const countLabel =
    alertCount > 1
      ? `+${alertCount - 1} more location${alertCount > 2 ? 's' : ''}`
      : '1 location affected';

  return (
    <Pressable
      onPress={() =>
        Alert.alert(topLocation.city, 'Detail screen navigation comes in a later sprint.')
      }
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

const styles = StyleSheet.create({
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
  dot: { width: 10, height: 10, borderRadius: 5 },
  textGroup: { flex: 1 },
  headline: { ...typography.body, color: colors.text, fontWeight: '700' },
  subtext: { ...typography.caption, color: colors.textMuted, marginTop: 2 },
});