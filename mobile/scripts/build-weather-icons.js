// Copies the Meteocons Fill Lottie files the app uses into
// src/assets/meteocons/fill, and writes light-theme copies to
// src/assets/meteocons/fill-light with darker clouds. The stock clouds are
// near-white and almost disappear on the light theme's background.
// The detail screen's stats use the Monochrome style instead, kept quiet in
// each theme's muted text color and held still, in
// src/assets/meteocons/stats/{light,dark}. That includes the eight
// wind-direction arrows; each points the way its name says (wind-direction-n
// points north), so a wind from the south uses wind-direction-n.
//
// Run after changing ICONS or the Meteocons version:
//   node scripts/build-weather-icons.js
//
// Colors are swapped in the JSON itself rather than with lottie-react-native's
// colorFilters, which would flatten Fill's cloud gradients to one color.

const fs = require('fs');
const path = require('path');

const METEOCONS = path.join(__dirname, '..', 'node_modules', '@meteocons', 'lottie');
const OUT = path.join(__dirname, '..', 'src', 'assets', 'meteocons');

// Keep in sync with WeatherCondition in src/types/index.ts.
const ICONS = [
  'clear-day', 'clear-night', 'partly-cloudy-day', 'partly-cloudy-night',
  'cloudy', 'overcast', 'drizzle', 'rain', 'thunderstorms', 'hail', 'sleet', 'snow',
  'fog', 'haze', 'smoke',
];
// Keep in sync with StatIcon in src/types/index.ts.
const STAT_ICONS = [
  'wind', 'raindrop', 'humidity', 'thermometer-raindrop', 'sunrise', 'sunset', 'barometer',
  'wind-direction-n', 'wind-direction-ne', 'wind-direction-e', 'wind-direction-se',
  'wind-direction-s', 'wind-direction-sw', 'wind-direction-w', 'wind-direction-nw',
];

const LIGHT_THEME_COLORS = {
  '#e6effc': '#9fb3ca', // cloud body and outline
  '#f3f7fe': '#b9c8d9', // top of the cloud gradient
  '#e2e8f0': '#a3afbe', // fog lines
  '#b0bccd': '#7f8fa6', // overcast's back cloud
  '#94a3b8': '#6c7c93',
};
// Monochrome draws in black, with white for cut-outs (humidity's "%").
// These are textMuted and surface from src/constants/theme.ts; keep in sync.
// They use the neutral (overcast) palette; the sky tints shift textMuted only
// slightly, and an icon can't follow the tint once it's built.
const STAT_LIGHT_THEME_COLORS = { '#000000': '#5b6168', '#ffffff': '#fcfcfd' };
const STAT_DARK_THEME_COLORS = { '#000000': '#9da1a7', '#ffffff': '#1d1f22' };

const toHex = rgb => '#' + rgb.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const fromHex = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// Lottie colors are [r, g, b] in 0–1. Solid fills and strokes keep them in
// c.k; gradients keep `p` color stops as [offset, r, g, b] runs in g.k.k.
function recolor(node, colors) {
  if (Array.isArray(node)) return node.forEach(child => recolor(child, colors));
  if (!node || typeof node !== 'object') return;
  if ((node.ty === 'fl' || node.ty === 'st') && node.c && !node.c.a) {
    const swap = colors[toHex(node.c.k.slice(0, 3))];
    if (swap) node.c.k.splice(0, 3, ...fromHex(swap));
  }
  if ((node.ty === 'gf' || node.ty === 'gs') && node.g && !node.g.k.a) {
    const stops = node.g.k.k;
    for (let i = 0; i < node.g.p; i++) {
      const swap = colors[toHex(stops.slice(i * 4 + 1, i * 4 + 4))];
      if (swap) stops.splice(i * 4 + 1, 3, ...fromHex(swap));
    }
  }
  Object.values(node).forEach(child => recolor(child, colors));
}

// Wind draws its lines as a moving dash; held still, that's broken lines.
function removeDashes(node) {
  if (Array.isArray(node)) return node.forEach(removeDashes);
  if (!node || typeof node !== 'object') return;
  if (node.ty === 'st') delete node.d;
  Object.values(node).forEach(removeDashes);
}

// The wind-direction arrows wobble a few degrees each way. Held at the first
// frame they'd sit tilted, so the wobble is replaced with its midpoint.
function steadyRotation(node) {
  if (Array.isArray(node)) return node.forEach(steadyRotation);
  if (!node || typeof node !== 'object') return;
  if (node.r && node.r.a === 1 && node.r.k.length >= 2) {
    node.r = { a: 0, k: (node.r.k[0].s[0] + node.r.k[1].s[0]) / 2 };
  }
  Object.values(node).forEach(steadyRotation);
}

const recolored = (raw, colors, still = false) => {
  const json = JSON.parse(raw);
  recolor(json, colors);
  if (still) {
    removeDashes(json);
    steadyRotation(json);
  }
  return JSON.stringify(json);
};

for (const dir of ['fill', 'fill-light', 'stats/light', 'stats/dark']) {
  fs.mkdirSync(path.join(OUT, dir), { recursive: true });
}
const read = (style, name) => fs.readFileSync(path.join(METEOCONS, style, `${name}.json`), 'utf8');
for (const name of ICONS) {
  const raw = read('fill', name);
  fs.writeFileSync(path.join(OUT, 'fill', `${name}.json`), raw);
  fs.writeFileSync(path.join(OUT, 'fill-light', `${name}.json`), recolored(raw, LIGHT_THEME_COLORS));
}
for (const name of STAT_ICONS) {
  const raw = read('monochrome', name);
  fs.writeFileSync(path.join(OUT, 'stats', 'light', `${name}.json`), recolored(raw, STAT_LIGHT_THEME_COLORS, true));
  fs.writeFileSync(path.join(OUT, 'stats', 'dark', `${name}.json`), recolored(raw, STAT_DARK_THEME_COLORS, true));
}
console.log(`Wrote ${ICONS.length} weather icons and ${STAT_ICONS.length} stat icons to ${path.relative(process.cwd(), OUT)}`);
