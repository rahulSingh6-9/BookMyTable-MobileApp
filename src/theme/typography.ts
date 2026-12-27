import { Platform, type TextStyle } from 'react-native';

/**
 * Typography presets (docs/DESIGN_SYSTEM.md §3).
 *
 * Brand fonts (Inter / Newsreader) are not bundled yet, so Android system
 * sans-serif is used for UI text and the platform serif for editorial accents.
 * Replacing the font families later only requires editing this file.
 */
export const fontFamilies = {
  sans: Platform.select({ android: 'sans-serif', ios: 'System', default: 'sans-serif' }),
  serif: Platform.select({ android: 'serif', ios: 'Georgia', default: 'serif' }),
} as const;

export type TextVariant =
  | 'displayHero'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'title'
  | 'body'
  | 'bodyMedium'
  | 'label'
  | 'caption'
  | 'overline'
  | 'button'
  | 'price';

export const typography: Record<TextVariant, TextStyle> = {
  displayHero: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '600',
    letterSpacing: -1,
  },
  h1: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.84,
  },
  h2: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600',
    letterSpacing: -0.55,
  },
  h3: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.36,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    letterSpacing: -0.16,
  },
  body: {
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '400',
    letterSpacing: 0,
  },
  bodyMedium: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '500',
    letterSpacing: 0,
  },
  label: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    letterSpacing: 0,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
    letterSpacing: 0,
  },
  overline: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.88,
    textTransform: 'uppercase',
  },
  button: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    letterSpacing: 0,
  },
  price: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.16,
  },
};
