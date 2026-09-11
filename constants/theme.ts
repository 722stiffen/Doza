export const colors = {
  accent: '#5B6CFF',
  accentMuted: '#8E99FF',
  neutral: '#0F1115',
  neutralSoft: '#1A1D24',
  neutralBorder: '#2A2E38',
  surface: '#15181F',
  text: '#F5F6F8',
  textMuted: '#9AA0AC',
  danger: '#EF4444',
  success: '#22C55E',
  warning: '#F59E0B',
  overlay: 'rgba(0,0,0,0.6)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  pill: 999,
};

export const typography = {
  title: { fontSize: 32, fontWeight: '700' as const, lineHeight: 38 },
  heading: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  body: { fontSize: 16, fontWeight: '400' as const, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: '600' as const, lineHeight: 18 },
  caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
};

export const theme = { colors, spacing, radius, typography };
export default theme;