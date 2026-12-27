import React, { createContext, useContext, useMemo, type ReactNode } from 'react';
import { darkColors, lightColors, type ThemeColors } from './colors';

export interface AppTheme {
  colors: ThemeColors;
  isDark: boolean;
}

const lightTheme: AppTheme = { colors: lightColors, isDark: false };
const darkTheme: AppTheme = { colors: darkColors, isDark: true };

const ThemeContext = createContext<AppTheme>(lightTheme);

export interface ThemeProviderProps {
  children: ReactNode;
  /** Light ships in the first release; dark tokens exist for forward-compatibility. */
  scheme?: 'light' | 'dark';
}

export function ThemeProvider({ children, scheme = 'light' }: ThemeProviderProps) {
  const value = useMemo(() => (scheme === 'dark' ? darkTheme : lightTheme), [scheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): AppTheme {
  return useContext(ThemeContext);
}
