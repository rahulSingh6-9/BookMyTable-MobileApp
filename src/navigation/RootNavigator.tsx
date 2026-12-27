import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  DefaultTheme,
  NavigationContainer,
  type Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { WifiOff } from 'lucide-react-native';
import { APP_CONFIG } from '@/config/appConfig';
import { useSessionBootstrap } from '@/hooks/useSessionBootstrap';
import { clearLocalSession } from '@/app/session';
import { sessionEvents } from '@/services/http/sessionEvents';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { RemoteImage } from '@/components/ui/RemoteImage';
import { WelcomeScreen } from '@/features/auth/screens/WelcomeScreen';
import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { SignupScreen } from '@/features/auth/screens/SignupScreen';
import { ForgotPasswordScreen } from '@/features/auth/screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from '@/features/auth/screens/ResetPasswordScreen';
import { MainTabs } from './MainTabs';
import { linking } from './linking';
import { navigationRef, resetToWelcome } from './navigationRef';
import type { RootStackParamList } from './types';

const RootStack = createNativeStackNavigator<RootStackParamList>();

interface BootstrapSplashProps {
  issue: 'network' | null;
  retrying: boolean;
  onRetry: () => void;
}

function BootstrapSplash({ issue, retrying, onRetry }: BootstrapSplashProps) {
  const { colors } = useTheme();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = useCallback(async () => {
    if (signingOut) {
      return;
    }
    setSigningOut(true);
    try {
      await clearLocalSession();
    } finally {
      setSigningOut(false);
    }
  }, [signingOut]);

  return (
    <View
      testID="bootstrap-splash"
      style={[styles.splash, { backgroundColor: colors.background }]}>
      <View style={[styles.logoWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <RemoteImage
          uri={APP_CONFIG.logoUrl}
          style={styles.logo}
          fallbackIconSize={34}
          accessibilityLabel="BookMyTable logo"
        />
      </View>
      <AppText variant="displayHero" serif>
        {APP_CONFIG.brandName}
      </AppText>
      <AppText variant="overline" color={colors.primary}>
        {APP_CONFIG.tagline}
      </AppText>

      {issue === 'network' ? (
        <View style={styles.issueBlock}>
          <View style={[styles.issueIcon, { backgroundColor: colors.warningBg }]}>
            <WifiOff size={24} color={colors.warningText} strokeWidth={2} />
          </View>
          <AppText variant="h3" align="center">
            We couldn&apos;t finish signing you in
          </AppText>
          <AppText variant="body" color={colors.mutedForeground} align="center">
            BookMyTable couldn&apos;t be reached to confirm your saved session. Check your
            internet connection and try again.
          </AppText>
          <View style={styles.issueActions}>
            <Button
              title="Try again"
              onPress={onRetry}
              loading={retrying}
              disabled={retrying}
              testID="bootstrap-retry"
            />
            <Button
              title="Sign out on this device"
              variant="ghost"
              onPress={() => {
                void handleSignOut();
              }}
              loading={signingOut}
              disabled={signingOut || retrying}
              testID="bootstrap-signout"
            />
          </View>
        </View>
      ) : (
        <View style={styles.loadingBlock}>
          <ActivityIndicator color={colors.primary} />
          <AppText variant="caption" color={colors.mutedForeground}>
            Getting things ready…
          </AppText>
        </View>
      )}
    </View>
  );
}

/**
 * Root of the app: waits for the cold-start session bootstrap, owns the
 * single NavigationContainer, and listens for global session-expiry events
 * (401 from any authenticated endpoint) to tear down and return to Welcome.
 */
export function RootNavigator() {
  const { colors } = useTheme();
  const status = useAuthStore(state => state.status);
  const bootstrapIssue = useAuthStore(state => state.bootstrapIssue);
  const { retry, retrying } = useSessionBootstrap();

  useEffect(() => {
    return sessionEvents.onSessionExpired(() => {
      if (useAuthStore.getState().status !== 'signedIn') {
        return;
      }
      void clearLocalSession().finally(() => {
        toast.info('Your session has expired. Please sign in again.');
        resetToWelcome();
      });
    });
  }, []);

  if (status === 'bootstrapping') {
    return <BootstrapSplash issue={bootstrapIssue} retrying={retrying} onRetry={retry} />;
  }

  const navTheme: Theme = {
    ...DefaultTheme,
    colors: {
      ...DefaultTheme.colors,
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.primary,
    },
  };

  return (
    <NavigationContainer ref={navigationRef} linking={linking} theme={navTheme}>
      <RootStack.Navigator
        initialRouteName={status === 'signedIn' ? 'MainTabs' : 'Welcome'}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}>
        <RootStack.Screen name="Welcome" component={WelcomeScreen} />
        <RootStack.Screen name="Login" component={LoginScreen} />
        <RootStack.Screen name="Signup" component={SignupScreen} />
        <RootStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <RootStack.Screen name="ResetPassword" component={ResetPasswordScreen} />
        <RootStack.Screen
          name="MainTabs"
          component={MainTabs}
          options={{ animation: 'fade' }}
        />
      </RootStack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[7],
    gap: spacing[2],
  },
  logoWrap: {
    width: 84,
    height: 84,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing[3],
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  loadingBlock: {
    marginTop: spacing[8],
    alignItems: 'center',
    gap: spacing[3],
  },
  issueBlock: {
    marginTop: spacing[8],
    alignItems: 'center',
    gap: spacing[3],
  },
  issueIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  issueActions: {
    alignSelf: 'stretch',
    gap: spacing[2],
    marginTop: spacing[2],
  },
});
