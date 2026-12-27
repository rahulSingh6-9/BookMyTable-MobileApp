import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CalendarDays, Clock, Minus, Plus, ShieldCheck, Users } from 'lucide-react-native';
import {
  getAvailability,
  initiateBookingHold,
  releaseBookingHold,
  verifyBookingPayment,
  type AvailabilityTable,
  type InitiateHoldResult,
} from '@/api/booking.api';
import { qk } from '@/api/queryKeys';
import { getMe } from '@/api/users.api';
import { sendPhoneOtp, verifyPhoneOtp } from '@/api/verification.api';
import { isApiError } from '@/services/http/ApiError';
import { openRazorpayCheckout } from '@/services/payments/razorpay';
import {
  joinRestaurantRoom,
  leaveRestaurantRoom,
  onSocketEvent,
} from '@/services/socket/socketClient';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { toast } from '@/stores/toastStore';
import { useRootNavigation } from '@/navigation/helpers';
import type { RestaurantStackParamList } from '@/navigation/types';
import { radius, spacing, useTheme } from '@/theme';
import { formatCurrency } from '@/utils/format';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ErrorState } from '@/components/ui/ErrorState';
import { FormErrorBanner } from '@/components/ui/FormErrorBanner';
import { TextField } from '@/components/ui/TextField';

type Props = NativeStackScreenProps<RestaurantStackParamList, 'BookTable'>;

function buildUpcomingDates(days = 7): Array<{ iso: string; day: string; dateNum: string }> {
  const result: Array<{ iso: string; day: string; dateNum: string }> = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const today = new Date();
  for (let i = 0; i < days; i += 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    result.push({
      iso: `${yyyy}-${mm}-${dd}`,
      day: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : dayNames[d.getDay()] ?? '',
      dateNum: `${d.getDate()} ${monthNames[d.getMonth()] ?? ''}`,
    });
  }
  return result;
}

