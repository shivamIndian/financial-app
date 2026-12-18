export const colors = {
  // Brand & Core
  navy: '#0F1D3A',
  navyLight: '#1E325C',
  navyMuted: '#334155',

  // Positive / Growth
  teal: '#0D9488',
  tealBright: '#14B8A6',
  mint: '#10B981',
  mintSoft: '#D1FAE5',
  tealSoft: '#CCFBF1',

  // Alerts & Warnings
  coral: '#F97066',
  coralDark: '#E11D48',
  coralSoft: '#FFE4E6',
  amber: '#F59E0B',
  amberSoft: '#FEF3C7',

  // Neutrals
  background: '#F6F8FC',
  surface: '#FFFFFF',
  surfaceSubtle: '#EEF2F8',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  // Text
  textPrimary: '#0F1D3A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  textInverse: '#FFFFFF',

  // Accent
  indigo: '#4F46E5',
  indigoSoft: '#E0E7FF',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 44,
} as const;

export const radii = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const typography = {
  display: {
    fontSize: 30,
    fontWeight: '800' as const,
    letterSpacing: -0.6,
    lineHeight: 36,
  },
  h1: {
    fontSize: 24,
    fontWeight: '700' as const,
    letterSpacing: -0.4,
    lineHeight: 30,
  },
  h2: {
    fontSize: 19,
    fontWeight: '700' as const,
    letterSpacing: -0.2,
    lineHeight: 25,
  },
  h3: {
    fontSize: 16,
    fontWeight: '600' as const,
    lineHeight: 22,
  },
  body: {
    fontSize: 15,
    fontWeight: '400' as const,
    lineHeight: 22,
  },
  bodyMedium: {
    fontSize: 15,
    fontWeight: '500' as const,
    lineHeight: 22,
  },
  caption: {
    fontSize: 13,
    fontWeight: '500' as const,
    lineHeight: 18,
  },
  micro: {
    fontSize: 11,
    fontWeight: '600' as const,
    letterSpacing: 0.4,
    lineHeight: 14,
  },
} as const;

export const shadows = {
  card: {
    shadowColor: '#0F1D3A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  elevated: {
    shadowColor: '#0F1D3A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
} as const;
