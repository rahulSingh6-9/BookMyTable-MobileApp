import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Award,
  CircleCheck,
  Info,
  LogOut,
  Mail,
  Phone,
  ShieldAlert,
  Sparkles,
  UserRound,
} from 'lucide-react-native';
import { getMe } from '@/api/users.api';
import { qk } from '@/api/queryKeys';
import { clearLocalSession } from '@/app/session';
import { radius, spacing, useTheme } from '@/theme';
import { formatIndianNumber } from '@/utils/format';
import { formatIndianPhone } from '@/utils/phone';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { toast } from '@/stores/toastStore';
import { resetToWelcome } from '@/navigation/navigationRef';
import type { RootStackParamList } from '@/navigation/types';
import { Screen } from '@/components/layout/Screen';
import { ScrollScreen } from '@/components/layout/ScrollScreen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Divider } from '@/components/ui/Divider';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';

function formatTier(tier: string): string {
  const cleaned = tier.replace(/[_-]+/g, ' ').trim();
  if (!cleaned) {
    return 'Member';
  }
  return cleaned
    .split(/\s+/)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

function SignedOutProfile() {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const setOrigin = useAuthFlowStore(state => state.setOrigin);

  const openLogin = () => {
    setOrigin('browse');
    navigation.navigate('Login', { origin: 'browse' });
  };
  const openSignup = () => {
    setOrigin('browse');
    navigation.navigate('Signup', { origin: 'browse' });
  };

  return (
    <Screen testID="profile-screen">
      <ScreenHeader title="Profile" large />
      <View style={styles.signedOutBody} testID="profile-signed-out">
        <View style={[styles.signedOutIcon, { backgroundColor: colors.primaryTint }]}>
          <UserRound size={32} color={colors.primary} strokeWidth={1.9} />
        </View>
        <AppText variant="h3" align="center">
          Sign in to see your profile
        </AppText>
        <AppText variant="body" color={colors.mutedForeground} align="center">
          Sign in to see bookings, favourites and your profile — and keep your saved restaurants
          in one place.
        </AppText>
        <View style={styles.signedOutActions}>
          <Button title="Sign in" onPress={openLogin} size="lg" testID="profile-signin" />
          <Button
            title="Create an account"
            onPress={openSignup}
            variant="outline"
            size="lg"
            testID="profile-signup"
          />
        </View>
      </View>
    </Screen>
  );
}

export function ProfileScreen() {
  const { colors } = useTheme();
  const status = useAuthStore(state => state.status);
  const user = useAuthStore(state => state.user);
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const signedIn = status === 'signedIn';

  const profileQuery = useQuery({
    queryKey: qk.me(),
    queryFn: getMe,
    enabled: signedIn,
    staleTime: 60_000,
  });

  if (!signedIn) {
    return <SignedOutProfile />;
  }

  const profile = profileQuery.data;

  const handleLogout = async () => {
    if (loggingOut) {
      return;
    }
    setLoggingOut(true);
    try {
      await clearLocalSession();
      setLogoutVisible(false);
      resetToWelcome();
    } catch {
      toast.error("Couldn't log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const header = <ScreenHeader title="Profile" large />;

  if (profileQuery.isPending && !profile) {
    return (
      <Screen testID="profile-screen">
        {header}
        <View style={styles.loadingBody} testID="profile-loading">
          <Skeleton width="100%" height={164} borderRadius={radius.xl} />
          <Skeleton width="100%" height={148} borderRadius={radius.xl} />
          <Skeleton width="100%" height={96} borderRadius={radius.xl} />
        </View>
      </Screen>
    );
  }

  if (profileQuery.isError && !profile) {
    return (
      <Screen testID="profile-screen">
        {header}
        <View style={styles.errorBody} testID="profile-error">
          <ErrorState
            error={profileQuery.error}
            title="Couldn't load your profile"
            onRetry={() => {
              void profileQuery.refetch();
            }}
          />
        </View>
      </Screen>
    );
  }

  const displayName = profile?.name ?? user?.name ?? 'BookMyTable diner';
  const email = profile?.email ?? user?.email ?? '';
  const avatarUri = profile?.avatar ?? profile?.profile?.avatar ?? user?.avatar ?? null;

  const phoneE164 = profile?.phone?.e164 ?? profile?.phone?.number ?? '';
  const phoneVerified = Boolean(
    profile?.phone?.isVerified ??
      profile?.phoneVerified ??
      profile?.isPhoneVerified ??
      profile?.verification?.phoneVerified,
  );
  const emailVerifiedRaw =
    profile?.emailVerified ?? profile?.isEmailVerified ?? profile?.verification?.emailVerified;
  const loyalty = profile?.loyalty;

  return (
    <Screen testID="profile-screen">
      {header}
      <ScrollScreen edges={[]} padded contentStyle={styles.scrollContent}>
        {/* Identity */}
        <Card elevated padded style={styles.card}>
          <View style={styles.identityRow}>
            <Avatar uri={avatarUri} name={displayName} size={64} />
            <View style={styles.identityText}>
              <AppText variant="h3" numberOfLines={2} testID="profile-name">
                {displayName}
              </AppText>
              <View style={styles.inlineRow}>
                <Mail size={14} color={colors.mutedForeground} strokeWidth={2} />
                <AppText
                  variant="caption"
                  color={colors.mutedForeground}
                  numberOfLines={1}
                  style={styles.flexText}
                  testID="profile-email">
                  {email || 'No email on file'}
                </AppText>
                {emailVerifiedRaw === true ? (
                  <Badge label="Verified" tone="success" />
                ) : null}
              </View>
            </View>
          </View>

          <Divider />

          <View style={styles.contactBlock}>
            <View style={styles.inlineRow}>
              <Phone size={15} color={colors.mutedForeground} strokeWidth={2} />
              <AppText variant="bodyMedium" style={styles.flexText} testID="profile-phone">
                {phoneE164 ? formatIndianPhone(phoneE164) : 'No mobile number on file'}
              </AppText>
              {phoneE164 ? (
                <Badge
                  label={phoneVerified ? 'Verified' : 'Not verified'}
                  tone={phoneVerified ? 'success' : 'warning'}
                />
              ) : null}
            </View>
            {phoneE164 && !phoneVerified ? (
              <View style={[styles.notice, { backgroundColor: colors.warningBg }]}>
                <ShieldAlert size={16} color={colors.warningText} strokeWidth={2.2} />
                <AppText variant="caption" color={colors.warningText} style={styles.flexText}>
                  Your mobile number isn&apos;t verified. SMS verification isn&apos;t available in
                  the app yet.
                </AppText>
              </View>
            ) : null}
          </View>
        </Card>

        {/* Loyalty */}
        {loyalty ? (
          <Card padded style={styles.card} testID="profile-loyalty">
            <View style={styles.loyaltyHeader}>
              <View style={styles.inlineRow}>
                <Award size={19} color={colors.primary} strokeWidth={2.1} />
                <AppText variant="h3">Loyalty</AppText>
              </View>
              <Badge label={formatTier(loyalty.tier)} tone="primary" />
            </View>

            <View style={styles.statsRow}>
              <View style={[styles.stat, { backgroundColor: colors.muted }]}>
                <AppText variant="caption" color={colors.mutedForeground}>
                  Reward points
                </AppText>
                <AppText variant="h3">{formatIndianNumber(loyalty.rewardPoints ?? 0)}</AppText>
              </View>
              <View style={[styles.stat, { backgroundColor: colors.muted }]}>
                <AppText variant="caption" color={colors.mutedForeground}>
                  Total bookings
                </AppText>
                <AppText variant="h3">{formatIndianNumber(loyalty.totalBookings ?? 0)}</AppText>
              </View>
            </View>

            {typeof loyalty.nextTierPoints === 'number' && loyalty.nextTierPoints > 0 ? (
              <View style={styles.inlineRow}>
                <Sparkles size={15} color={colors.mutedForeground} strokeWidth={2} />
                <AppText variant="caption" color={colors.mutedForeground} style={styles.flexText}>
                  {formatIndianNumber(loyalty.nextTierPoints)} points to your next tier
                </AppText>
              </View>
            ) : (
              <View style={styles.inlineRow}>
                <CircleCheck size={15} color={colors.successText} strokeWidth={2.2} />
                <AppText variant="caption" color={colors.mutedForeground} style={styles.flexText}>
                  You&apos;re at the top tier, or no further tier is available.
                </AppText>
              </View>
            )}

            <AppText variant="caption" color={colors.mutedForeground}>
              Loyalty details are shown read-only. Earning and redeeming rewards in the app
              isn&apos;t available yet.
            </AppText>
          </Card>
        ) : null}

        {/* Honest scope note */}
        <View style={[styles.noteCard, { backgroundColor: colors.infoBg }]}>
          <Info size={18} color={colors.infoText} strokeWidth={2.2} />
          <View style={styles.flexText}>
            <AppText variant="bodyMedium" color={colors.infoText}>
              More profile options are on the way
            </AppText>
            <AppText variant="caption" color={colors.infoText}>
              Editing your profile, viewing a favourites list, managing reviews, changing your
              password and redeeming rewards aren&apos;t available in the app yet.
            </AppText>
          </View>
        </View>

        <Button
          title="Log out"
          variant="outline"
          icon={LogOut}
          onPress={() => setLogoutVisible(true)}
          testID="profile-logout"
        />
        <AppText variant="caption" color={colors.mutedForeground} align="center">
          BookMyTable for Android
        </AppText>
      </ScrollScreen>

      <ConfirmDialog
        visible={logoutVisible}
        title="Log out?"
        message="You'll need to sign in again to access your favourites and profile."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        destructive
        loading={loggingOut}
        onConfirm={() => {
          void handleLogout();
        }}
        onCancel={() => {
          if (!loggingOut) {
            setLogoutVisible(false);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flexText: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: spacing[1],
    gap: spacing[4],
  },
  card: {
    gap: spacing[3],
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
  },
  identityText: {
    flex: 1,
    gap: spacing[1] + 2,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  contactBlock: {
    gap: spacing[2],
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    borderRadius: radius.md,
    padding: spacing[3],
  },
  loyaltyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing[3],
  },
  stat: {
    flex: 1,
    borderRadius: radius.md,
    padding: spacing[3],
    gap: 2,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[3],
    borderRadius: radius.lg,
    padding: spacing[4],
  },
  signedOutBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[8],
    paddingBottom: spacing[12],
    gap: spacing[3],
  },
  signedOutIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[2],
  },
  signedOutActions: {
    alignSelf: 'stretch',
    gap: spacing[3],
    marginTop: spacing[3],
  },
  loadingBody: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[1],
    gap: spacing[4],
  },
  errorBody: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[2],
  },
});
