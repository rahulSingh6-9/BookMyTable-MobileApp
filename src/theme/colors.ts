/**
 * Color tokens (docs/DESIGN_SYSTEM.md §2). Components must never hard-code
 * hex values; they consume `useTheme().colors`.
 */
export interface ThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  primaryTint: string;
  aiBadge: string;
  aiBadgeRing: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  success: string;
  successBg: string;
  successText: string;
  warning: string;
  warningBg: string;
  warningText: string;
  info: string;
  infoBg: string;
  infoText: string;
  destructive: string;
  destructiveForeground: string;
  destructiveBg: string;
  destructiveText: string;
  border: string;
  input: string;
  ring: string;
  overlay: string;
  scrim: string;
  glassBg: string;
  glassBorder: string;
  star: string;
  skeleton: string;
  skeletonHighlight: string;
  link: string;
  disabledBg: string;
  disabledText: string;
  tabBar: string;
  tabInactive: string;
  imagePlaceholder: string;
  white: string;
  black: string;
  transparent: string;
}

export const lightColors: ThemeColors = {
  background: '#fbfaf9',
  foreground: '#0f1729',
  card: '#ffffff',
  cardForeground: '#0f1729',
  popover: '#ffffff',
  popoverForeground: '#0f1729',
  primary: '#df2316',
  primaryForeground: '#fbfaf9',
  primaryTint: 'rgba(223, 35, 22, 0.08)',
  aiBadge: '#741D27',
  aiBadgeRing: '#C6A36A',
  secondary: '#f0edea',
  secondaryForeground: '#0f1729',
  muted: '#f1f5f9',
  mutedForeground: '#65758b',
  accent: '#10b77f',
  accentForeground: '#ffffff',
  success: '#10b77f',
  successBg: 'rgba(16, 183, 127, 0.12)',
  successText: '#0b7a55',
  warning: '#d97706',
  warningBg: '#fef3c7',
  warningText: '#92400e',
  info: '#2563eb',
  infoBg: '#dbeafe',
  infoText: '#1d4ed8',
  destructive: '#ef4343',
  destructiveForeground: '#ffffff',
  destructiveBg: 'rgba(239, 67, 67, 0.12)',
  destructiveText: '#b42318',
  border: '#e5e7eb',
  input: '#e5e7eb',
  ring: '#df2316',
  overlay: 'rgba(15, 23, 41, 0.45)',
  scrim: 'rgba(15, 23, 41, 0.55)',
  glassBg: 'rgba(255, 255, 255, 0.92)',
  glassBorder: 'rgba(255, 255, 255, 0.5)',
  star: '#f59e0b',
  skeleton: '#f1f5f9',
  skeletonHighlight: '#e8edf4',
  link: '#b91c0f',
  disabledBg: '#f1f5f9',
  disabledText: '#94a3b8',
  tabBar: '#ffffff',
  tabInactive: '#65758b',
  imagePlaceholder: '#f1f5f9',
  white: '#ffffff',
  black: '#000000',
  transparent: 'transparent',
};

/**
 * Dark tokens exist for forward-compatibility only; the first release ships
 * light theme only (docs/DESIGN_SYSTEM.md §8).
 */
export const darkColors: ThemeColors = {
  background: '#080c16',
  foreground: '#fbfaf9',
  card: '#0c1322',
  cardForeground: '#fbfaf9',
  popover: '#0c1322',
  popoverForeground: '#fbfaf9',
  primary: '#e93225',
  primaryForeground: '#fbfaf9',
  primaryTint: 'rgba(233, 50, 37, 0.16)',
  aiBadge: '#741D27',
  aiBadgeRing: '#C6A36A',
  secondary: '#131d34',
  secondaryForeground: '#fbfaf9',
  muted: '#131d34',
  mutedForeground: '#94a3b8',
  accent: '#10b77f',
  accentForeground: '#ffffff',
  success: '#10b77f',
  successBg: 'rgba(16, 183, 127, 0.18)',
  successText: '#6ee7b7',
  warning: '#f59e0b',
  warningBg: 'rgba(245, 158, 11, 0.18)',
  warningText: '#fcd34d',
  info: '#60a5fa',
  infoBg: 'rgba(37, 99, 235, 0.22)',
  infoText: '#93c5fd',
  destructive: '#811d1d',
  destructiveForeground: '#fbfaf9',
  destructiveBg: 'rgba(239, 67, 67, 0.18)',
  destructiveText: '#fca5a5',
  border: '#16213c',
  input: '#16213c',
  ring: '#e93225',
  overlay: 'rgba(0, 0, 0, 0.6)',
  scrim: 'rgba(0, 0, 0, 0.65)',
  glassBg: 'rgba(12, 19, 34, 0.9)',
  glassBorder: 'rgba(255, 255, 255, 0.12)',
  star: '#fbbf24',
  skeleton: '#131d34',
  skeletonHighlight: '#1c2946',
  link: '#f87171',
  disabledBg: '#131d34',
  disabledText: '#64748b',
  tabBar: '#0c1322',
  tabInactive: '#94a3b8',
  imagePlaceholder: '#131d34',
  white: '#ffffff',
  black: '#000000',
  transparent: 'transparent',
};

/** Converts `#rrggbb` to an `rgba()` string with the given opacity (0–1). */
export function withAlpha(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) {
    return hex;
  }
  const red = parseInt(normalized.slice(0, 2), 16);
  const green = parseInt(normalized.slice(2, 4), 16);
  const blue = parseInt(normalized.slice(4, 6), 16);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${red}, ${green}, ${blue}, ${clamped})`;
}
