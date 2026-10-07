export const darkColors = {
  background: '#1B1815',
  surface: '#25211B',
  surfaceAlt: '#302A22',
  accent: '#7FA9C7',
  accentSoft: '#26333E',
  onAccent: '#1B1815',
  text: '#F4EEE2',
  textMuted: '#A79A87',
  border: '#3B342A',
  severity: {
    extreme: '#F0576F',
    severe: '#F5895A',
    moderate: '#E3B94F',
    minor: '#6FBB8E',
  },
};

export type ThemeColors = typeof darkColors;

// Warm-paper counterpart to the dark palette. Severity hues are darkened so
// they still read as text (e.g. LocationCard alert pill) on light surfaces.
export const lightColors: ThemeColors = {
  background: '#F6F1E8',
  surface: '#FFFCF6',
  surfaceAlt: '#EDE5D7',
  accent: '#3F6F92',
  accentSoft: '#DCE7EF',
  onAccent: '#FFFFFF',
  text: '#2A241D',
  textMuted: '#6E6253',
  border: '#DCD1BF',
  severity: {
    extreme: '#C8243F',
    severe: '#B9531C',
    moderate: '#8F7110',
    minor: '#2E7F4F',
  },
};

// TODO(design): Archivo (headings) + Public Sans (body) per Sprint 1
// redesign — deferred, needs font linking. Using system default for now.
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { sm: 6, md: 12, lg: 20 };

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const },
  h2: { fontSize: 20, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
};