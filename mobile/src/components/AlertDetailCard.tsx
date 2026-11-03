import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, ThemeColors, typography } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import { alertEnds, describeWhen, hasTime, timeLeft } from '../utils/alertTime';
import { sentenceCaseLabel } from '../utils/alertText';
import { alertGuidance } from '../utils/alertGuidance';
import { alertColorKey } from '../utils/alertLevel';
import type { AlertCoverage, AlertSection, WeatherAlert } from '../types';
import { Chevron } from './Chevron';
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

interface Props {
  alert: WeatherAlert;
  place: string; // "Stillwater", for the plain explanation of a watch
  showExplainer?: boolean;
  // Off when the alert's name and level are already showing just above.
  showHeader?: boolean;
  // The location's other alerts. Inside the card, above the button, so they
  // stay on the first screen instead of below everything this card holds.
  alsoActive?: React.ReactNode;
}

export function AlertDetailCard({ alert, place, showExplainer = true, showHeader = true, alsoActive }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [full, setFull] = useState(false);

  const colorKey = alertColorKey(alert.headline);
  const color = colors.severity[colorKey];
  const ends = alertEnds(alert);
  const left = timeLeft(alert.effective, ends);
  const lead = leadSection(alert.sections);
  const guidance = alertGuidance(alert.headline);
  const instructions = alert.instruction?.split('\n\n') ?? [];
  // A watch that only lists places says nothing about what's going on, so
  // it gets a plain explanation instead.
  const happening = alert.coverage ? guidance?.happening?.(place) : undefined;
  // NWS's words come first. Ours are short and only make sense together, so
  // they aren't folded the way a long NWS instruction is.
  const advice = instructions.length === 0 ? guidance?.whatToDo ?? [] : [];
  const shownInstructions = advice.length > 0 ? advice : full ? instructions : instructions.slice(0, 1);
  // Only offer the full alert when it has more than what's already shown.
  const hasMore =
    alert.sections.some(s => s !== lead) ||
    instructions.length > 1 ||
    (lead?.items?.length ?? 0) > 0 ||
    !!alert.coverage ||
    (!!happening && !!lead);

  return (
    <View style={[styles.card, { backgroundColor: colors.severitySoft[colorKey], borderColor: color }]}>
      {showHeader && (
        <>
          <AlertBadge alert={alert} />
          <Text style={styles.headline} accessibilityRole="header">{alert.headline}</Text>
        </>
      )}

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

      {happening && (
        <View style={styles.section}>
          <Text style={styles.label}>What’s happening</Text>
          <Text style={styles.body}>{happening}</Text>
        </View>
      )}

      {full ? (
        alert.sections.map((section, i) => <Section key={i} section={section} styles={styles} />)
      ) : lead?.text && !happening ? (
        <View style={styles.section}>
          <Text style={styles.label}>What’s happening</Text>
          <Text style={styles.body}>{lead.text}</Text>
        </View>
      ) : null}

      {shownInstructions.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.label}>What to do</Text>
          {shownInstructions.map((paragraph, i) => (
            // Separate Texts, not one with "\n\n": a blank line leaves too
            // big a gap between paragraphs.
            <Text key={i} style={[styles.body, styles.todo, i > 0 && styles.paragraph]}>{paragraph}</Text>
          ))}
          {advice.length > 0 && (
            <Text style={[styles.muted, styles.paragraph]}>General safety advice. This alert didn’t include instructions.</Text>
          )}
        </View>
      )}

      {full && alert.coverage && <Coverage coverage={alert.coverage} styles={styles} />}

      {alsoActive}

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

      {showExplainer && <AlertLevelExplainer />}
    </View>
  );
}

// Folded even inside the full alert: nearly everyone only needs to know their
// own place is included, and the list can run past 100 names.
function Coverage({ coverage, styles }: { coverage: AlertCoverage; styles: ReturnType<typeof makeStyles> }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.section}>
      <Pressable
        onPress={() => setOpen(o => !o)}
        style={({ pressed }) => [styles.coverageRow, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={open ? 'Hides the list of places' : 'Shows the list of places'}
      >
        <Text style={[styles.body, styles.coverageText]}>{coverage.summary}</Text>
        <Chevron direction={open ? 'up' : 'down'} color={colors.text} />
      </Pressable>
      {open && (
        <View style={styles.coverageList}>
          {coverage.groups.map(group => (
            <View key={group.label} style={styles.section}>
              <Text style={styles.label}>{group.label}</Text>
              <Text style={styles.body}>{group.names.join(', ')}</Text>
            </View>
          ))}
          {coverage.cities.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.label}>Cities and towns</Text>
              <Text style={styles.body}>{coverage.cities.join(', ')}</Text>
            </View>
          )}
        </View>
      )}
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
  coverageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  coverageText: { flex: 1 },
  coverageList: { gap: spacing.sm },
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
