export const colors = {
  background: '#0B1220',
  surface: '#141C2E',
  surfaceAlt: '#1E2A45',
  primary: '#4C8DFF',
  text: '#F2F5FA',
  textMuted: '#8C97AD',
  border: '#26314A',
  severity: {
    extreme: '#D7263D',
    severe: '#F46036',
    moderate: '#F5C518',
    minor: '#6FCF97',
  },
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { sm: 6, md: 12, lg: 20 };

export const typography = {
  h1: { fontSize: 28, fontWeight: '700' as const },
  h2: { fontSize: 20, fontWeight: '600' as const },
  body: { fontSize: 15, fontWeight: '400' as const },
  caption: { fontSize: 12, fontWeight: '400' as const },
};
