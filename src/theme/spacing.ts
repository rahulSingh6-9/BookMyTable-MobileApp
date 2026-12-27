import type { ViewStyle } from 'react-native';

/** 4-pt spacing grid (dp). */
export const spacing = {
  0: 0,
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 28,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const touch = {
  min: 48,
  iconButton: 44,
} as const;

export const layout = {
  screenPadding: 20,
  headerHeight: 56,
  tabBarHeight: 64,
  stickyBarBottomPadding: 96,
  cardPadding: 16,
  maxContentWidth: 720,
} as const;

export const shadows: Record<'none' | 'card' | 'elevated', ViewStyle> = {
  none: {},
  card: {
    elevation: 2,
    shadowColor: '#000000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  elevated: {
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
};
