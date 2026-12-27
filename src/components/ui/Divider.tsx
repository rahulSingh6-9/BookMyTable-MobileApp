import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';

export interface DividerProps {
  style?: StyleProp<ViewStyle>;
  inset?: number;
}

export function Divider({ style, inset = 0 }: DividerProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: inset },
        style,
      ]}
    />
  );
}
