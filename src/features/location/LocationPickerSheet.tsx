import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { LocateFixed, MapPin } from 'lucide-react-native';
import { getAreas, getCities } from '@/api/discovery.api';
import { qk } from '@/api/queryKeys';
import { getCurrentPosition, LocationError } from '@/services/location/locationService';
import {
  selectHasLocation,
  selectLocationLabel,
  useLocationStore,
} from '@/stores/locationStore';
import { toast } from '@/stores/toastStore';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { FormErrorBanner } from '@/components/ui/FormErrorBanner';
import { Skeleton } from '@/components/ui/Skeleton';

export interface LocationPickerSheetProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Manual city/area picker plus an optional "use my current location" action.
 * GPS only runs when the user taps the button; manual selection never
 * requires location permission.
 */
export function LocationPickerSheet({ visible, onClose }: LocationPickerSheetProps) {
  const { colors } = useTheme();
  const city = useLocationStore(state => state.city);
  const area = useLocationStore(state => state.area);
  const source = useLocationStore(state => state.source);
  const setManual = useLocationStore(state => state.setManual);
  const setGps = useLocationStore(state => state.setGps);
  const clear = useLocationStore(state => state.clear);
  const hasLocation = useLocationStore(selectHasLocation);
  const currentLabel = useLocationStore(selectLocationLabel);

  const [draftCity, setDraftCity] = useState<string | null>(null);
  const [draftArea, setDraftArea] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setDraftCity(source === 'manual' ? city : null);
      setDraftArea(source === 'manual' ? area : null);
      setGpsError(null);
    }
  }, [visible, city, area, source]);

  const citiesQuery = useQuery({
    queryKey: qk.cities(),
    queryFn: getCities,
    enabled: visible,
    staleTime: 5 * 60_000,
  });

  const areasQuery = useQuery({
    queryKey: qk.areas(draftCity ?? ''),
    queryFn: () => getAreas(draftCity as string),
    enabled: visible && Boolean(draftCity),
    staleTime: 5 * 60_000,
  });

  const handleUseCurrentLocation = async () => {
    if (locating) {
      return;
    }
    setGpsError(null);
    setLocating(true);
    try {
      const coords = await getCurrentPosition();
      setGps(coords);
      toast.success('Showing restaurants near you');
      onClose();
    } catch (error) {
      setGpsError(
        error instanceof LocationError
          ? error.message
          : "We couldn't determine your location right now. Please pick your city manually.",
      );
    } finally {
      setLocating(false);
    }
  };

  const handleApply = () => {
    if (!draftCity) {
      return;
    }
    setManual({ city: draftCity, area: draftArea });
    toast.success(
      draftArea ? `Showing restaurants in ${draftArea}, ${draftCity}` : `Showing restaurants in ${draftCity}`,
    );
    onClose();
  };

  const handleClear = () => {
    clear();
    toast.info('Location cleared. Showing all restaurants.');
    onClose();
  };

  const cities = citiesQuery.data ?? [];
  const areas = areasQuery.data ?? [];

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Choose your location"
      subtitle={`Current selection: ${currentLabel}`}
      scrollable
      snapPoints={['78%', '94%']}
      testID="location-sheet"
      footer={
        <View style={styles.footerRow}>
          {hasLocation ? (
            <Button
              title="Clear"
              variant="ghost"
              onPress={handleClear}
              fullWidth={false}
              testID="location-clear"
            />
          ) : null}
          <Button
            title={draftCity ? 'Apply location' : 'Select a city'}
            onPress={handleApply}
            disabled={!draftCity}
            style={styles.applyButton}
            testID="location-apply"
          />
        </View>
      }>
      <View style={styles.body}>
        <Button
          title={locating ? 'Finding your location…' : 'Use my current location'}
          onPress={() => {
            void handleUseCurrentLocation();
          }}
          variant="outline"
          icon={LocateFixed}
          loading={locating}
          disabled={locating}
          testID="location-use-gps"
        />
        <FormErrorBanner message={gpsError} />
        <AppText variant="caption" color={colors.mutedForeground}>
          We use your location only to sort restaurants by distance. It is not shared with
          restaurants.
        </AppText>

        <View style={[styles.dividerRow]}>
          <View style={[styles.line, { backgroundColor: colors.border }]} />
          <AppText variant="overline" color={colors.mutedForeground}>
            Or pick manually
          </AppText>
          <View style={[styles.line, { backgroundColor: colors.border }]} />
        </View>

        <View style={styles.section}>
          <AppText variant="title">City</AppText>
          {citiesQuery.isPending ? (
            <View style={styles.skeletonWrap}>
              {[96, 120, 88, 132, 104].map((width, index) => (
                <Skeleton key={index} width={width} height={38} borderRadius={radius.full} />
              ))}
            </View>
          ) : citiesQuery.isError ? (
            <View style={styles.inlineError}>
              <AppText variant="caption" color={colors.mutedForeground}>
                We couldn&apos;t load the list of cities.
              </AppText>
              <Button
                title="Try again"
                variant="outline"
                size="sm"
                fullWidth={false}
                onPress={() => {
                  void citiesQuery.refetch();
                }}
              />
            </View>
          ) : cities.length === 0 ? (
            <AppText variant="caption" color={colors.mutedForeground}>
              No cities are listed yet. Pull down on Home to refresh, or use your current location.
            </AppText>
          ) : (
            <View style={styles.chipsWrap}>
              {cities.map(item => (
                <Chip
                  key={item}
                  label={item}
                  selected={draftCity === item}
                  onPress={() => {
                    setDraftCity(item);
                    setDraftArea(null);
                  }}
                  testID={`city-${item}`}
                />
              ))}
            </View>
          )}
        </View>

        {draftCity ? (
          <View style={styles.section}>
            <AppText variant="title">Area in {draftCity}</AppText>
            {areasQuery.isPending ? (
              <View style={styles.skeletonWrap}>
                {[110, 92, 128, 84].map((width, index) => (
                  <Skeleton key={index} width={width} height={38} borderRadius={radius.full} />
                ))}
              </View>
            ) : areasQuery.isError ? (
              <View style={styles.inlineError}>
                <AppText variant="caption" color={colors.mutedForeground}>
                  We couldn&apos;t load areas for {draftCity}. You can still search the whole city.
                </AppText>
                <Button
                  title="Try again"
                  variant="outline"
                  size="sm"
                  fullWidth={false}
                  onPress={() => {
                    void areasQuery.refetch();
                  }}
                />
              </View>
            ) : areas.length === 0 ? (
              <AppText variant="caption" color={colors.mutedForeground}>
                No areas are listed for {draftCity}. Apply to search the whole city.
              </AppText>
            ) : (
              <View style={styles.chipsWrap}>
                <Chip
                  label="All areas"
                  icon={MapPin}
                  selected={draftArea === null}
                  onPress={() => setDraftArea(null)}
                  testID="area-all"
                />
                {areas.map(item => (
                  <Chip
                    key={item}
                    label={item}
                    selected={draftArea === item}
                    onPress={() => setDraftArea(item)}
                    testID={`area-${item}`}
                  />
                ))}
              </View>
            )}
          </View>
        ) : null}
      </View>
    </AppBottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: spacing[5],
    gap: spacing[3],
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginTop: spacing[2],
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  section: {
    gap: spacing[2],
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  skeletonWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  inlineError: {
    gap: spacing[2],
    alignItems: 'flex-start',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  applyButton: {
    flex: 1,
  },
});
