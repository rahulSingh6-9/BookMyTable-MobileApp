import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Badge({ label, tone = 'neutral', style, testID }: BadgeProps) {
  const { colors } = useTheme();
  const palette: Record<BadgeTone, { bg: string; fg: string }> = {
    neutral: { bg: colors.secondary, fg: colors.secondaryForeground },
    primary: { bg: colors.primaryTint, fg: colors.primary },
    success: { bg: colors.successBg, fg: colors.successText },
    warning: { bg: colors.warningBg, fg: colors.warningText },
    danger: { bg: colors.destructiveBg, fg: colors.destructiveText },
    info: { bg: colors.infoBg, fg: colors.infoText },
  };
  const { bg, fg } = palette[tone];
  return (
    <View testID={testID} style={[styles.base, { backgroundColor: bg }, style]}>
      <AppText variant="caption" color={fg} weight="600" style={styles.text} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: 3,
  },
  text: {
    fontSize: 12,
    lineHeight: 16,
  },
});
