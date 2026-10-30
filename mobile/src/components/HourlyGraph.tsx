import React, { useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { fonts, spacing, ThemeColors, typography } from '../constants/theme';
import { useTheme, useThemedStyles } from '../theme/ThemeContext';
import type { HourlyForecast } from '../types';
import { rainWords } from '../utils/weatherWords';
import { labelBelow, runs, tempLabelHours } from '../utils/graphLabels';
import { CONDITION_LABELS, WeatherIcon } from './WeatherIcon';

// The next 24 hours as one graph, so the shape of the day reads at a
// glance: when it's warmest, when the rain comes and goes. The temperature
// is the line, the chance of rain the bars underneath, and night is shaded.
// Tap or drag along it to pick an hour; the readout above says that hour in
// words, starting on Now. Screen readers get it as an adjustable control
// that steps through the hours.

const HEIGHT = 206;
const TEMP_TOP = 44;
const TEMP_BOTTOM = 116;
// Room under the line for a label below its point (see labelBelow) before
// the rain bars and their numbers start.
const BAR_BASE = 180;
const BAR_MAX = 36;
const AXIS_Y = 198;
const ICON = 22;
// Icons and hour names go on every third hour, so they don't crowd; the
// temperatures too, plus the day's high and low (tempLabelHours).
const EVERY = 3;
// The NWS doesn't mention rain chances under 20%, so neither do the labels.
const RAIN_SHOWN = 20;

const readoutText = (hour: HourlyForecast) =>
  `${hour.when}: ${hour.temperatureF}°, ${CONDITION_LABELS[hour.condition].toLowerCase()}, ${
    hour.precipitationChance >= RAIN_SHOWN ? `${hour.precipitationChance}% chance of rain` : 'rain unlikely'
  }`;

export function HourlyGraph({ hours }: { hours: HourlyForecast[] }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(0);

  // The latest width and hour count, for the touch handlers made once below.
  const sizes = useRef({ width: 0, count: hours.length });
  sizes.current = { width, count: hours.length };
  const pickAt = (locationX: number) => {
    const { width: w, count } = sizes.current;
    if (w > 0) setPicked(Math.max(0, Math.min(count - 1, Math.floor((locationX / w) * count))));
  };
  const pickRef = useRef(pickAt);
  pickRef.current = pickAt;

  // Only a sideways drag belongs to the graph. The first move decides: more
  // sideways than up or down and the graph takes it (and keeps it); more up
  // or down and it's left to the screen to scroll. Claiming every touch on
  // landing would stop the screen scrolling when a swipe starts here.
  const drag = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderGrant: event => pickRef.current(event.nativeEvent.locationX),
        onPanResponderMove: event => pickRef.current(event.nativeEvent.locationX),
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
      }),
    [],
  );
  // A tap isn't claimed either: a touch that ends near where it started
  // picks that hour. A scroll moves the finger well past this.
  const touchStart = useRef({ x: 0, y: 0 });
  const onTouchStart = (event: GestureResponderEvent) => {
    touchStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
  };
  const onTouchEnd = (event: GestureResponderEvent) => {
    const { pageX, pageY, locationX } = event.nativeEvent;
    if (Math.abs(pageX - touchStart.current.x) < 10 && Math.abs(pageY - touchStart.current.y) < 10) pickAt(locationX);
  };

  if (hours.length === 0) return null;
  const hour = hours[Math.min(picked, hours.length - 1)];

  const step = width / hours.length;
  const x = (i: number) => step * i + step / 2;
  const temps = hours.map(h => h.temperatureF);
  const lo = Math.min(...temps) - 2;
  const hi = Math.max(Math.max(...temps) + 2, lo + 4);
  const y = (t: number) => TEMP_BOTTOM - ((t - lo) / (hi - lo)) * (TEMP_BOTTOM - TEMP_TOP);
  const ys = temps.map(y);
  const labeled = tempLabelHours(temps, EVERY);
  // A label at the very start sits right of its point so it isn't cut off.
  const anchor = (i: number) => (i === 0 ? 'start' : 'middle');
  const labelX = (i: number) => (i === 0 ? Math.max(0, x(i) - 4) : x(i));

  return (
    <View>
      <View style={styles.readout}>
        <WeatherIcon condition={hour.condition} size={40} />
        <View style={styles.readoutMain}>
          <Text style={styles.when}>{hour.when}</Text>
          <Text style={styles.readoutLine} numberOfLines={1}>
            <Text style={styles.readoutTemp}>{hour.temperatureF}°</Text>  {CONDITION_LABELS[hour.condition]}
          </Text>
        </View>
        <View style={styles.readoutRain}>
          <Text style={styles.rainValue}>{hour.precipitationChance >= RAIN_SHOWN ? `${hour.precipitationChance}%` : '—'}</Text>
          <Text style={styles.when}>
            {hour.precipitationChance >= RAIN_SHOWN ? `${rainWords(hour.precipitationChance)} rain` : 'Rain unlikely'}
          </Text>
        </View>
      </View>

      <View style={{ height: HEIGHT }} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <>
            <Svg width={width} height={HEIGHT}>
              {/* One block per night, not one per hour: hour-wide blocks
                  overlapped at their edges and showed seams. */}
              {runs(hours.map(h => !h.isDaytime)).map(([start, end]) => (
                <Rect key={`n${start}`} x={step * start} y={0} width={step * (end - start + 1)} height={BAR_BASE + 2} fill={colors.surfaceAlt} opacity={0.7} />
              ))}
              {/* The picked hour: a soft column behind everything, so the
                  numbers on top stay readable. */}
              <Rect x={step * picked} y={0} width={step} height={BAR_BASE + 2} rx={4} fill={colors.accent} opacity={0.16} />
              <Line x1={0} x2={width} y1={BAR_BASE + 0.5} y2={BAR_BASE + 0.5} stroke={colors.border} strokeWidth={1} />

              {hours.map((h, i) => {
                const height = (h.precipitationChance / 100) * BAR_MAX;
                return (
                  <Rect
                    key={`b${i}`}
                    x={x(i) - Math.min(4.5, step * 0.32)}
                    y={BAR_BASE - height}
                    width={Math.min(9, step * 0.64)}
                    height={height}
                    rx={1.5}
                    fill={colors.rain}
                    opacity={h.precipitationChance >= RAIN_SHOWN ? 1 : 0.4}
                  />
                );
              })}
              {/* Only the peak of each rainy stretch gets a number, so
                  neighboring labels don't run together. */}
              <G fontFamily={fonts.semiBold} fontSize={10} fill={colors.rain} textAnchor="middle">
                {hours.map((h, i) => {
                  const prev = i > 0 ? hours[i - 1].precipitationChance : -1;
                  const next = i < hours.length - 1 ? hours[i + 1].precipitationChance : -1;
                  const p = h.precipitationChance;
                  if (p < RAIN_SHOWN || p < prev || p <= next) return null;
                  return <SvgText key={`r${i}`} x={x(i)} y={BAR_BASE - (p / 100) * BAR_MAX - 4}>{p}</SvgText>;
                })}
              </G>

              <Polyline
                points={hours.map((h, i) => `${x(i).toFixed(1)},${y(h.temperatureF).toFixed(1)}`).join(' ')}
                fill="none"
                stroke={colors.text}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {/* A label goes under its point when the line beside it is
                  higher, so it never sits on the line. */}
              {labeled.map(i => (
                <G key={`t${i}`}>
                  <Circle cx={x(i)} cy={ys[i]} r={2.5} fill={colors.text} />
                  <SvgText
                    x={labelX(i)}
                    y={labelBelow(ys, i) ? ys[i] + 18 : ys[i] - 9}
                    textAnchor={anchor(i)}
                    fontFamily={fonts.semiBold}
                    fontSize={12}
                    fill={colors.text}
                  >
                    {`${temps[i]}°`}
                  </SvgText>
                </G>
              ))}
              {hours.map((h, i) =>
                i % EVERY === 0 ? (
                  <SvgText key={`a${i}`} x={labelX(i)} y={AXIS_Y} textAnchor={anchor(i)} fontFamily={fonts.regular} fontSize={10.5} fill={colors.textMuted}>
                    {h.label}
                  </SvgText>
                ) : null,
              )}
              <Circle cx={x(picked)} cy={y(hour.temperatureF)} r={5} fill={colors.accent} stroke={colors.background} strokeWidth={2} />
            </Svg>

            {/* The icons are animations, so they sit over the drawing rather
                than in it. Every third hour, like the labels. */}
            {hours.map((h, i) =>
              i % EVERY === 0 ? (
                <View key={`i${i}`} pointerEvents="none" style={[styles.icon, { left: Math.max(0, x(i) - ICON / 2) }]}>
                  <WeatherIcon condition={h.condition} size={ICON} />
                </View>
              ) : null,
            )}

            {/* Takes taps and sideways drags; up-and-down swipes still
                scroll the screen (see `drag` above). */}
            <View
              style={StyleSheet.absoluteFill}
              {...drag.panHandlers}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel="Next 24 hours"
              accessibilityValue={{ text: readoutText(hour) }}
              accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
              onAccessibilityAction={event => {
                const delta = event.nativeEvent.actionName === 'increment' ? 1 : -1;
                setPicked(p => Math.max(0, Math.min(hours.length - 1, p + delta)));
              }}
            />
          </>
        )}
      </View>

      <View style={styles.legend} importantForAccessibility="no-hide-descendants">
        <LegendItem styles={styles} label="Temperature">
          <Polyline points="1,8 6,3 11,6 17,1" fill="none" stroke={colors.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </LegendItem>
        <LegendItem styles={styles} label="Rain chance">
          <Rect x={2} y={4} width={4} height={6} rx={1} fill={colors.rain} />
          <Rect x={8} y={1} width={4} height={9} rx={1} fill={colors.rain} />
          <Rect x={14} y={6} width={3} height={4} rx={1} fill={colors.rain} />
        </LegendItem>
        <LegendItem styles={styles} label="Night">
          <Rect x={1} y={0.5} width={16} height={9} rx={2} fill={colors.surfaceAlt} stroke={colors.border} strokeWidth={1} />
        </LegendItem>
        <Text style={styles.hint}>↔ Drag for any hour</Text>
      </View>
    </View>
  );
}

function LegendItem({ label, styles, children }: { label: string; styles: ReturnType<typeof makeStyles>; children: React.ReactNode }) {
  return (
    <View style={styles.legendItem}>
      <Svg width={18} height={10}>{children}</Svg>
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  readout: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, marginBottom: spacing.xs },
  readoutMain: { flex: 1, minWidth: 0 },
  when: { ...typography.caption, fontSize: 12.5, color: colors.textMuted },
  readoutLine: { ...typography.body, fontFamily: fonts.semiBold, color: colors.text },
  readoutTemp: { ...typography.display, fontSize: 22, letterSpacing: -0.5, color: colors.text },
  readoutRain: { alignItems: 'flex-end' },
  rainValue: { ...typography.body, fontFamily: fonts.bold, fontSize: 18, color: colors.rain },
  icon: { position: 'absolute', top: 0 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14, rowGap: 4, marginTop: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { ...typography.caption, fontSize: 12.5, color: colors.textMuted },
  hint: { ...typography.caption, fontSize: 12.5, fontFamily: fonts.semiBold, color: colors.text, marginLeft: 'auto' },
});
