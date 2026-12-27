import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { TriangleAlert, WifiOff, type LucideIcon } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { isApiError } from '@/services/http/ApiError';
import { GENERIC_ERROR_MESSAGE, getErrorMessage } from '@/utils/errors';
import { AppText } from './AppText';
import { Button } from './Button';

export interface ErrorStateProps {
  error?: unknown;
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  /** Optional testID for the retry button. */
  retryTestID?: string;
  /** Compact inline variant (inside cards / sheets). */
  compact?: boolean;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}

/** Friendly error panel with a retry action. Understands ApiError messages. */
export function ErrorState({
  error,
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  retryTestID,
  compact = false,
  icon,
  style,
}: ErrorStateProps) {
  const { colors } = useTheme();
  const isNetwork = isApiError(error) && error.status === 0;
  const resolvedMessage =
    message ?? (error !== undefined ? getErrorMessage(error, GENERIC_ERROR_MESSAGE) : GENERIC_ERROR_MESSAGE);
  const Icon: LucideIcon = icon ?? (isNetwork ? WifiOff : TriangleAlert);

  return (
    <View
      style={[
        styles.base,
        compact ? styles.compact : styles.regular,
        { backgroundColor: compact ? colors.background : colors.card, borderColor: colors.border },
        style,
      ]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.warningBg }]}>
        <Icon size={compact ? 22 : 28} color={colors.warningText} strokeWidth={2} />
      </View>
      <AppText variant={compact ? 'title' : 'h3'} align="center">
        {title}
      </AppText>
      <AppText variant="body" color={colors.mutedForeground} align="center">
        {resolvedMessage}
      </AppText>
      {onRetry ? (
        <Button
          title={retryLabel}
          onPress={onRetry}
          testID={retryTestID}
          variant="outline"
          size="sm"
          fullWidth={false}
          style={styles.retry}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    gap: spacing[2],
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  regular: {
    padding: spacing[6],
  },
  compact: {
    padding: spacing[4],
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[1],
  },
  retry: {
    marginTop: spacing[2],
  },
});
