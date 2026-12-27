import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { radius, spacing, touch, useTheme } from '@/theme';
import { AppText } from './AppText';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
  testID?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const HEIGHTS: Record<ButtonSize, number> = { sm: 40, md: touch.min, lg: 54 };
const FONT_SIZE: Record<ButtonSize, number> = { sm: 14, md: 15, lg: 16 };

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon: Icon,
  iconPosition = 'left',
  fullWidth = true,
  testID,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.primary, fg: colors.primaryForeground },
    secondary: { bg: colors.secondary, fg: colors.secondaryForeground },
    outline: { bg: colors.card, fg: colors.foreground, border: colors.border },
    ghost: { bg: colors.transparent, fg: colors.primary },
    danger: { bg: colors.destructiveBg, fg: colors.destructiveText },
  };
  const tone = palette[variant];
  const bg = isDisabled ? (variant === 'ghost' ? colors.transparent : colors.disabledBg) : tone.bg;
  const fg = isDisabled ? colors.disabledText : tone.fg;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: HEIGHTS[size],
          backgroundColor: bg,
          borderColor: tone.border ?? colors.transparent,
          borderWidth: tone.border ? StyleSheet.hairlineWidth : 0,
          paddingHorizontal: size === 'sm' ? spacing[3] : spacing[5],
          opacity: pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <View style={styles.content}>
          {Icon && iconPosition === 'left' ? (
            <Icon size={18} color={fg} strokeWidth={2.2} />
          ) : null}
          <AppText
            variant="button"
            color={fg}
            style={{ fontSize: FONT_SIZE[size] }}
            numberOfLines={1}>
            {title}
          </AppText>
          {Icon && iconPosition === 'right' ? (
            <Icon size={18} color={fg} strokeWidth={2.2} />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
  },
});
