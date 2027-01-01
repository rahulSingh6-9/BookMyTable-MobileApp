import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { ToastHost } from '@/components/ui/ToastHost';
import { FavoritesSync } from '@/features/favorites/FavoritesSync';
import { AppUpdateHost } from '@/features/appUpdate/AppUpdateHost';
import { SplashOverlay } from '@/features/splash/SplashOverlay';
import { useAppStateRefresh, useSessionBootstrap } from '@/hooks/useSessionBootstrap';
import { useSocketConnection } from '@/hooks/useSocketConnection';
import { RootNavigator } from '@/navigation/RootNavigator';
import { useAuthStore } from '@/stores/authStore';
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
  const status = useAuthStore(state => state.status);
  const bootstrapIssue = useAuthStore(state => state.bootstrapIssue);
  const { retry, retrying } = useSessionBootstrap();
  const [showSplash, setShowSplash] = useState(true);
  const splashReady = status !== 'bootstrapping';

  useSocketConnection();
  useAppStateRefresh();

  useEffect(() => {
    void useLocationStore.getState().hydrate();
  }, []);

  const handleSplashFinished = useCallback(() => {
    setShowSplash(false);
  }, []);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={showSplash ? 'light-content' : 'dark-content'} />
      <OfflineBanner />
      <View style={styles.content}>
        <SafeAreaProvider>
          <RootNavigator />
          <FavoritesSync />
          <AppUpdateHost />
          <ToastHost />
        </SafeAreaProvider>
      </View>
      {showSplash ? (
        <SplashOverlay
          ready={splashReady}
          issue={bootstrapIssue}
          retrying={retrying}
          onRetry={retry}
          onFinished={handleSplashFinished}
        />
      ) : null}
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
