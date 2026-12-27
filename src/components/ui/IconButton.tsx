import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { touch, useTheme } from '@/theme';

export interface IconButtonProps {
  icon: LucideIcon;
  onPress?: () => void;
  accessibilityLabel: string;
  size?: number;
  iconSize?: number;
  color?: string;
  /** Optional SVG fill (e.g. a filled heart for an active favorite). */
  fill?: string;
  /** `glass` is used over photos, `plain` on canvas, `surface` on cards. */
  variant?: 'plain' | 'surface' | 'glass';
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon: Icon,
  onPress,
  accessibilityLabel,
  size = touch.iconButton,
  iconSize = 22,
  color,
  fill,
  variant = 'plain',
  disabled = false,
  testID,
  style,
}: IconButtonProps) {
  const { colors } = useTheme();
  const backgrounds = {
    plain: colors.transparent,
    surface: colors.card,
    glass: colors.glassBg,
  } as const;
  const resolvedColor = disabled ? colors.disabledText : color ?? colors.foreground;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: backgrounds[variant],
          opacity: pressed ? 0.7 : 1,
        },
        variant === 'glass'
          ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.glassBorder }
          : null,
        style,
      ]}>
      <Icon size={iconSize} color={resolvedColor} strokeWidth={2} fill={disabled ? undefined : fill} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
