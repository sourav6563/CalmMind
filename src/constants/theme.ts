import '@/global.css';

/**
 * calmMind Zen design tokens — single source of truth.
 * Warm, organic Japanese & Nordic mindfulness palette.
 */
export const ZenColors = {
  background: '#F7F5EE',
  backgroundSecondary: '#EFECE3',
  cardSurface: '#FFFFFF',
  cardBorder: '#EAE6DB',
  cardShadow: 'rgba(50, 40, 30, 0.04)',

  primarySage: '#4E7158',
  primarySageHover: '#42624B',
  primarySageSoft: '#E4ECE5',

  textPrimary: '#222522',
  textSecondary: '#6B7068',
  textMuted: '#9BA098',

  badges: {
    sage: { bg: '#E4ECE5', fg: '#4E7158' },
    cyan: { bg: '#E0EEF1', fg: '#3D7886' },
    blue: { bg: '#E2EBF5', fg: '#42709E' },
    lavender: { bg: '#EFE7F6', fg: '#76569B' },
    peach: { bg: '#F9EBE0', fg: '#B36D48' },
    blush: { bg: '#FCE6E6', fg: '#BA4C52' },
  },
} as const;
