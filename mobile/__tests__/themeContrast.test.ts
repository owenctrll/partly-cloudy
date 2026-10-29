import { ThemeColors, tintedColors } from '../src/constants/theme';

// WCAG 2.x contrast for every text/background pairing the app uses, so a
// color change can't quietly drop below AA. Small text needs 4.5:1; the
// section headings are large text (19 bold) and need 3:1.

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const pairings = (c: ThemeColors): [string, string, string, number][] => [
  ['text on background', c.text, c.background, 4.5],
  ['text on surface', c.text, c.surface, 4.5],
  ['text on surfaceAlt', c.text, c.surfaceAlt, 4.5],
  ['textMuted on background', c.textMuted, c.background, 4.5],
  ['textMuted on surface', c.textMuted, c.surface, 4.5],
  ['textMuted on surfaceAlt', c.textMuted, c.surfaceAlt, 4.5],
  ['textMuted on wash', c.textMuted, c.wash, 4.5],
  ['accent on background', c.accent, c.background, 4.5],
  ['accent on surface', c.accent, c.surface, 4.5],
  ['accent on accentSoft', c.accent, c.accentSoft, 4.5],
  ['onAccent on accent', c.onAccent, c.accent, 4.5],
  ['accentLarge on background', c.accentLarge, c.background, 3],
  ['accentLarge on wash', c.accentLarge, c.wash, 3],
  ['rain on background', c.rain, c.background, 4.5],
  ['rain on surface', c.rain, c.surface, 4.5],
  ...(Object.keys(c.severity) as (keyof ThemeColors['severity'])[]).flatMap(level => [
    [`${level} on surface`, c.severity[level], c.surface, 4.5],
    [`${level} on surfaceAlt`, c.severity[level], c.surfaceAlt, 4.5],
    [`${level} on its soft background`, c.severity[level], c.severitySoft[level], 4.5],
    [`Take action badge text on ${level}`, c.onAccent, c.severity[level], 4.5],
    [`text on ${level} soft background`, c.text, c.severitySoft[level], 4.5],
    [`textMuted on ${level} soft background`, c.textMuted, c.severitySoft[level], 4.5],
  ] as [string, string, string, number][]),
];

// Every sky tint in both modes: the overcast (neutral) palettes and the
// clear-day and night tints.
describe.each(
  (['light', 'dark'] as const).flatMap(scheme =>
    (['cloudy', 'day', 'night'] as const).map(tint => [`${scheme} ${tint}`, tintedColors(scheme, tint)] as const),
  ),
)('%s contrast', (_, colors) => {
  it.each(pairings(colors))('%s', (_name, fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
  });
});
