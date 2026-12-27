import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CircleCheck, CircleAlert, Info } from 'lucide-react-native';
import { radius, shadows, spacing, useTheme } from '@/theme';
import { useToastStore, type ToastItem, type ToastType } from '@/stores/toastStore';
import { AppText } from './AppText';

const ICONS = {
  success: CircleCheck,
  error: CircleAlert,
  info: Info,
} as const;

function ToastBanner({ toast }: { toast: ToastItem }) {
  const { colors } = useTheme();
  const dismiss = useToastStore(state => state.dismiss);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: 1,
      duration: 180,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(progress, {
        toValue: 0,
        duration: 160,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          dismiss(toast.id);
        }
      });
    }, toast.durationMs);

    return () => clearTimeout(timer);
  }, [progress, dismiss, toast.id, toast.durationMs]);

  const tones: Record<ToastType, string> = {
    success: colors.accent,
    error: '#fca5a5',
    info: '#93c5fd',
  };
  const Icon = ICONS[toast.type];

  return (
    <Animated.View
      style={[
        styles.toast,
        shadows.elevated,
        {
          backgroundColor: colors.foreground,
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }),
            },
          ],
        },
      ]}>
      <Icon size={20} color={tones[toast.type]} strokeWidth={2.2} />
      <AppText variant="label" color={colors.background} style={styles.message} numberOfLines={3}>
        {toast.message}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss notification"
        onPress={() => dismiss(toast.id)}
        hitSlop={10}>
        <AppText variant="label" color={colors.mutedForeground}>
          Dismiss
        </AppText>
      </Pressable>
    </Animated.View>
  );
}

/** Renders transient success / error / info toasts above the navigator. */
export function ToastHost() {
  const toasts = useToastStore(state => state.toasts);
  const insets = useSafeAreaInsets();

  if (!toasts.length) {
    return null;
  }

  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + spacing[2] }]}>
      {toasts.map(toast => (
        <ToastBanner key={toast.id} toast={toast} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: spacing[4],
    right: spacing[4],
    gap: spacing[2],
    zIndex: 1000,
    elevation: 1000,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
  },
  message: {
    flex: 1,
  },
});
