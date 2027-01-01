import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WifiOff } from 'lucide-react-native';
import { clearLocalSession } from '@/app/session';
import type { BootstrapIssue } from '@/stores/authStore';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import bookmytableLogo from './assets/bookmytable-logo.jpg';

/** Native aspect ratio of the official BookMyTable logo asset (1090 x 960). */
const LOGO_ASPECT_RATIO = 1090 / 960;
const INTRO_DURATION_MS = 450;
const OUTRO_DURATION_MS = 320;

export interface SplashOverlayProps {
  /** True once the initial session bootstrap has settled. */
  ready: boolean;
  issue: BootstrapIssue;
  retrying: boolean;
  onRetry: () => void;
  /** Called when the outro animation finishes so the overlay can unmount. */
  onFinished: () => void;
}

/**
 * Branded launch screen shown above the app while the cold-start session
 * bootstrap runs. The native launch window uses the same brand red, so the
 * handoff into React Native is seamless; the logo then plays a short
 * scale/fade intro, holds while the app initializes, and fades out to reveal
 * the already-mounted initial screen.
 */
export function SplashOverlay({
  ready,
  issue,
  retrying,
  onRetry,
  onFinished,
}: SplashOverlayProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const intro = useRef(new Animated.Value(0)).current;
  const exit = useRef(new Animated.Value(0)).current;
  const [introDone, setIntroDone] = useState(false);
  const exitStartedRef = useRef(false);
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const animation = Animated.timing(intro, {
      toValue: 1,
      duration: INTRO_DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) {
        setIntroDone(true);
      }
    });
    return () => animation.stop();
  }, [intro]);

  useEffect(() => {
    if (!ready || !introDone || exitStartedRef.current) {
      return;
    }
    exitStartedRef.current = true;
    const animation = Animated.timing(exit, {
      toValue: 1,
      duration: OUTRO_DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start(({ finished }) => {
      if (finished) {
        onFinishedRef.current();
      }
    });
    return () => {
      animation.stop();
      exitStartedRef.current = false;
    };
  }, [ready, introDone, exit]);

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

  const logoWidth = Math.max(
    112,
    Math.min(screenWidth * 0.42, screenHeight * 0.32, 200),
  );
  const logoHeight = logoWidth / LOGO_ASPECT_RATIO;

  const logoScale = Animated.multiply(
    intro.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }),
    exit.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }),
  );
  const overlayOpacity = exit.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  const showIssue = issue === 'network' && !ready;

  return (
    <Animated.View
      testID="brand-splash"
      pointerEvents={ready ? 'none' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        styles.overlay,
        {
          backgroundColor: colors.primary,
          opacity: overlayOpacity,
        },
      ]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + spacing[6],
            paddingBottom: insets.bottom + spacing[6],
          },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never">
        <Animated.View
          style={[
            styles.logoFrame,
            {
              width: logoWidth,
              height: logoHeight,
              borderRadius: Math.round(logoWidth * 0.2),
              opacity: intro,
              transform: [{ scale: logoScale }],
            },
          ]}>
          <Animated.Image
            source={bookmytableLogo}
            resizeMode="contain"
            style={styles.logo}
            accessibilityRole="image"
            accessibilityLabel="BookMyTable logo"
            testID="splash-logo"
          />
        </Animated.View>

        {showIssue ? (
          <View
            testID="bootstrap-issue"
            style={[
              styles.issueCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}>
            <View style={[styles.issueIcon, { backgroundColor: colors.warningBg }]}>
              <WifiOff size={22} color={colors.warningText} strokeWidth={2} />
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
        ) : null}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 100,
    elevation: 24,
  },
  scroll: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[8],
    paddingHorizontal: spacing[5],
  },
  logoFrame: {
    overflow: 'hidden',
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  issueCard: {
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[5],
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  issueIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  issueActions: {
    alignSelf: 'stretch',
    gap: spacing[2],
    marginTop: spacing[1],
  },
});
