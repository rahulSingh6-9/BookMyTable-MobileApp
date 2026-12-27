import React, { useCallback, useMemo } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CalendarDays, Clock, Info, MapPin, Phone, Users, type LucideIcon } from 'lucide-react-native';
import { getRestaurant } from '@/api/discovery.api';
import { qk } from '@/api/queryKeys';
import { radius, spacing, useTheme } from '@/theme';
import { getWeeklyHours } from '@/utils/hours';
import { buildGoogleMapsUrl } from '@/utils/maps';
import { formatIndianPhone } from '@/utils/phone';
import { toast } from '@/stores/toastStore';
import type { RestaurantStackParamList } from '@/navigation/types';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { getAddressLines, getBookingPolicies } from '../restaurantUtils';

type Props = NativeStackScreenProps<RestaurantStackParamList, 'RestaurantInfo'>;

const POLICY_ICONS: Record<string, LucideIcon> = {
  guests: Users,
  advance: CalendarDays,
  cancellation: Info,
};

export function RestaurantInfoScreen({ navigation, route }: Props) {
  const { slug } = route.params;
  const { colors } = useTheme();

  const detailQuery = useQuery({
    queryKey: qk.restaurant(slug),
    queryFn: () => getRestaurant(slug),
    staleTime: 60_000,
  });
  const detail = detailQuery.data;

  const settings = detail?.settings;
  const openingHours = settings?.openingHours;
  const weeklyHours = useMemo(
    () => (openingHours ? getWeeklyHours(openingHours, new Date()) : []),
    [openingHours],
  );
  const policies = useMemo(() => getBookingPolicies(settings), [settings]);

  const handleOpenMaps = useCallback(async () => {
    if (!detail) {
      return;
    }
    const coords = detail.location?.coordinates;
    const hasCoords = Array.isArray(coords) && coords.length === 2;
    const url = buildGoogleMapsUrl({
      latitude: hasCoords ? coords[1] : null,
      longitude: hasCoords ? coords[0] : null,
      name: detail.name,
      address: getAddressLines(detail).join(', '),
    });
    if (!url) {
      toast.error('No address is available for this restaurant yet.');
      return;
    }
    try {
      await Linking.openURL(url);
    } catch {
      toast.error("Couldn't open Google Maps on this device.");
    }
  }, [detail]);

  const handleCall = useCallback(async () => {
    const phone = detail?.phone?.trim();
    if (!phone) {
      return;
    }
    const dialable = phone.replace(/[^\d+]/g, '');
    try {
      await Linking.openURL(`tel:${dialable}`);
    } catch {
      toast.error("Couldn't open the phone dialer on this device.");
    }
  }, [detail]);

  const header = (
    <ScreenHeader
      title="Info"
      subtitle={detail?.name ?? route.params.name}
      onBack={() => navigation.goBack()}
    />
  );

  if (detailQuery.isPending) {
    return (
      <Screen testID="restaurant-info-screen">
        {header}
        <View style={styles.loadingBody} testID="info-loading">
          <Skeleton width="100%" height={148} borderRadius={radius.lg} />
          <Skeleton width="100%" height={220} borderRadius={radius.lg} />
          <Skeleton width="100%" height={120} borderRadius={radius.lg} />
        </View>
      </Screen>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <Screen testID="restaurant-info-screen">
        {header}
        <View style={styles.stateWrap} testID="info-error">
          <ErrorState
            error={detailQuery.error}
            title="Couldn't load restaurant info"
            onRetry={() => {
              void detailQuery.refetch();
            }}
          />
        </View>
      </Screen>
    );
  }

  const addressLines = getAddressLines(detail);
  const phone = detail.phone?.trim();

  return (
    <Screen testID="restaurant-info-screen">
      {header}
      <ScrollView
        style={styles.flex}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Address & contact */}
        <Card padded style={styles.sectionCard}>
          <AppText variant="h3">Address</AppText>
          {addressLines.length > 0 ? (
            <View style={styles.addressBlock}>
              {addressLines.map((line, index) => (
                <AppText
                  key={`${index}_${line}`}
                  variant={index === 0 ? 'bodyMedium' : 'body'}
                  color={index === 0 ? colors.foreground : colors.mutedForeground}>
                  {line}
                </AppText>
              ))}
            </View>
          ) : (
            <AppText variant="body" color={colors.mutedForeground}>
              No address has been added for this restaurant yet.
            </AppText>
          )}

          {phone ? (
            <View style={styles.phoneRow}>
              <Phone size={16} color={colors.mutedForeground} strokeWidth={2} />
              <AppText variant="bodyMedium">{formatIndianPhone(phone)}</AppText>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            <Button
              title="Open in Google Maps"
              variant="outline"
              icon={MapPin}
              onPress={() => {
                void handleOpenMaps();
              }}
              style={styles.actionButton}
              testID="info-open-maps"
            />
            {phone ? (
              <Button
                title="Call"
                variant="outline"
                icon={Phone}
                onPress={() => {
                  void handleCall();
                }}
                style={styles.actionButton}
                testID="info-call"
              />
            ) : null}
          </View>
        </Card>

        {/* Opening hours */}
        <Card padded style={styles.sectionCard}>
          <View style={styles.cardTitleRow}>
            <Clock size={19} color={colors.primary} strokeWidth={2.2} />
            <AppText variant="h3">Opening hours</AppText>
          </View>
          {weeklyHours.length === 0 ? (
            <AppText variant="body" color={colors.mutedForeground}>
              Opening hours haven&apos;t been listed for this restaurant yet.
            </AppText>
          ) : (
            <>
              <View style={styles.hoursList}>
                {weeklyHours.map(row => (
                  <View
                    key={row.day}
                    style={[
                      styles.hoursRow,
                      row.isToday
                        ? { backgroundColor: colors.primaryTint, borderRadius: radius.sm }
                        : null,
                    ]}>
                    <View style={styles.hoursDay}>
                      <AppText variant="bodyMedium" weight={row.isToday ? '700' : '500'}>
                        {row.dayLabel}
                      </AppText>
                      {row.isToday ? <Badge label="Today" tone="primary" /> : null}
                    </View>
                    <AppText
                      variant="body"
                      color={row.hours === 'Closed' ? colors.destructiveText : colors.mutedForeground}
                      weight={row.isToday ? '600' : '400'}
                      style={styles.hoursValue}>
                      {row.hours}
                    </AppText>
                  </View>
                ))}
              </View>
              <AppText variant="caption" color={colors.mutedForeground}>
                {settings?.timezone
                  ? `Hours follow the restaurant's local time (${settings.timezone}).`
                  : "Hours follow the restaurant's local time."}{' '}
                Public holidays may affect timings.
              </AppText>
            </>
          )}
        </Card>

        {/* Booking policies */}
        <Card padded style={styles.sectionCard}>
          <AppText variant="h3">Booking policies</AppText>
          {policies.length === 0 ? (
            <AppText variant="body" color={colors.mutedForeground}>
              Booking policies haven&apos;t been listed for this restaurant yet.
            </AppText>
          ) : (
            <View style={styles.policyList}>
              {policies.map((policy, index) => {
                const Icon = POLICY_ICONS[policy.key] ?? Info;
                return (
                  <View
                    key={policy.key}
                    style={[
                      styles.policyRow,
                      index > 0
                        ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }
                        : null,
                    ]}>
                    <View style={[styles.policyIcon, { backgroundColor: colors.muted }]}>
                      <Icon size={17} color={colors.mutedForeground} strokeWidth={2} />
                    </View>
                    <View style={styles.flex}>
                      <AppText variant="caption" color={colors.mutedForeground}>
                        {policy.label}
                      </AppText>
                      <AppText variant="bodyMedium">{policy.value}</AppText>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          <View style={[styles.note, { backgroundColor: colors.infoBg }]}>
            <Info size={17} color={colors.infoText} strokeWidth={2.2} />
            <AppText variant="caption" color={colors.infoText} style={styles.flex}>
              Table reservations aren&apos;t available in the app yet. These policies are shown
              for reference and may be confirmed again when booking launches.
            </AppText>
          </View>
        </Card>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void detailQuery.refetch();
          }}
          style={styles.refreshLink}>
          <AppText variant="caption" color={colors.mutedForeground}>
            Information out of date?{' '}
            <AppText variant="caption" color={colors.link} weight="600">
              Refresh
            </AppText>
          </AppText>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[1],
    paddingBottom: spacing[12],
    gap: spacing[4],
  },
  sectionCard: {
    gap: spacing[3],
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  addressBlock: {
    gap: 2,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing[2],
    marginTop: spacing[1],
  },
  actionButton: {
    flex: 1,
  },
  hoursList: {
    gap: 2,
  },
  hoursRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[2],
  },
  hoursDay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    flexShrink: 0,
  },
  hoursValue: {
    flex: 1,
    textAlign: 'right',
  },
  policyList: {
    gap: 0,
  },
  policyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[3],
  },
  policyIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    borderRadius: radius.md,
    padding: spacing[3],
  },
  refreshLink: {
    alignSelf: 'center',
    padding: spacing[2],
  },
  loadingBody: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[1],
    gap: spacing[4],
  },
  stateWrap: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
  },
});
