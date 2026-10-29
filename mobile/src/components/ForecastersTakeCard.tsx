import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useThemedStyles } from '../theme/ThemeContext';
import type { ForecastConfidence, ForecastersTake } from '../types';

// The detail screen's AI feature: what the NWS forecasters are thinking,
// summarized from their Area Forecast Discussion. The data isn't wired up
// yet, so without a `take` the card says what's coming. Once it is, the
// screen should hide the card when the summary can't be loaded.

const CONFIDENCE_LEVEL: Record<ForecastConfidence, number> = { low: 1, medium: 2, high: 3 };
const CONFIDENCE_LABEL: Record<ForecastConfidence, string> = {
  low: 'Low confidence',
  medium: 'Medium confidence',
  high: 'High confidence',
};

const formatIssued = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

interface Props {
  take?: ForecastersTake;
}

export function ForecastersTakeCard({ take }: Props) {
  const styles = useThemedStyles(makeStyles);

  if (!take) {
    return (
      <View style={[styles.card, styles.placeholder]}>
        <Text style={styles.eyebrow}>FORECASTER’S TAKE · COMING SOON</Text>
        <Text style={styles.placeholderText}>
          What the National Weather Service forecasters are thinking about the next few days, in plain
          language: how sure they are, and what could change.
        </Text>
      </View>
    );
  }

  const level = CONFIDENCE_LEVEL[take.confidence];
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>FORECASTER’S TAKE</Text>
      <Text style={styles.headline}>{take.headline}</Text>

      <View style={styles.confidenceRow} accessible accessibilityLabel={`${CONFIDENCE_LABEL[take.confidence]}. ${take.confidenceReason}`}>
        {/* Three bars, filled up to the level, so it reads at a glance. */}
        <View style={styles.meter}>
          {[1, 2, 3].map(bar => (
            <View key={bar} style={[styles.meterBar, bar <= level && styles.meterBarOn]} />
          ))}
        </View>
        <View style={styles.confidenceText}>
          <Text style={styles.confidenceLabel}>{CONFIDENCE_LABEL[take.confidence]}</Text>
          <Text style={styles.muted}>{take.confidenceReason}</Text>
        </View>
      </View>

      <View style={styles.points}>
        {take.keyPoints.map((point, i) => (
          <View key={i} style={styles.pointRow}>
            <Text style={styles.body}>•</Text>
            <Text style={[styles.body, styles.pointText]}>{point}</Text>
          </View>
        ))}
      </View>

      <View style={styles.changeBox}>
        <Text style={styles.sectionLabel}>WHAT COULD CHANGE</Text>
        <Text style={styles.body}>{take.whatCouldChange}</Text>
      </View>

      <Text style={styles.muted}>
        From the NWS {take.office} forecast discussion, issued {formatIssued(take.issuedAt)}. Summarized by AI.
      </Text>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  card: {
    // borderStyle is set even when solid: Android keeps a view's dashed
    // border after the style drops it (placeholder → loaded).
    backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent, borderStyle: 'solid',
    borderRadius: radius.md, padding: spacing.md, gap: spacing.sm,
  },
  placeholder: { borderStyle: 'dashed', gap: spacing.xs },
  eyebrow: { ...typography.label, letterSpacing: 1, color: colors.accent },
  placeholderText: { ...typography.body, fontFamily: fonts.italic, color: colors.textMuted, lineHeight: 20 },
  headline: { ...typography.h2, color: colors.text },
  confidenceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  meter: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  meterBar: { width: 5, height: 14, borderRadius: 2, backgroundColor: colors.border },
  meterBarOn: { backgroundColor: colors.accent },
  confidenceText: { flex: 1 },
  confidenceLabel: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.text },
  points: { gap: spacing.xs },
  pointRow: { flexDirection: 'row', gap: spacing.sm },
  pointText: { flex: 1 },
  body: { ...typography.body, color: colors.text, lineHeight: 20 },
  muted: { ...typography.caption, color: colors.textMuted },
  changeBox: { backgroundColor: colors.surface, borderRadius: radius.sm, padding: spacing.sm, gap: 4 },
  sectionLabel: { ...typography.label, color: colors.textMuted },
});
