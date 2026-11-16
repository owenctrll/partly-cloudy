import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fonts, radius, spacing, typography, ThemeColors } from '../constants/theme';
import { useThemedStyles } from '../theme/ThemeContext';
import type { ForecastConfidence, ForecastersTake } from '../types';
import { describeWhen } from '../utils/alertTime';

// The detail screen's AI feature: what the NWS forecasters are thinking,
// summarized from their Area Forecast Discussion. It sits high on the
// screen but folded to its headline, so it's seen without pushing the rest
// down, and opens in place. It's neutral on purpose: warm colors are kept
// for alerts, so the amber is only its small title, meter and link.
// The screen leaves the card out while the take loads or when there isn't one.

const CONFIDENCE_LEVEL: Record<ForecastConfidence, number> = { low: 1, medium: 2, high: 3 };
const CONFIDENCE_LABEL: Record<ForecastConfidence, string> = {
  low: 'Low confidence',
  medium: 'Medium confidence',
  high: 'High confidence',
};

// Offices issue a new discussion about every 6 hours, so a take older than
// this is one the backend kept because it couldn't make a new one. It still
// shows, but says how old it is right under the headline.
const STALE_AFTER_MS = 12 * 60 * 60 * 1000;

export function isStaleTake(issuedAt: string, now: Date = new Date()): boolean {
  return now.getTime() - new Date(issuedAt).getTime() > STALE_AFTER_MS;
}

export const WARNING_NOTE = 'A warning is in effect. Follow the alert above.';

interface Props {
  take: ForecastersTake;
  // A warning is in effect here. The summary may be hours older than the
  // warning and can't speak to it, so the card points back to the alert
  // instead of seeming to say something different.
  warningActive?: boolean;
}

export function ForecastersTakeCard({ take, warningActive = false }: Props) {
  const styles = useThemedStyles(makeStyles);
  const [open, setOpen] = useState(false);

  const level = CONFIDENCE_LEVEL[take.confidence];
  const issued = describeWhen(take.issuedAt);
  const stale = isStaleTake(take.issuedAt);
  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => setOpen(o => !o)}
        style={({ pressed }) => [styles.padded, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Forecaster’s Take. ${warningActive ? `${WARNING_NOTE} ` : ''}${take.headline}. ${
          CONFIDENCE_LABEL[take.confidence]}.${stale ? ` Older summary, issued ${issued}.` : ''}`}
        accessibilityHint={open ? 'Shows less' : 'Shows the full summary'}
      >
        <View style={styles.titleRow}>
          <Text style={styles.title}>Forecaster’s Take</Text>
          {/* Three bars, filled up to the level, so it reads at a glance. */}
          <View style={styles.confidence}>
            <View style={styles.meter}>
              {[1, 2, 3].map(bar => (
                <View key={bar} style={[styles.meterBar, bar <= level && styles.meterBarOn]} />
              ))}
            </View>
            <Text style={styles.confidenceLabel}>{CONFIDENCE_LABEL[take.confidence]}</Text>
          </View>
        </View>
        {warningActive && <Text style={styles.warningNote}>{WARNING_NOTE}</Text>}
        <Text style={styles.headline}>{take.headline}</Text>
        {stale && <Text style={styles.muted}>Older summary · issued {issued}</Text>}
        <Text style={styles.more}>{open ? 'Show less  ⌃' : 'Read more  ⌄'}</Text>
      </Pressable>

      {open && (
        <View style={styles.body}>
          <Text style={styles.muted}>{take.confidenceReason}</Text>
          <View style={styles.points}>
            {take.keyPoints.map((point, i) => (
              <View key={i} style={styles.pointRow}>
                <Text style={styles.text}>•</Text>
                <Text style={[styles.text, styles.pointText]}>{point}</Text>
              </View>
            ))}
          </View>
          {/* Empty when the discussion names no uncertainty. */}
          {take.whatCouldChange.trim() !== '' && (
            <View style={styles.changeBox}>
              <Text style={styles.changeLabel}>What could change</Text>
              <Text style={styles.text}>{take.whatCouldChange}</Text>
            </View>
          )}
          <Text style={styles.muted}>
            From the NWS {take.office} forecast discussion, issued {issued}. Summarized by AI.
          </Text>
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
  padded: { padding: spacing.md - 4, gap: spacing.xs },
  pressed: { opacity: 0.7 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.label, fontFamily: fonts.headingSemiBold, color: colors.accent },
  confidence: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meter: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  meterBar: { width: 4, height: 12, borderRadius: 2, backgroundColor: colors.border },
  meterBarOn: { backgroundColor: colors.accent },
  confidenceLabel: { ...typography.caption, fontFamily: fonts.semiBold, color: colors.text },
  headline: { ...typography.h2, fontSize: 17, lineHeight: 22, color: colors.text },
  warningNote: { ...typography.bodySmall, fontFamily: fonts.semiBold, color: colors.text },
  more: { ...typography.label, color: colors.accent },
  body: { paddingHorizontal: spacing.md - 4, paddingBottom: spacing.md - 4, gap: spacing.sm },
  points: { gap: spacing.xs },
  pointRow: { flexDirection: 'row', gap: spacing.sm },
  pointText: { flex: 1 },
  text: { ...typography.body, fontSize: 14.5, color: colors.text, lineHeight: 20 },
  muted: { ...typography.bodySmall, color: colors.textMuted },
  changeBox: { backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: spacing.sm, gap: 2 },
  changeLabel: { ...typography.label, fontFamily: fonts.bold, color: colors.text },
});
