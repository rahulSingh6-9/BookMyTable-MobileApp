import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { fontFamilies, typography, useTheme, type TextVariant } from '@/theme';

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: string;
  align?: TextStyle['textAlign'];
  /** Uses the editorial serif family (accent headings, brand wordmark). */
  serif?: boolean;
  weight?: TextStyle['fontWeight'];
  children?: React.ReactNode;
}

/** Text primitive that applies the design-system typography presets. */
export function AppText({
  variant = 'body',
  color,
  align,
  serif,
  weight,
  style,
  children,
  ...rest
}: AppTextProps) {
  const { colors } = useTheme();
  return (
    <Text
      {...rest}
      style={[
        typography[variant],
        { color: color ?? colors.foreground },
        align ? { textAlign: align } : null,
        serif ? { fontFamily: fontFamilies.serif } : null,
        weight ? { fontWeight: weight } : null,
        style,
      ]}>
      {children}
    </Text>
  );
}
