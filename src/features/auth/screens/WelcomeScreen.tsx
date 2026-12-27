import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Compass, Heart, UtensilsCrossed, type LucideIcon } from 'lucide-react-native';
import { APP_CONFIG } from '@/config/appConfig';
import { layout, radius, spacing, useTheme } from '@/theme';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import type { RootStackParamList } from '@/navigation/types';
import { Screen } from '@/components/layout/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { RemoteImage } from '@/components/ui/RemoteImage';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

const FEATURES: Array<{ icon: LucideIcon; title: string; body: string }> = [
  {
    icon: Compass,
    title: 'Discover restaurants',
    body: 'Search by cuisine, pick a city and area, or explore places near you.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Know before you go',
    body: 'Browse menus, photos, ratings and reviews from real diners.',
  },
  {
    icon: Heart,
    title: 'Save your favourites',
    body: 'Keep a list of places you love and find them again quickly.',
  },
];

export function WelcomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const setOrigin = useAuthFlowStore(state => state.setOrigin);

  const goToLogin = () => {
    setOrigin('welcome');
    navigation.navigate('Login', { origin: 'welcome' });
  };

  const goToSignup = () => {
    setOrigin('welcome');
    navigation.navigate('Signup', { origin: 'welcome' });
  };

  const browseAsGuest = () => {
    setOrigin('welcome');
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'HomeTab', params: { screen: 'Home' } } }],
    });
  };

  return (
    <Screen edges={['top', 'bottom']} testID="welcome-screen">
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <View style={[styles.logoWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <RemoteImage
              uri={APP_CONFIG.logoUrl}
              style={styles.logo}
              fallbackIconSize={34}
              accessibilityLabel="BookMyTable logo"
            />
          </View>
          <AppText variant="overline" color={colors.primary}>
            {APP_CONFIG.tagline}
          </AppText>
          <AppText variant="displayHero" serif accessibilityRole="header">
            {APP_CONFIG.brandName}
          </AppText>
          <AppText variant="body" color={colors.mutedForeground} align="center">
            Find your next favourite restaurant, see what&apos;s cooking and plan your meal with
            confidence.
          </AppText>
        </View>

        <View style={styles.features}>
          {FEATURES.map(feature => (
            <View key={feature.title} style={styles.featureRow}>
              <View style={[styles.featureIcon, { backgroundColor: colors.primaryTint }]}>
                <feature.icon size={20} color={colors.primary} strokeWidth={2} />
              </View>
              <View style={styles.featureText}>
                <AppText variant="bodyMedium">{feature.title}</AppText>
                <AppText variant="caption" color={colors.mutedForeground}>
                  {feature.body}
                </AppText>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Button title="Sign in" onPress={goToLogin} size="lg" testID="welcome-signin" />
          <Button
            title="Create an account"
            onPress={goToSignup}
            variant="outline"
            size="lg"
            testID="welcome-signup"
          />
          <Button
            title="Browse as guest"
            onPress={browseAsGuest}
            variant="ghost"
            testID="welcome-guest"
          />
          <AppText variant="caption" color={colors.mutedForeground} align="center">
            You can browse restaurants without an account. Sign in when you want to save
            favourites.
          </AppText>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding + 4,
    paddingTop: spacing[8],
    paddingBottom: spacing[6],
    justifyContent: 'space-between',
    gap: spacing[6],
  },
  hero: {
    alignItems: 'center',
    gap: spacing[2],
  },
  logoWrap: {
    width: 84,
    height: 84,
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing[4],
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  features: {
    gap: spacing[4],
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  featureIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    gap: 2,
  },
  actions: {
    gap: spacing[3],
  },
});
