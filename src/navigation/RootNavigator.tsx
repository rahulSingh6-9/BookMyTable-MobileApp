import React, { useEffect } from 'react';
import {
  DefaultTheme,
  NavigationContainer,
  type Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { clearLocalSession } from '@/app/session';
import { sessionEvents } from '@/services/http/sessionEvents';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';
import { useTheme } from '@/theme';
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

/**
 * Root of the app: waits for the cold-start session bootstrap, owns the
 * single NavigationContainer, and listens for global session-expiry events
 * (401 from any authenticated endpoint) to tear down and return to Welcome.
 *
 * While the session bootstrap is resolving, the branded SplashOverlay in
 * AppShell covers the app; once the status settles the navigator mounts
 * underneath the overlay's outro so the initial screen is revealed smoothly.
 */
export function RootNavigator() {
  const { colors } = useTheme();
  const status = useAuthStore(state => state.status);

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
    return null;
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
