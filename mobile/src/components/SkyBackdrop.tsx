import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Polyline, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { fonts, ScreenTint } from '../constants/theme';
import { useTheme } from '../theme/ThemeContext';

// The backdrop behind a tinted screen: the sky's wash at the top, fading
// into the background, with faint isobars (the pressure lines on a surface
// weather map) and their millibar values. It sits still behind the content,
// so the screen scrolls over the "map". Purely decorative: screen readers
// skip it and it never takes touches.

const WIDTH = 380;
const HEIGHT = 640;

// A clear day or night sits under high pressure: wide rings, values falling
// outward. Grayer skies come with a low: tight rings, values rising outward.
const PATTERN: Record<ScreenTint, { spacing: number; start: number; step: number }> = {
  day: { spacing: 66, start: 1028, step: -4 },
  night: { spacing: 58, start: 1024, step: -4 },
  cloudy: { spacing: 36, start: 996, step: 4 },
};

// Wobbly closed curves around a center above the top right of the screen.
function isobars(tint: ScreenTint) {
  const { spacing, start, step } = PATTERN[tint];
  const cx = 330, cy = -70, labelAngle = (150 * Math.PI) / 180;
  const rings: { points: string; label?: { x: number; y: number; text: string } }[] = [];
  for (let k = 0; k < Math.ceil(760 / spacing); k++) {
    const r = 60 + k * spacing;
    const wobble = (t: number) => 1 + 0.07 * Math.sin(3 * t + k * 0.7) + 0.04 * Math.sin(5 * t + k);
    const at = (t: number) => ({ x: cx + Math.cos(t) * r * 1.25 * wobble(t), y: cy + Math.sin(t) * r * wobble(t) });
    const points: string[] = [];
    for (let a = 0; a <= 360; a += 6) {
      const p = at((a * Math.PI) / 180);
      points.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    }
    // Every other ring is labeled, but not where it would sit behind the
    // screen's title.
    const l = at(labelAngle);
    const label = k % 2 === 1 && l.y > 70 ? { x: l.x, y: l.y, text: String(start + k * step) } : undefined;
    rings.push({ points: points.join(' '), label });
  }
  return rings;
}

export function SkyBackdrop() {
  const { colors, tint } = useTheme();
  const rings = useMemo(() => isobars(tint), [tint]);
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={styles.backdrop}
    >
      <Svg width="100%" height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMin slice">
        <Defs>
          <LinearGradient id="wash" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.wash} />
            <Stop offset="0.55" stopColor={colors.background} />
          </LinearGradient>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.35" stopColor={colors.background} stopOpacity={0} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect width={WIDTH} height={HEIGHT} fill="url(#wash)" />
        <G fill="none" stroke={colors.isobar} strokeOpacity={0.22} strokeWidth={1}>
          {rings.map((ring, i) => <Polyline key={i} points={ring.points} />)}
        </G>
        <G fill={colors.isobar} fillOpacity={0.6} fontSize={8} fontFamily={fonts.regular} textAnchor="middle">
          {rings.map((ring, i) => ring.label && (
            <SvgText key={i} x={ring.label.x} y={ring.label.y}>{ring.label.text}</SvgText>
          ))}
        </G>
        <Rect width={WIDTH} height={HEIGHT} fill="url(#fade)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: HEIGHT },
});
