import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { radius, typography } from '../constants/theme';
import { useTheme } from '../theme/ThemeContext';
import { ALERT_LEVELS, AlertLevel, alertColorKey, alertLevel } from '../utils/alertLevel';
import type { WeatherAlert } from '../types';

// Each alert level has its own shape and word as well as its color, so it
// never relies on color alone: a filled triangle for Take action, an
// outlined one for Be prepared, a circled "i" for Be aware.

interface IconProps {
  level: AlertLevel;
  color: string;
  // What shows through the filled triangle (its "!"), usually the badge's
  // own background.
  cutout?: string;
  size?: number;
}

export function AlertLevelIcon({ level, color, cutout = 'transparent', size = 15 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      {level === 'act' && (
        <>
          <Path d="M8 1.5 15 14H1z" fill={color} />
          <Path d="M8 6v3.5" stroke={cutout} strokeWidth={1.8} strokeLinecap="round" />
          <Circle cx={8} cy={11.8} r={1} fill={cutout} />
        </>
      )}
      {level === 'prepare' && (
        <>
          <Path d="M8 2.2 14.3 13.3H1.7z" fill="none" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
          <Path d="M8 6.3v3" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Circle cx={8} cy={11.2} r={0.9} fill={color} />
        </>
      )}
      {level === 'aware' && (
        <>
          <Circle cx={8} cy={8} r={6.3} fill="none" stroke={color} strokeWidth={1.6} />
          <Path d="M8 7.2v4" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Circle cx={8} cy={4.9} r={0.9} fill={color} />
        </>
      )}
    </Svg>
  );
}

/**
 * The level as a small badge: filled in the level's color for Take action,
 * outlined for Be prepared, plain text for Be aware.
 */
export function AlertBadge({ alert }: { alert: Pick<WeatherAlert, 'headline'> }) {
  const { colors } = useTheme();
  const level = alertLevel(alert.headline);
  const color = colors.severity[alertColorKey(alert.headline)];
  const { label } = ALERT_LEVELS[level];

  if (level === 'act') {
    return (
      <View style={[styles.badge, { backgroundColor: color, borderColor: color }]}>
        <AlertLevelIcon level={level} color={colors.onAccent} cutout={color} />
        <Text style={[styles.text, { color: colors.onAccent }]}>{label}</Text>
      </View>
    );
  }
  return (
    <View style={[styles.badge, level === 'prepare' ? { borderColor: color } : styles.plain]}>
      <AlertLevelIcon level={level} color={color} />
      <Text style={[styles.text, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingLeft: 7,
    paddingRight: 9,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  plain: { paddingLeft: 0 },
  text: { ...typography.label, fontSize: 12.5 },
});
