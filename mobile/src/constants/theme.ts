// Sky console (the Oct 29 redesign): cool neutrals that take a tint from the
// sky, and an amber accent taken from the sun in the weather icons. These are
// the overcast palettes, the neutral ones; the clear-day and night tints are
// in the sky tint step. __tests__/themeContrast.test.ts checks every pairing
// the app uses against WCAG AA, so run it after changing a color.
export const darkColors = {
  background: '#141618',
  surface: '#1D1F22',
  surfaceAlt: '#27292D',
  accent: '#EDAA48',
  accentSoft: '#2A2620',
  // Section headings are large text (19 bold), which only needs 3:1, so in
  // light mode they can use a brighter amber than small accent text.
  accentLarge: '#EDAA48',
  onAccent: '#141618',
  text: '#ECEDEE',
  textMuted: '#9DA1A7',
  border: '#33363B',
  // The faint tint at the top of the screen, and the pressure lines.
  wash: '#1E2125',
  isobar: '#AEB6C0',
  // Rain chances in the forecast and the hourly graph's bars.
  rain: '#7DB3EA',
  severity: {
    // Lighter than before (#F0576F) so alert text passes 4.5:1 on surfaceAlt.
    extreme: '#F26A7F',
    severe: '#F5895A',
    moderate: '#E3B94F',
    // Cool gray, not green: green reads as "all clear".
    minor: '#A3A9B0',
  },
  // Pale backgrounds for alerts; each severity color passes 4.5:1 on its own.
  severitySoft: {
    extreme: '#3D1F27',
    severe: '#3A251C',
    moderate: '#35301D',
    minor: '#262B31',
  },
};

export type ThemeColors = typeof darkColors;

// Severity hues are darkened so they still read as text on light surfaces.
export const lightColors: ThemeColors = {
  background: '#EFF0F2',
  surface: '#FCFCFD',
  surfaceAlt: '#E4E6E9',
  accent: '#875300',
  accentSoft: '#F8EEDD',
  accentLarge: '#B06A00',
  onAccent: '#FFFFFF',
  text: '#1D2126',
  textMuted: '#5B6168',
  border: '#D5D9DE',
  wash: '#DCDFE3',
  isobar: '#5A6573',
  rain: '#2E6BB0',
  // Each at least 4.5:1 on surfaceAlt (alert pills), so pill text passes
  // WCAG AA; higher on background and surface.
  severity: {
    extreme: '#C2233D',
    severe: '#A54A19',
    moderate: '#7A610E',
    minor: '#5E656D',
  },
  severitySoft: {
    extreme: '#FBE7EA',
    severe: '#FBEBE3',
    moderate: '#F7F0DA',
    minor: '#EBEDF0',
  },
};

// Screens with a sky (the dashboard, a location's detail) tint their
// neutrals toward it: a cool blue on a clear day, deep navy at night. The
// overcast palettes above are the neutral ones, used by every other sky and
// by screens without one.
export type ScreenTint = 'day' | 'cloudy' | 'night';

const SKY_TINTS: Record<'light' | 'dark', Record<'day' | 'night', Partial<ThemeColors>>> = {
  light: {
    day: {
      background: '#EDF3F9', surface: '#FBFDFF', surfaceAlt: '#E1EAF3', accent: '#8A5300', accentSoft: '#FBEFD9',
      text: '#16202B', textMuted: '#526273', border: '#D1DDE9', wash: '#D3E3F3', isobar: '#2F6A9E',
    },
    night: {
      background: '#EEEFF7', surface: '#FCFCFF', surfaceAlt: '#E2E4F0', accent: '#8A5300', accentSoft: '#FAEFDC',
      text: '#171A2C', textMuted: '#585D78', border: '#D4D7E6', wash: '#D9DCF1', isobar: '#4A55A0',
    },
  },
  dark: {
    day: {
      background: '#0F1621', surface: '#17212E', surfaceAlt: '#202C3B', accent: '#F2AE45', accentLarge: '#F2AE45',
      accentSoft: '#2B261D', onAccent: '#0F1621', text: '#E8EEF4', textMuted: '#95A4B5', border: '#2A3747',
      wash: '#172843', isobar: '#8DB6E0',
    },
    night: {
      background: '#0B1020', surface: '#131A2F', surfaceAlt: '#1B2340', accent: '#F2AE45', accentLarge: '#F2AE45',
      accentSoft: '#2A2620', onAccent: '#0B1020', text: '#E8E9F2', textMuted: '#959CB8', border: '#252E4B',
      wash: '#111A3C', isobar: '#9AA8E8',
    },
  },
};

export function tintedColors(scheme: 'light' | 'dark', tint: ScreenTint): ThemeColors {
  const base = scheme === 'light' ? lightColors : darkColors;
  return tint === 'cloudy' ? base : { ...base, ...SKY_TINTS[scheme][tint] };
}

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
// pill: fully round ends — circles, dots, segmented toggles, tags.
export const radius = { sm: 6, md: 12, lg: 20, pill: 999 };

// Dims the screen behind menus and dialogs, the same in both themes.
export const scrim = 'rgba(0, 0, 0, 0.45)';

// Archivo (headings) + Public Sans (body), per the Sprint 1 redesign, plus
// Archivo at its widest and heaviest for the big temperatures. The
// files are in android/app/src/main/assets/fonts — static weights cut from
// the Google Fonts variable fonts, with their OFL licenses. Android treats
// each weight as its own family, so pick the weight with fontFamily and
// never set fontWeight: on a custom font Android fake-bolds it again.
export const fonts = {
  heading: 'Archivo-Bold',
  temperature: 'Archivo-ExpandedExtraBold',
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
  // The big temperatures (detail sky card, current-location card). Expanded
  // type is wide, so it's pulled in a little.
  display: { fontFamily: fonts.temperature, fontSize: 52, letterSpacing: -1.5 },
  brand: { fontFamily: fonts.heading, fontSize: 34 }, // app name on the login screen
  h1: { fontFamily: fonts.heading, fontSize: 28 },
  h2: { fontFamily: fonts.headingSemiBold, fontSize: 20 },
  // Section headings ("Favorites", "Forecast"), usually in accentLarge.
  // 19 bold counts as large text for WCAG, which is what lets accentLarge
  // be brighter than the accent used for small text.
  heading: { fontFamily: fonts.heading, fontSize: 19 },
  body: { fontFamily: fonts.regular, fontSize: 15 },
  bodySmall: { fontFamily: fonts.regular, fontSize: 13 },
  caption: { fontFamily: fonts.regular, fontSize: 12 },
  // Small labels in sentence case: "Notifications", "Wind", "Email".
  // Spaced capitals were dropped in the redesign; they read as shouting.
  label: { fontFamily: fonts.semiBold, fontSize: 13 },
  micro: { fontFamily: fonts.semiBold, fontSize: 11 },
};