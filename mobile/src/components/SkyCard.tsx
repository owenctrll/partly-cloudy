import React, { useMemo } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { radius } from '../constants/theme';
import { useTheme } from '../theme/ThemeContext';
import type { WeatherCondition } from '../types';

// A card whose background is a sky matching the weather: sunlight around
// the sun, a cloud layer, rain streaks, snow, low mist, a lightning glow, or
// stars. Designed on https://claude.ai/artifact/97PTWjnpHN5xUHW5ayZRH4; the
// numbers here are in that page's 400×140 drawing, cropped to the card's
// shape from the left edge so the glow stays behind the icon.

type SkyKind = 'day' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog' | 'night';

const SKY_FOR: Record<WeatherCondition, SkyKind> = {
  'clear-day': 'day',
  'partly-cloudy-day': 'day',
  cloudy: 'cloudy',
  overcast: 'cloudy',
  rain: 'rain',
  thunderstorms: 'storm',
  snow: 'snow',
  fog: 'fog',
  'clear-night': 'night',
  'partly-cloudy-night': 'night',
};

interface Glow { x: number; y: number; r: number; color: string; opacity: number; mid?: string }

// Gradient stops run top to bottom.
const SKIES: Record<SkyKind, { stops: string[]; glow?: Glow }> = {
  // Sunlight brightens the sky toward white around the sun; a yellow glow
  // over blue turns muddy and doesn't match the icon's amber sun.
  day: { stops: ['#1F5A92', '#3576AE', '#6A9CC6'], glow: { x: 60, y: 70, r: 140, color: '#FFFFFF', opacity: 0.34, mid: '#CFE6FF' } },
  cloudy: { stops: ['#465466', '#5E6E83', '#7B8A9D'], glow: { x: 330, y: 0, r: 220, color: '#FFFFFF', opacity: 0.12 } },
  rain: { stops: ['#36435A', '#4D5C74', '#66758C'] },
  storm: { stops: ['#171B28', '#272C41', '#3B3758'], glow: { x: 340, y: 40, r: 170, color: '#C6B6FF', opacity: 0.32 } },
  snow: { stops: ['#4F607A', '#677B96', '#8698B0'] },
  fog: { stops: ['#4C5562', '#626C79', '#7B8592'] },
  night: { stops: ['#0B1229', '#16224A', '#283C6B'], glow: { x: 60, y: 70, r: 110, color: '#BFD6FF', opacity: 0.28 } },
};

const W = 400;
const H = 140;

// Same pattern on every render, so the stars and flakes don't jump around.
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

// Where the icon and the text sit in the drawing; details stay out of them.
const inIcon = (x: number, y: number) => x < 150 && y > 18 && y < 122;
const inText = (x: number, y: number) => x < 300 && y > 22 && y < 128;

