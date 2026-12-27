import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, shadows, spacing, useTheme } from '@/theme';

export interface CardProps {
  children?: React.ReactNode;
  padded?: boolean;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Rounded surface with the soft card shadow from the design system. */
export function Card({ children, padded = true, elevated = false, style, testID }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      testID={testID}
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: radius.lg,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          padding: padded ? spacing[4] : 0,
        },
        elevated ? shadows.elevated : shadows.card,
        style,
      ]}>
      {children}
    </View>
  );
}
