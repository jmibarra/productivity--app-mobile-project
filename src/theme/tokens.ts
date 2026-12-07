// Tokens visuales compartidos entre Web y Mobile
export const colors = {
    bgCanvas: '#F8FAFC',
    bgSurface: '#FFFFFF',
    bgSubtle: '#F1F5F9',
    borderDefault: '#E2E8F0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    accentPrimary: '#2563EB',
    accentHover: '#1D4ED8',
    accentSoft: '#EFF6FF',
    statusSuccess: '#16A34A',
    statusWarning: '#D97706',
    statusDanger: '#DC2626',
} as const;

export const notePalette = [
    '#FEF9C3',
    '#DCFCE7',
    '#DBEAFE',
    '#FCE7F3',
    '#EDE9FE',
    '#FFEDD5',
] as const;

export type NotePaletteColor = (typeof notePalette)[number];

export const spacing = {
    1: 4,
    2: 8,
    3: 12,
    4: 16,
    5: 24,
    6: 32,
} as const;

export const radius = {
    sm: 6,
    md: 10,
    lg: 16,
} as const;

export const typography = {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 20,
    xl: 24,
} as const;
