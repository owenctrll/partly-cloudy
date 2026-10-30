import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, spacing, ThemeColors, typography } from '../constants/theme';
import { useThemedStyles } from '../theme/ThemeContext';
import { ALERT_LEVELS } from '../utils/alertLevel';

// "What do these mean?": opens a one-line explanation of each alert level,
// wherever level badges appear (the dashboard's Alerts now, a location's
// alert). Many people mix up watches and warnings.

export function AlertLevelExplainer() {
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        onPress={() => setOpen(o => !o)}
        style={styles.toggle}
        accessibilityRole="button"
        accessibilityLabel="What do these mean?"
        accessibilityState={{ expanded: open }}
      >
        <Text style={styles.toggleText}>{open ? '▾' : '▸'}  What do these mean?</Text>
      </Pressable>
      {open && (
        <View style={styles.list}>
          {Object.values(ALERT_LEVELS).map(level => (
            <Text key={level.label} style={styles.text}>
              <Text style={styles.label}>{level.label}  </Text>
              {level.meaning}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  toggle: { minHeight: 44, justifyContent: 'center' },
  toggleText: { ...typography.body, fontFamily: fonts.semiBold, fontSize: 14, color: colors.text },
  list: { gap: spacing.xs, marginBottom: spacing.xs },
  text: { ...typography.bodySmall, color: colors.textMuted },
  label: { fontFamily: fonts.bold, color: colors.text },
});
