/**
 * Design tokens.
 *
 * Brand colours are unchanged (indigo primary, grey canvas). The revamp adds
 * shape and depth tokens: white cards with generous radii and a faint
 * indigo shadow, a pale primary tint for icon tiles and inactive pills, and
 * a warm yellow accent reserved for the main "+" action.
 */

export const lightColors = {
  primary: '#4F46E5',
  primaryLight: '#818CF8',
  primaryDark: '#3730A3',
  /** Pale tint of primary: icon tiles, inactive pills, selected rows. */
  primarySoft: '#EEF2FF',
  /** Warm accent for the single most important action. */
  accent: '#FFC21A',
  background: '#F3F4F6',
  surface: '#FFFFFF',
  text: '#111827',
  textSecondary: '#6B7280',
  textLight: '#9CA3AF',
  border: '#E5E7EB',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
  /** Colour of card shadows. */
  shadow: '#3730A3',
};

export const darkColors: typeof lightColors = {
  primary: '#6366F1',
  primaryLight: '#818CF8',
  primaryDark: '#4338CA',
  primarySoft: '#272A5C',
  accent: '#FFC21A',
  background: '#0F172A',
  surface: '#1E293B',
  text: '#F1F5F9',
  textSecondary: '#94A3B8',
  textLight: '#64748B',
  border: '#334155',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  info: '#3B82F6',
  shadow: '#000000',
};

// Default export for backward compat — will be overridden by ThemeContext in practice
export const colors = lightColors;

export type ThemeColors = typeof lightColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  pill: 999,
};

/** Soft, slightly purple card shadow. Spread into a style object. */
export function cardShadow(c: ThemeColors, strength: 'soft' | 'raised' = 'soft') {
  const raised = strength === 'raised';
  return {
    shadowColor: c.shadow,
    shadowOffset: { width: 0, height: raised ? 10 : 6 },
    shadowOpacity: c.shadow === '#000000' ? (raised ? 0.4 : 0.25) : raised ? 0.16 : 0.07,
    shadowRadius: raised ? 22 : 16,
    elevation: raised ? 6 : 2,
  };
}