function formatCountdown(msLeft: number): string {
  const totalSec = Math.max(0, Math.floor(msLeft / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function BookTableScreen({ navigation, route }: Props) {
  const { slug, branchId, name } = route.params;
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const rootNavigation = useRootNavigation();
  const authStatus = useAuthStore(state => state.status);
  const user = useAuthStore(state => state.user);
  const setOrigin = useAuthFlowStore(state => state.setOrigin);

  const dates = useMemo(() => buildUpcomingDates(7), []);
  const [selectedDate, setSelectedDate] = useState(dates[0]?.iso ?? '');
  const [guests, setGuests] = useState(2);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [specialRequests, setSpecialRequests] = useState('');

  const [hold, setHold] = useState<InitiateHoldResult | null>(null);
  const [holdRemainingMs, setHoldRemainingMs] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Phone verification inline flow
  const [showPhoneVerify, setShowPhoneVerify] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);

  const signedIn = authStatus === 'signedIn';

  const profileQuery = useQuery({
    queryKey: qk.me(),
    queryFn: getMe,
    enabled: signedIn,
    staleTime: 30_000,
  });

  const profile = profileQuery.data;
  const phoneE164 = profile?.phone?.e164 ?? profile?.phone?.number ?? '';
  const isPhoneVerified = Boolean(
    profile?.isPhoneVerified ??
      profile?.phone?.isVerified ??
      profile?.phoneVerified ??
      profile?.verification?.phoneVerified,
  );

  const availabilityQuery = useQuery({
    queryKey: qk.availability(slug, selectedDate, guests),
    queryFn: () => getAvailability({ branchSlug: slug, date: selectedDate, guests }),
    enabled: Boolean(slug && selectedDate && guests > 0),
    staleTime: 15_000,
  });

  // Subscribe to live table availability invalidations while on screen.
  useEffect(() => {
    const roomKey = branchId || slug;
    if (!roomKey) {
      return;
    }
    joinRestaurantRoom(roomKey);
    const unsub = onSocketEvent('table:availability_changed', () => {
      void queryClient.invalidateQueries({ queryKey: qk.availability(slug, selectedDate, guests) });
    });
    return () => {
      unsub();
      leaveRestaurantRoom(roomKey);
    };
  }, [branchId, slug, selectedDate, guests, queryClient]);

  // Countdown timer for active hold
  useEffect(() => {
    if (!hold?.holdExpiresAt) {
      setHoldRemainingMs(0);
      return;
    }
    const target = new Date(hold.holdExpiresAt).getTime();
    const tick = () => {
      const left = Math.max(0, target - Date.now());
      setHoldRemainingMs(left);
      if (left === 0) {
        setHold(null);
        setFormError('Your table hold has expired. Please select a slot again.');
        void availabilityQuery.refetch();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [hold, availabilityQuery]);

  const slots = availabilityQuery.data?.slots ?? [];
  const allTables = useMemo(
    () => availabilityQuery.data?.tables ?? [],
    [availabilityQuery.data?.tables],
  );

  const tablesForSlot = useMemo(() => {
    if (!selectedSlot) {
      return [];
    }
    return allTables.filter(table => table.availableSlots.includes(selectedSlot));
  }, [allTables, selectedSlot]);

  const selectedTables = useMemo(
    () => tablesForSlot.filter(table => selectedTableIds.includes(table.id)),
    [tablesForSlot, selectedTableIds],
  );

  const selectedCapacity = selectedTables.reduce((sum, t) => sum + (t.capacity || 0), 0);
  const estimatedTableTotal = selectedTables.reduce((sum, t) => sum + (t.price || 0), 0);
  const estimatedTax = Math.round(estimatedTableTotal * 0.05 * 100) / 100;
  const estimatedGrandTotal = Math.round((estimatedTableTotal + estimatedTax) * 100) / 100;

  const toggleTable = useCallback((table: AvailabilityTable) => {
    setFormError(null);
    setSelectedTableIds(prev =>
      prev.includes(table.id) ? prev.filter(id => id !== table.id) : [...prev, table.id],
    );
  }, []);

  const handleSendOtp = async () => {
    if (!phoneE164) {
      setOtpError('No phone number is saved on your account.');
      return;
    }
    setOtpError(null);
    setOtpBusy(true);
    try {
      await sendPhoneOtp(phoneE164, 'phone_verification');
      setOtpSent(true);
      toast.success('Verification code sent to your phone.');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    const clean = otpInput.trim();
    if (clean.length !== 6) {
      setOtpError('Please enter the 6-digit OTP.');
      return;
    }
    setOtpError(null);
    setOtpBusy(true);
    try {
      await verifyPhoneOtp(phoneE164, clean, 'phone_verification');
      await queryClient.invalidateQueries({ queryKey: qk.me() });
      setShowPhoneVerify(false);
      setOtpInput('');
      setOtpSent(false);
      toast.success('Phone number verified!');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Invalid or expired OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const releaseHoldSafely = async (bookingId: string) => {
    try {
      await releaseBookingHold(bookingId);
    } catch {
      // Backend TTL/expiration also clears stale holds.
    }
    setHold(null);
    void availabilityQuery.refetch();
  };

  const handleProceedToPay = async () => {
    setFormError(null);
    if (!signedIn) {
      setOrigin('browse');
      rootNavigation.navigate('Login', { origin: 'browse' });
      return;
    }
    if (!isPhoneVerified) {
      setShowPhoneVerify(true);
      setFormError('Please verify your phone number before reserving a table.');
      return;
    }
    if (!selectedSlot || selectedTables.length === 0) {
      setFormError('Please select a time slot and at least one table.');
      return;
    }
    if (selectedCapacity < guests) {
      setFormError(`Selected tables seat ${selectedCapacity}. Choose tables for at least ${guests} guests.`);
      return;
    }

    setSubmitting(true);
    let activeHold: InitiateHoldResult | null = null;
    try {
      activeHold = await initiateBookingHold({
        restaurantId: branchId || slug,
        tables: selectedTables.map(t => ({
          tableId: t.id,
          tableName: t.name,
          tableType: t.type,
        })),
        date: selectedDate,
        slot: selectedSlot,
        guests,
        specialRequests: specialRequests.trim() || undefined,
        paymentMethod: 'razorpay',
      });
      setHold(activeHold);

      const paymentResult = await openRazorpayCheckout({
        key: activeHold.keyId,
        order_id: activeHold.orderId,
        amount: activeHold.amount,
        currency: activeHold.currency || 'INR',
        name: name || 'BookMyTable',
        description: `Table booking for ${guests} on ${selectedDate} at ${selectedSlot}`,
        prefill: {
          name: profile?.name ?? user?.name,
          email: profile?.email ?? user?.email,
          contact: phoneE164 || undefined,
        },
        theme: { color: colors.primary },
      });

      // Authoritative server-side signature verification
      const verified = await verifyBookingPayment({
        bookingId: activeHold.bookingId,
        razorpay_order_id: paymentResult.razorpay_order_id,
        razorpay_payment_id: paymentResult.razorpay_payment_id,
        razorpay_signature: paymentResult.razorpay_signature,
      });

      setHold(null);
      await queryClient.invalidateQueries({ queryKey: qk.myBookings() });
      toast.success('Booking confirmed!');
      navigation.replace('BookingDetail', { bookingId: verified.bookingId });
    } catch (err) {
      if (isApiError(err) && err.code === 'PHONE_VERIFICATION_REQUIRED') {
        setShowPhoneVerify(true);
        setFormError(err.message);
        return;
      }
      if (activeHold) {
        await releaseHoldSafely(activeHold.bookingId);
        const msg =
          err instanceof Error
            ? err.message
            : 'Payment was cancelled or failed. The table hold has been released.';
        setFormError(msg);
        Alert.alert('Payment not completed', 'Your table hold has been released so you can try again.');
      } else {
        setFormError(err instanceof Error ? err.message : 'Could not hold the selected table.');
        void availabilityQuery.refetch();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen testID="book-table-screen">
      <ScreenHeader title="Book a table" subtitle={name} onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {/* Hold countdown banner if active */}
        {hold && holdRemainingMs > 0 ? (
          <View style={[styles.holdBanner, { backgroundColor: colors.warningBg }]}>
            <Clock size={16} color={colors.warningText} strokeWidth={2.2} />
            <AppText variant="caption" color={colors.warningText} style={styles.flex}>
              Table held for {formatCountdown(holdRemainingMs)} · Total {formatCurrency(hold.amountDisplay)}
            </AppText>
          </View>
        ) : null}

        {/* Phone verification gate */}
        {signedIn && !isPhoneVerified && (showPhoneVerify || !profileQuery.isPending) ? (
          <Card padded style={styles.sectionCard} testID="phone-verify-card">
            <View style={styles.row}>
              <ShieldCheck size={18} color={colors.warningText} strokeWidth={2.2} />
              <AppText variant="title" style={styles.flex}>
                Verify your phone to book
              </AppText>
            </View>
            <AppText variant="caption" color={colors.mutedForeground}>
              {phoneE164
                ? `The backend requires a verified phone number (${phoneE164}) before creating a reservation.`
                : 'Add and verify a phone number in your account before booking.'}
            </AppText>
            {otpSent ? (
              <TextField
                label="6-digit OTP"
                value={otpInput}
                onChangeText={setOtpInput}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="123456"
              />
            ) : null}
            <FormErrorBanner message={otpError} />
            {phoneE164 ? (
              otpSent ? (
                <View style={styles.row}>
                  <Button
                    title="Verify code"
                    onPress={() => {
                      void handleVerifyOtp();
                    }}
                    loading={otpBusy}
                    disabled={otpBusy}
                    style={styles.flex}
                  />
                  <Button
                    title="Resend"
                    variant="outline"
                    fullWidth={false}
                    onPress={() => {
                      void handleSendOtp();
                    }}
                    disabled={otpBusy}
                  />
                </View>
              ) : (
                <Button
                  title="Send OTP"
                  variant="outline"
                  onPress={() => {
                    void handleSendOtp();
                  }}
                  loading={otpBusy}
                  disabled={otpBusy}
                />
              )
            ) : null}
          </Card>
        ) : null}

        {/* Date */}
        <View style={styles.section}>
          <View style={styles.row}>
            <CalendarDays size={16} color={colors.primary} strokeWidth={2.2} />
            <AppText variant="title">Date</AppText>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateRow}>
            {dates.map(item => (
              <Pressable
                key={item.iso}
                onPress={() => {
                  setSelectedDate(item.iso);
                  setSelectedSlot(null);
                  setSelectedTableIds([]);
                }}
                style={[
                  styles.datePill,
                  {
                    backgroundColor: selectedDate === item.iso ? colors.primary : colors.card,
                    borderColor: selectedDate === item.iso ? colors.primary : colors.border,
                  },
                ]}>
                <AppText
                  variant="caption"
                  weight="600"
                  color={selectedDate === item.iso ? colors.primaryForeground : colors.mutedForeground}>
                  {item.day}
                </AppText>
                <AppText
                  variant="label"
                  weight="700"
                  color={selectedDate === item.iso ? colors.primaryForeground : colors.foreground}>
                  {item.dateNum}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Guests */}
        <Card padded style={styles.guestCard}>
          <View style={styles.row}>
            <Users size={18} color={colors.primary} strokeWidth={2.2} />
            <AppText variant="title" style={styles.flex}>
              Guests
            </AppText>
            <View style={styles.counter}>
              <Pressable
                onPress={() => {
                  setGuests(g => Math.max(1, g - 1));
                  setSelectedSlot(null);
                  setSelectedTableIds([]);
                }}
                style={[styles.counterBtn, { borderColor: colors.border }]}>
                <Minus size={16} color={colors.foreground} />
              </Pressable>
              <AppText variant="h3" style={styles.counterVal}>
                {guests}
              </AppText>
              <Pressable
                onPress={() => {
                  setGuests(g => Math.min(20, g + 1));
                  setSelectedSlot(null);
                  setSelectedTableIds([]);
                }}
                style={[styles.counterBtn, { borderColor: colors.border }]}>
                <Plus size={16} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
        </Card>

        {/* Time Slots */}
        <View style={styles.section}>
          <View style={styles.row}>
            <Clock size={16} color={colors.primary} strokeWidth={2.2} />
            <AppText variant="title">Available time slots</AppText>
          </View>
          {availabilityQuery.isPending ? (
            <ActivityIndicator color={colors.primary} />
          ) : availabilityQuery.isError ? (
            <ErrorState
              error={availabilityQuery.error}
              title="Couldn't load availability"
              onRetry={() => {
                void availabilityQuery.refetch();
              }}
            />
          ) : slots.length === 0 ? (
            <Card padded>
              <AppText variant="body" color={colors.mutedForeground}>
                No time slots are available for {guests} {guests === 1 ? 'guest' : 'guests'} on{' '}
                {selectedDate}. Try another date or party size.
              </AppText>
            </Card>
          ) : (
            <View style={styles.chipsWrap}>
              {slots.map(slot => (
                <Chip
                  key={slot}
                  label={slot}
                  selected={selectedSlot === slot}
                  onPress={() => {
                    setSelectedSlot(slot);
                    setSelectedTableIds([]);
                  }}
                />
              ))}
            </View>
          )}
        </View>

        {/* Tables */}
        {selectedSlot ? (
          <View style={styles.section}>
            <AppText variant="title">Select table(s)</AppText>
            {tablesForSlot.length === 0 ? (
              <AppText variant="caption" color={colors.mutedForeground}>
                No tables remain for {selectedSlot}.
              </AppText>
            ) : (
              tablesForSlot.map(table => {
                const selected = selectedTableIds.includes(table.id);
                return (
                  <Pressable
                    key={table.id}
                    onPress={() => toggleTable(table)}
                    style={[
                      styles.tableRow,
                      {
                        backgroundColor: selected ? colors.primaryTint : colors.card,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}>
                    <View style={styles.flex}>
                      <AppText variant="bodyMedium">{table.name}</AppText>
                      <AppText variant="caption" color={colors.mutedForeground}>
                        Seats {table.capacity} · {table.floorLabel || 'Main Floor'} ·{' '}
                        {table.sectionLabel || 'General'}
                      </AppText>
                    </View>
                    <Badge
                      label={table.price > 0 ? formatCurrency(table.price) : 'Free'}
                      tone={selected ? 'primary' : 'neutral'}
                    />
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}

        {/* Special Requests */}
        <TextField
          label="Special requests (optional)"
          value={specialRequests}
          onChangeText={setSpecialRequests}
          placeholder="Window seat, birthday celebration, dietary notes…"
          multiline
        />

        {/* Summary */}
        {selectedTables.length > 0 ? (
          <Card padded style={styles.sectionCard}>
            <View style={styles.summaryLine}>
              <AppText variant="body" color={colors.mutedForeground}>
                Tables ({selectedTables.map(t => t.name).join(', ')})
              </AppText>
              <AppText variant="bodyMedium">{formatCurrency(estimatedTableTotal)}</AppText>
            </View>
            <View style={styles.summaryLine}>
              <AppText variant="body" color={colors.mutedForeground}>
                GST (5%)
              </AppText>
              <AppText variant="bodyMedium">{formatCurrency(estimatedTax)}</AppText>
            </View>
            <View style={styles.summaryLine}>
              <AppText variant="title">Estimated total</AppText>
              <AppText variant="title">{formatCurrency(estimatedGrandTotal)}</AppText>
            </View>
            <AppText variant="caption" color={colors.mutedForeground}>
              Final payable amount is calculated authoritatively by the server when your 10-minute
              hold is created.
            </AppText>
          </Card>
        ) : null}

        <FormErrorBanner message={formError} />

        <Button
          title={
            !signedIn
              ? 'Sign in to book'
              : submitting
                ? 'Preparing checkout…'
                : 'Hold table & pay'
          }
          size="lg"
          loading={submitting}
          disabled={submitting || (signedIn && (!selectedSlot || selectedTables.length === 0))}
          onPress={() => {
            void handleProceedToPay();
          }}
          testID="book-submit"
        />
      </ScrollView>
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  holdBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    borderRadius: radius.md,
    padding: spacing[3],
  },
  section: {
    gap: spacing[2],
  },
  sectionCard: {
    gap: spacing[2],
  },
  dateRow: {
    gap: spacing[2],
  },
  datePill: {
    minWidth: 72,
    paddingVertical: spacing[2] + 2,
    paddingHorizontal: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    gap: 2,
  },
  guestCard: {
    paddingVertical: spacing[3],
  },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  counterBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterVal: {
    minWidth: 24,
    textAlign: 'center',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
