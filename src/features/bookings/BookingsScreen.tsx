import React from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CalendarDays, Clock, Search, Users } from 'lucide-react-native';
import {
  getMyBookings,
  type BookingRecord,
  type BookingRestaurantRef,
} from '@/api/booking.api';
import { qk } from '@/api/queryKeys';
import { radius, spacing, useTheme } from '@/theme';
import { formatCurrency } from '@/utils/format';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { useRootNavigation } from '@/navigation/helpers';
import type { BookingsStackParamList, RootStackParamList } from '@/navigation/types';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';

function statusTone(status?: string): 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'confirmed':
    case 'completed':
      return 'success';
    case 'payment_pending':
    case 'pending':
      return 'warning';
    case 'cancelled':
    case 'expired':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function BookingsScreen() {
  const { colors } = useTheme();
  const status = useAuthStore(state => state.status);
  const authNavigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const stackNavigation = useNavigation<NativeStackNavigationProp<BookingsStackParamList>>();
  const rootNavigation = useRootNavigation();
  const setOrigin = useAuthFlowStore(state => state.setOrigin);

  const signedIn = status === 'signedIn';

  const bookingsQuery = useQuery({
    queryKey: qk.myBookings(),
    queryFn: getMyBookings,
    enabled: signedIn,
    staleTime: 30_000,
  });

  const openLogin = () => {
    setOrigin('browse');
    authNavigation.navigate('Login', { origin: 'browse' });
  };
  const openSignup = () => {
    setOrigin('browse');
    authNavigation.navigate('Signup', { origin: 'browse' });
  };
  const openExplore = () => {
    rootNavigation.navigate('MainTabs', {
      screen: 'ExploreTab',
      params: { screen: 'Explore' },
    });
  };

  const header = <ScreenHeader title="Bookings" large />;

  if (!signedIn) {
    return (
      <Screen testID="bookings-screen">
        {header}
        <View style={styles.centerBody} testID="bookings-signed-out">
          <View style={[styles.iconWrap, { backgroundColor: colors.primaryTint }]}>
            <CalendarDays size={32} color={colors.primary} strokeWidth={1.9} />
          </View>
          <AppText variant="h3" align="center">
            Sign in to see your bookings
          </AppText>
          <AppText variant="body" color={colors.mutedForeground} align="center">
            Sign in to see bookings, favourites and your profile.
          </AppText>
          <View style={styles.actions}>
            <Button title="Sign in" onPress={openLogin} size="lg" testID="bookings-signin" />
            <Button
              title="Create an account"
              onPress={openSignup}
              variant="outline"
              size="lg"
              testID="bookings-signup"
            />
          </View>
        </View>
      </Screen>
    );
  }

  const bookings = bookingsQuery.data ?? [];

  const renderBooking = ({ item }: { item: BookingRecord }) => {
    const refObj =
      typeof item.restaurantId === 'object' && item.restaurantId
        ? (item.restaurantId as BookingRestaurantRef)
        : null;
    const restaurantName = refObj?.branchName || refObj?.name || 'Restaurant';

    return (
      <Pressable
        onPress={() => stackNavigation.navigate('BookingDetail', { bookingId: item._id })}
        testID={`booking-card-${item._id}`}>
        <Card padded style={styles.card}>
          <View style={styles.rowBetween}>
            <AppText variant="title" numberOfLines={1} style={styles.flex}>
              {restaurantName}
            </AppText>
            <Badge label={item.status.replace(/_/g, ' ')} tone={statusTone(item.status)} />
          </View>
          <View style={styles.metaRow}>
            <CalendarDays size={14} color={colors.mutedForeground} />
            <AppText variant="caption" color={colors.mutedForeground}>
              {item.date}
            </AppText>
            <Clock size={14} color={colors.mutedForeground} />
            <AppText variant="caption" color={colors.mutedForeground}>
              {item.time}
            </AppText>
            <Users size={14} color={colors.mutedForeground} />
            <AppText variant="caption" color={colors.mutedForeground}>
              {item.guests}
            </AppText>
          </View>
          {item.grandTotal != null ? (
            <AppText variant="bodyMedium">{formatCurrency(item.grandTotal)}</AppText>
          ) : null}
        </Card>
      </Pressable>
    );
  };

  return (
    <Screen testID="bookings-screen">
      {header}
      {bookingsQuery.isPending ? (
        <View style={styles.listContent} testID="bookings-loading">
          {[0, 1, 2].map(idx => (
            <Skeleton key={idx} width="100%" height={108} borderRadius={radius.xl} />
          ))}
        </View>
      ) : bookingsQuery.isError ? (
        <View style={styles.listContent} testID="bookings-error">
          <ErrorState
            error={bookingsQuery.error}
            title="Couldn't load your bookings"
            onRetry={() => {
              void bookingsQuery.refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={item => item._id}
          renderItem={renderBooking}
          contentContainerStyle={bookings.length === 0 ? styles.emptyContainer : styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={bookingsQuery.isRefetching}
              onRefresh={() => {
                void bookingsQuery.refetch();
              }}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              icon={Search}
              title="No bookings yet"
              message="Once you reserve a table at a restaurant, your booking details and check-in QR code will appear here."
              actionLabel="Explore restaurants"
              onAction={openExplore}
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centerBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[7],
    paddingBottom: spacing[12],
    gap: spacing[3],
  },
  iconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[2],
  },
  actions: {
    alignSelf: 'stretch',
    gap: spacing[3],
    marginTop: spacing[3],
  },
  listContent: {
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[10],
    gap: spacing[3],
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing[5],
  },
  card: {
    gap: spacing[2],
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
});
