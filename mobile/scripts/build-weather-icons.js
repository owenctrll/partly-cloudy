// Copies the Meteocons Fill Lottie files the app uses into
// src/assets/meteocons/fill, and writes light-theme copies to
// src/assets/meteocons/fill-light with darker clouds. The stock clouds are
// near-white and almost disappear on the light theme's cream background.
//
// Run after changing ICONS or the Meteocons version:
//   node scripts/build-weather-icons.js
//
// Colors are swapped in the JSON itself rather than with lottie-react-native's
// colorFilters, which would flatten Fill's cloud gradients to one color.

const fs = require('fs');
const path = require('path');

const SOURCE = path.join(__dirname, '..', 'node_modules', '@meteocons', 'lottie', 'fill');
const OUT = path.join(__dirname, '..', 'src', 'assets', 'meteocons');

// Keep in sync with WeatherCondition in src/types/index.ts.
const ICONS = [
  'clear-day', 'clear-night', 'partly-cloudy-day', 'partly-cloudy-night',
  'cloudy', 'overcast', 'rain', 'thunderstorms', 'snow', 'fog',
];

const LIGHT_THEME_COLORS = {
  '#e6effc': '#9fb3ca', // cloud body and outline
  '#f3f7fe': '#b9c8d9', // top of the cloud gradient
  '#e2e8f0': '#a3afbe', // fog lines
  '#b0bccd': '#7f8fa6', // overcast's back cloud
  '#94a3b8': '#6c7c93',
};

const toHex = rgb => '#' + rgb.map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const fromHex = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

// Lottie colors are [r, g, b] in 0–1. Solid fills and strokes keep them in
// c.k; gradients keep `p` color stops as [offset, r, g, b] runs in g.k.k.
function recolor(node) {
  if (Array.isArray(node)) return node.forEach(recolor);
  if (!node || typeof node !== 'object') return;
  if ((node.ty === 'fl' || node.ty === 'st') && node.c && !node.c.a) {
    const swap = LIGHT_THEME_COLORS[toHex(node.c.k.slice(0, 3))];
    if (swap) node.c.k.splice(0, 3, ...fromHex(swap));
  }
  if ((node.ty === 'gf' || node.ty === 'gs') && node.g && !node.g.k.a) {
    const stops = node.g.k.k;
    for (let i = 0; i < node.g.p; i++) {
      const swap = LIGHT_THEME_COLORS[toHex(stops.slice(i * 4 + 1, i * 4 + 4))];
      if (swap) stops.splice(i * 4 + 1, 3, ...fromHex(swap));
    }
  }
  Object.values(node).forEach(recolor);
}

for (const dir of ['fill', 'fill-light']) fs.mkdirSync(path.join(OUT, dir), { recursive: true });
for (const name of ICONS) {
  const raw = fs.readFileSync(path.join(SOURCE, `${name}.json`), 'utf8');
  fs.writeFileSync(path.join(OUT, 'fill', `${name}.json`), raw);
  const light = JSON.parse(raw);
  recolor(light);
  fs.writeFileSync(path.join(OUT, 'fill-light', `${name}.json`), JSON.stringify(light));
}
console.log(`Wrote ${ICONS.length} icons to ${path.relative(process.cwd(), OUT)}`);
