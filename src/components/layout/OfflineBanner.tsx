import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff } from 'lucide-react-native';
import { spacing, useTheme } from '@/theme';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { AppText } from '@/components/ui/AppText';

/**
 * Connectivity banner rendered above the navigator (outside its safe-area
 * provider, so screens' top insets automatically account for it).
 */
export function OfflineBanner() {
  const { isOffline } = useNetworkStatus();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  if (!isOffline) {
    return null;
  }

  return (
    <View
      accessibilityRole="alert"
      testID="offline-banner"
      style={[
        styles.container,
        { backgroundColor: colors.foreground, paddingTop: insets.top + spacing[2] },
      ]}>
      <WifiOff size={15} color={colors.background} strokeWidth={2.2} />
      <AppText variant="caption" color={colors.background} weight="600">
        You&apos;re offline. Check your connection — some content may be unavailable.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[2],
  },
});