function Details({ kind }: { kind: SkyKind }) {
  const rnd = seeded(kind.length * 97 + 13);

  if (kind === 'rain' || kind === 'storm') {
    return (
      <G stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round">
        {Array.from({ length: 26 }, (_, i) => {
          const x = 120 + rnd() * 300, y = rnd() * H, len = 10 + rnd() * 10;
          return <Line key={i} x1={x} y1={y} x2={x - len * 0.35} y2={y + len} strokeOpacity={0.1 + rnd() * 0.1} />;
        })}
      </G>
    );
  }

  if (kind === 'cloudy') {
    // An even cloud layer along the top and bottom, with many small faint
    // puffs giving it a soft billowy edge and a faint shade under the top.
    const edge = (y: number) =>
      Array.from({ length: 17 }, (_, i) => ({
        x: -20 + i * (460 / 16) + (rnd() - 0.5) * 8,
        y: y + (rnd() - 0.5) * 6,
        r: 30 + rnd() * 8,
      }));
    const top = edge(26);
    const bottom = edge(120);
    return (
      <>
        <Defs>
          <LinearGradient id="layerTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.2} />
            <Stop offset="0.32" stopColor="#FFFFFF" stopOpacity={0.08} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="layerBottom" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.18} />
            <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={0.07} />
            <Stop offset="0.48" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
          <RadialGradient id="puff">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.1} />
            <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0.05} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="shade">
            <Stop offset="0" stopColor="#1E2734" stopOpacity={0.12} />
            <Stop offset="0.6" stopColor="#1E2734" stopOpacity={0.05} />
            <Stop offset="1" stopColor="#1E2734" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={W} height={H} fill="url(#layerTop)" />
        <Rect width={W} height={H} fill="url(#layerBottom)" />
        {top.map((p, i) => <Circle key={`s${i}`} cx={p.x} cy={p.y + 18} r={p.r} fill="url(#shade)" />)}
        {[...top, ...bottom].map((p, i) => <Circle key={`p${i}`} cx={p.x} cy={p.y} r={p.r} fill="url(#puff)" />)}
      </>
    );
  }

  if (kind === 'snow') {
    // Three depths: tiny sharp flakes far away, six-armed flakes in the
    // middle, soft out-of-focus ones up close. Only the faint far flakes
    // fall behind the text.
    const spot = (avoidText: boolean) => {
      let x: number, y: number;
      do { x = rnd() * W; y = rnd() * H; } while (inIcon(x, y) || (avoidText && inText(x, y)));
      return { x, y };
    };
    const far = Array.from({ length: 28 }, () => {
      const { x, y } = spot(false);
      return { x, y, r: 0.7 + rnd() * 0.7, o: inText(x, y) ? 0.2 + rnd() * 0.15 : 0.45 + rnd() * 0.35 };
    });
    const mid = Array.from({ length: 7 }, () => {
      const { x, y } = spot(true);
      return { x, y, r: 2.4 + rnd() * 1.8, turn: rnd() * 60, o: 0.45 + rnd() * 0.25 };
    });
    const near = Array.from({ length: 8 }, () => ({ ...spot(true), r: 5 + rnd() * 5 }));
    return (
      <>
        <Defs>
          <RadialGradient id="flake">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.62} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.28} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {far.map((f, i) => <Circle key={`f${i}`} cx={f.x} cy={f.y} r={f.r} fill="#FFFFFF" fillOpacity={f.o} />)}
        {mid.map((f, i) => (
          <G key={`m${i}`} stroke="#FFFFFF" strokeOpacity={f.o} strokeWidth={0.9} strokeLinecap="round">
            {[0, 60, 120].map(a => {
              const t = ((f.turn + a) * Math.PI) / 180;
              const dx = Math.cos(t) * f.r, dy = Math.sin(t) * f.r;
              return <Line key={a} x1={f.x - dx} y1={f.y - dy} x2={f.x + dx} y2={f.y + dy} />;
            })}
          </G>
        ))}
        {near.map((f, i) => <Circle key={`n${i}`} cx={f.x} cy={f.y} r={f.r} fill="url(#flake)" />)}
      </>
    );
  }

  if (kind === 'fog') {
    // Haze thickening toward the ground, then soft overlapping mist banks.
    const banks = [[60, 120, 150, 34], [210, 132, 170, 36], [350, 116, 140, 32], [140, 92, 120, 22], [300, 84, 110, 20]];
    return (
      <>
        <Defs>
          <LinearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.25" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0.24} />
          </LinearGradient>
          <RadialGradient id="mist">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.2} />
            <Stop offset="0.6" stopColor="#FFFFFF" stopOpacity={0.08} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={W} height={H} fill="url(#haze)" />
        {banks.map(([cx, cy, rx, ry], i) => <Ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#mist)" />)}
      </>
    );
  }

  if (kind === 'night') {
    const stars = Array.from({ length: 30 }, () => ({
      x: rnd() * W, y: rnd() * H * 0.85, r: 0.6 + rnd() * 1, o: 0.35 + rnd() * 0.55,
    })).filter(s => !(s.x < 150 && s.y > 20 && s.y < 110)); // keep the moon area clear
    return (
      <>
        {stars.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" fillOpacity={s.o} />)}
      </>
    );
  }

  return null;
}

interface Props {
  condition: WeatherCondition;
  style?: ViewStyle;
  children: React.ReactNode;
}

export function SkyCard({ condition, style, children }: Props) {
  const { scheme } = useTheme();
  const kind = SKY_FOR[condition];
  const sky = SKIES[kind];
  const glow = sky.glow;

  // The drawing only depends on the sky and theme, not on the card's text.
  const background = useMemo(
    () => (
      <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMinYMid slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0.35" y2="1">
            {sky.stops.map((color, i) => (
              <Stop key={i} offset={i / (sky.stops.length - 1)} stopColor={color} />
            ))}
          </LinearGradient>
          {glow && (
            <RadialGradient id="glow" gradientUnits="userSpaceOnUse" cx={glow.x} cy={glow.y} r={glow.r}>
              {[
                <Stop key="center" offset="0" stopColor={glow.color} stopOpacity={glow.opacity} />,
                ...(glow.mid ? [<Stop key="mid" offset="0.4" stopColor={glow.mid} stopOpacity={glow.opacity * 0.5} />] : []),
                <Stop key="edge" offset="1" stopColor={glow.mid ?? glow.color} stopOpacity={0} />,
              ]}
            </RadialGradient>
          )}
        </Defs>
        <Rect width={W} height={H} fill="url(#sky)" />
        {/* Dark mode: the same sky, a little deeper. */}
        {scheme === 'dark' && <Rect width={W} height={H} fill="#000000" opacity={0.28} />}
        {glow && <Rect width={W} height={H} fill="url(#glow)" />}
        <Details kind={kind} />
      </Svg>
    ),
    [kind, sky, glow, scheme],
  );

  return (
    <View style={[styles.card, style]}>
      {background}
      {children}
    </View>
  );
}

// Text on a sky card: white with a soft shadow so it reads on the lighter
// parts of the sky.
export const skyText = {
  color: '#FFFFFF',
  textShadowColor: 'rgba(0, 0, 0, 0.22)',
  textShadowOffset: { width: 0, height: 1 },
  textShadowRadius: 2,
} as const;

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.16)',
  },
});
