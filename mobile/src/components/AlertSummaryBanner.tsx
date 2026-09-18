import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../constants/theme';

interface Props {
  alertCount: number;
}

export function AlertSummaryBanner({ alertCount }: Props) {
  if (alertCount === 0) return null;

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <Text style={styles.text}>
        {alertCount} {alertCount === 1 ? 'location has' : 'locations have'} active
        alerts
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.severity.extreme,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  text: { ...typography.body, color: '#FCEBEB', fontWeight: '600' },
});
