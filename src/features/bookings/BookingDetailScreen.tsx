import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import QRCode from 'react-native-qrcode-svg';
import { CalendarDays, Clock, MapPin, Users } from 'lucide-react-native';
import {
  cancelBooking,
  getBookingById,
  getBookingQR,
  type BookingRestaurantRef,
} from '@/api/booking.api';
import { qk } from '@/api/queryKeys';
import { toast } from '@/stores/toastStore';
import type { RestaurantStackParamList } from '@/navigation/types';
import { spacing, useTheme } from '@/theme';
import { formatCurrency } from '@/utils/format';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';

type Props = NativeStackScreenProps<RestaurantStackParamList, 'BookingDetail'>;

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

export function BookingDetailScreen({ navigation, route }: Props) {
  const { bookingId } = route.params;
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const detailQuery = useQuery({
    queryKey: qk.bookingDetail(bookingId),
    queryFn: () => getBookingById(bookingId),
  });

  const booking = detailQuery.data;
  const isConfirmed = booking?.status === 'confirmed';

  const qrQuery = useQuery({
    queryKey: qk.bookingQr(bookingId),
    queryFn: () => getBookingQR(bookingId),
    enabled: Boolean(isConfirmed),
    staleTime: 60_000,
  });

  const handleCancel = async () => {
    setCancelling(true);
    try {
      await cancelBooking(bookingId, 'Cancelled by customer from mobile app');
      setCancelOpen(false);
      toast.success('Booking cancelled.');
      await queryClient.invalidateQueries({ queryKey: qk.bookingDetail(bookingId) });
      await queryClient.invalidateQueries({ queryKey: qk.myBookings() });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not cancel this booking.');
    } finally {
      setCancelling(false);
    }
  };

  if (detailQuery.isPending) {
    return (
      <Screen>
        <ScreenHeader title="Booking details" onBack={() => navigation.goBack()} />
        <View style={styles.content}>
          <Skeleton width="100%" height={180} />
          <Skeleton width="100%" height={120} />
        </View>
      </Screen>
    );
  }

  if (detailQuery.isError || !booking) {
    return (
      <Screen>
        <ScreenHeader title="Booking details" onBack={() => navigation.goBack()} />
        <View style={styles.content}>
          <ErrorState
            error={detailQuery.error}
            title="Couldn't load booking"
            onRetry={() => {
              void detailQuery.refetch();
            }}
          />
        </View>
      </Screen>
    );
  }

  const refObj =
    typeof booking.restaurantId === 'object' && booking.restaurantId
      ? (booking.restaurantId as BookingRestaurantRef)
      : null;
  const restaurantName = refObj?.branchName || refObj?.name || 'Restaurant';
  const address = [refObj?.address?.addressLine1, refObj?.address?.area, refObj?.address?.city]
    .filter(Boolean)
    .join(', ');
  const qrValue =
    (typeof qrQuery.data?.qrToken === 'string' && qrQuery.data.qrToken) ||
    (typeof qrQuery.data?.token === 'string' && qrQuery.data.token) ||
    '';

  const canCancel = booking.status === 'confirmed' || booking.status === 'pending';

  return (
    <Screen testID="booking-detail-screen">
      <ScreenHeader title="Booking details" subtitle={restaurantName} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card padded style={styles.card}>
          <View style={styles.headerRow}>
            <AppText variant="h3" style={styles.flex}>
              {restaurantName}
            </AppText>
            <Badge label={booking.status.replace(/_/g, ' ')} tone={statusTone(booking.status)} />
          </View>
          {address ? (
            <View style={styles.infoRow}>
              <MapPin size={15} color={colors.mutedForeground} />
              <AppText variant="caption" color={colors.mutedForeground} style={styles.flex}>
                {address}
              </AppText>
            </View>
          ) : null}
          <View style={styles.infoRow}>
            <CalendarDays size={15} color={colors.mutedForeground} />
            <AppText variant="bodyMedium">{booking.date}</AppText>
          </View>
          <View style={styles.infoRow}>
            <Clock size={15} color={colors.mutedForeground} />
            <AppText variant="bodyMedium">{booking.time}</AppText>
          </View>
          <View style={styles.infoRow}>
            <Users size={15} color={colors.mutedForeground} />
            <AppText variant="bodyMedium">
              {booking.guests} {booking.guests === 1 ? 'guest' : 'guests'}
            </AppText>
          </View>
        </Card>

        {isConfirmed && qrValue ? (
          <Card padded style={styles.qrCard}>
            <AppText variant="title">Check-in QR code</AppText>
            <View style={styles.qrWrap}>
              <QRCode value={qrValue} size={180} />
            </View>
            <AppText variant="caption" color={colors.mutedForeground} align="center">
              Show this QR code to the host when you arrive.
            </AppText>
          </Card>
        ) : null}

        <Card padded style={styles.card}>
          <AppText variant="title">Payment summary</AppText>
          <View style={styles.summaryLine}>
            <AppText variant="body" color={colors.mutedForeground}>
              Status
            </AppText>
            <AppText variant="bodyMedium">{booking.paymentStatus || 'pending'}</AppText>
          </View>
          <View style={styles.summaryLine}>
            <AppText variant="body" color={colors.mutedForeground}>
              Total paid
            </AppText>
            <AppText variant="title">{formatCurrency(booking.grandTotal ?? 0)}</AppText>
          </View>
        </Card>

        {canCancel ? (
          <Button
            title="Cancel booking"
            variant="outline"
            onPress={() => setCancelOpen(true)}
            testID="booking-cancel"
          />
        ) : null}
      </ScrollView>

      <ConfirmDialog
        visible={cancelOpen}
        title="Cancel this booking?"
        message="Cancellation is subject to the restaurant's policy."
        confirmLabel="Yes, cancel"
        cancelLabel="Keep booking"
        destructive
        loading={cancelling}
        onConfirm={() => {
          void handleCancel();
        }}
        onCancel={() => {
          if (!cancelling) {
            setCancelOpen(false);
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: spacing[4],
    paddingBottom: spacing[10],
    gap: spacing[4],
  },
  card: {
    gap: spacing[2],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  qrCard: {
    alignItems: 'center',
    gap: spacing[3],
  },
  qrWrap: {
    padding: spacing[4],
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
