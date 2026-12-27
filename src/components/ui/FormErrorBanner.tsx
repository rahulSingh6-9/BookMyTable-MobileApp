import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { CircleAlert } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';

export interface FormErrorBannerProps {
  message?: string | null;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Inline error banner for form-level (non-field) failures. */
export function FormErrorBanner({ message, style, testID }: FormErrorBannerProps) {
  const { colors } = useTheme();
  if (!message) {
    return null;
  }
  return (
    <View
      testID={testID ?? 'form-error-banner'}
      accessibilityRole="alert"
      style={[styles.base, { backgroundColor: colors.destructiveBg }, style]}>
      <CircleAlert size={18} color={colors.destructiveText} strokeWidth={2.2} />
      <AppText variant="caption" color={colors.destructiveText} style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    borderRadius: radius.md,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
  },
  text: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});
