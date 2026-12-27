import React, { useEffect } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { ToastHost } from '@/components/ui/ToastHost';
import { FavoritesSync } from '@/features/favorites/FavoritesSync';
import { AppUpdateHost } from '@/features/appUpdate/AppUpdateHost';
import { useAppStateRefresh } from '@/hooks/useSessionBootstrap';
import { useSocketConnection } from '@/hooks/useSocketConnection';
import { RootNavigator } from '@/navigation/RootNavigator';
import { useLocationStore } from '@/stores/locationStore';
import { useTheme } from '@/theme';

/**
 * Everything that lives inside the providers: syncs sockets, profile refresh
 * and persisted location with the app lifecycle, and mounts the offline
 * banner above a nested safe-area provider so screens' top insets account for
 * the banner's height while it is visible.
 */
export function AppShell() {
  const { colors } = useTheme();

  useSocketConnection();
  useAppStateRefresh();

  useEffect(() => {
    void useLocationStore.getState().hydrate();
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="dark-content" />
      <OfflineBanner />
      <View style={styles.content}>
        <SafeAreaProvider>
          <RootNavigator />
          <FavoritesSync />
          <AppUpdateHost />
          <ToastHost />
        </SafeAreaProvider>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
});
