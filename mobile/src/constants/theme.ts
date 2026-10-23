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
    // Violet, not green: green reads as "all clear", and blue would blur
    // with the accent used for buttons and links.
    minor: '#A99BE0',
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
  // Each at least 4.5:1 on surfaceAlt (alert pills), so pill text passes
  // WCAG AA; higher on background and surface.
  severity: {
    extreme: '#C2233D',
    severe: '#A54A19',
    moderate: '#7A610E',
    minor: '#62509F',
  },
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
// pill: fully round ends — circles, dots, segmented toggles, tags.
export const radius = { sm: 6, md: 12, lg: 20, pill: 999 };

// Archivo (headings) + Public Sans (body), per the Sprint 1 redesign. The
// files are in android/app/src/main/assets/fonts — static weights cut from
// the Google Fonts variable fonts, with their OFL licenses. Android treats
// each weight as its own family, so pick the weight with fontFamily and
// never set fontWeight: on a custom font Android fake-bolds it again.
export const fonts = {
  heading: 'Archivo-Bold',
  headingSemiBold: 'Archivo-SemiBold',
  regular: 'PublicSans-Regular',
  italic: 'PublicSans-Italic',
  semiBold: 'PublicSans-SemiBold',
  bold: 'PublicSans-Bold',
};

// Every Text style should start from one of these, so it gets a font
// family — a Text without one falls back to Roboto. Override the weight
// with fontFamily: fonts.semiBold / fonts.bold.
export const typography = {
  display: { fontFamily: fonts.heading, fontSize: 52 }, // detail hero temperature
  brand: { fontFamily: fonts.heading, fontSize: 34 }, // app name on the login screen
  h1: { fontFamily: fonts.heading, fontSize: 28 },
  h2: { fontFamily: fonts.headingSemiBold, fontSize: 20 },
  body: { fontFamily: fonts.regular, fontSize: 15 },
  bodySmall: { fontFamily: fonts.regular, fontSize: 13 },
  caption: { fontFamily: fonts.regular, fontSize: 12 },
  // Spaced caps section labels: "NOTIFICATIONS", "WHAT", "WIND".
  label: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.5 },
  micro: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1 },
};