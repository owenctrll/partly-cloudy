import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, ThemeColors, typography } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { alertEnds, describeWhen, hasTime, timeLeft } from '../utils/alertTime';
import { sentenceCaseLabel } from '../utils/alertText';
import type { AlertSection, WeatherAlert } from '../types';
import { AlertBadge } from './AlertBadge';
import { AlertLevelExplainer } from './AlertLevelExplainer';

// A location's active alert, at the top of its detail screen. Folded, it
// answers what people need first: what it is, how long is left, what's
// happening and what to do. "Read the full alert" opens every section the
// NWS wrote and the full instructions.

// The section that says what's happening: NWS's "WHAT", or for alerts
// without the WHAT/WHERE/WHEN template, the first section with text.
const leadSection = (sections: AlertSection[]) =>
  sections.find(s => s.label?.toUpperCase() === 'WHAT' && s.text) ?? sections.find(s => s.text);

export function AlertDetailCard({ alert }: { alert: WeatherAlert }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [full, setFull] = useState(false);

  const color = colors.severity[alert.severity];
  const ends = alertEnds(alert);
  const left = timeLeft(alert.effective, ends);
  const lead = leadSection(alert.sections);
  const instructions = alert.instruction?.split('\n\n') ?? [];
  // Only offer the full alert when it has more than what's already shown.
  const hasMore = alert.sections.some(s => s !== lead) || instructions.length > 1 || (lead?.items?.length ?? 0) > 0;

  return (
    <View style={[styles.card, { backgroundColor: colors.severitySoft[alert.severity], borderColor: color }]}>
      <AlertBadge alert={alert} />
      <Text style={styles.headline} accessibilityRole="header">{alert.headline}</Text>

      {/* Without an end time there's nothing to count down, so the
          bar and times are left out rather than showing "Invalid Date". */}
      {hasTime(ends) && hasTime(alert.effective) && (
      <View
        style={styles.timeBlock}
        accessible
        accessibilityLabel={`${left.text}. Issued ${describeWhen(alert.effective)}, ends ${describeWhen(ends)}.`}
      >
        <Text style={styles.timeLeft}>{left.text}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${left.fraction * 100}%`, backgroundColor: color }]} />
        </View>
        <View style={styles.timeLabels}>
          {/* "Issued", not "Started": the NWS's start time (onset) isn't
              passed through, and a watch can begin a day after it's issued. */}
          <Text style={styles.muted}>Issued {describeWhen(alert.effective)}</Text>
          <Text style={styles.muted}>Ends {describeWhen(ends)}</Text>
        </View>
      </View>
      )}

      {full ? (
        alert.sections.map((section, i) => <Section key={i} section={section} styles={styles} />)
      ) : lead?.text ? (
        <View style={styles.section}>
          <Text style={styles.label}>What’s happening</Text>
          <Text style={styles.body}>{lead.text}</Text>
        </View>
      ) : null}

      {instructions.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.label}>What to do</Text>
          {(full ? instructions : instructions.slice(0, 1)).map((paragraph, i) => (
            // Separate Texts, not one with "\n\n": a blank line leaves too
            // big a gap between paragraphs.
            <Text key={i} style={[styles.body, styles.todo, i > 0 && styles.paragraph]}>{paragraph}</Text>
          ))}
        </View>
      )}

      {hasMore && (
        <Pressable
          onPress={() => setFull(f => !f)}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityState={{ expanded: full }}
        >
          <Text style={styles.buttonText}>{full ? 'Show less' : 'Read the full alert'}</Text>
        </Pressable>
      )}

      <AlertLevelExplainer />
    </View>
  );
}

function Section({ section, styles }: { section: AlertSection; styles: ReturnType<typeof makeStyles> }) {
  return (
    <View style={styles.section}>
      {section.label && <Text style={styles.label}>{sentenceCaseLabel(section.label)}</Text>}
      {section.text && <Text style={styles.body}>{section.text}</Text>}
      {section.items?.map((item, i) => (
        <View key={i} style={styles.itemRow}>
          <Text style={styles.body}>•</Text>
          <Text style={[styles.body, styles.itemText]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: 14, padding: 14, gap: spacing.sm + 2 },
  headline: { ...typography.h1, fontSize: 23, lineHeight: 27, color: colors.text },
  timeBlock: { gap: 5 },
  timeLeft: { ...typography.body, fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%' },
  // Wraps at large text sizes, so the two times never run into each other.
  timeLabels: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: spacing.sm, rowGap: 2 },
  muted: { ...typography.caption, fontSize: 12.5, color: colors.textMuted },
  section: { gap: 2 },
  label: { ...typography.label, fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  body: { ...typography.body, fontSize: 14.5, lineHeight: 21, color: colors.text },
  todo: { fontFamily: fonts.semiBold },
  paragraph: { marginTop: spacing.xs },
  itemRow: { flexDirection: 'row', gap: spacing.sm, paddingLeft: spacing.xs },
  itemText: { flex: 1 },
  button: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.text,
    borderRadius: radius.md - 2,
  },
  pressed: { opacity: 0.7 },
  buttonText: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
});
