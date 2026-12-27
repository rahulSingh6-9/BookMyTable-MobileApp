import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  History,
  LocateFixed,
  MapPin,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import {
  getNearbyRestaurants,
  searchRestaurants,
  type NearbyRestaurantsParams,
  type SearchRestaurantsParams,
} from '@/api/discovery.api';
import { qk } from '@/api/queryKeys';
import type { DiscoveryRestaurant, NearbyRestaurant } from '@/api/types';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  getCurrentPosition,
  LocationError,
  openAppSettings,
  openLocationSettings,
} from '@/services/location/locationService';
import { clearRecentSearches, loadRecentSearches, saveRecentSearch } from '@/services/storage/storage';
import { selectLocationLabel, useLocationStore } from '@/stores/locationStore';
import { layout, radius, spacing, useTheme } from '@/theme';
import { pluralize } from '@/utils/format';
import type { ExploreMode, ExploreStackParamList } from '@/navigation/types';
import { Screen } from '@/components/layout/Screen';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { RestaurantCard } from '@/components/restaurant/RestaurantCard';
import { LocationPickerSheet } from '@/features/location/LocationPickerSheet';
import { useToggleFavorite } from '@/features/favorites/useToggleFavorite';
import {
  countActiveFilters,
  DEFAULT_FILTERS,
  FilterSheet,
  RADIUS_OPTIONS,
  type FilterDraft,
} from './FilterSheet';

type Props = NativeStackScreenProps<ExploreStackParamList, 'Explore'>;
type ExploreRestaurant = DiscoveryRestaurant | NearbyRestaurant;

const PAGE_SIZE = 20;

export function ExploreScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const initialCuisine = route.params?.initialCuisine ?? null;
  const initialQuery = route.params?.initialQuery ?? '';
  const initialMode: ExploreMode = route.params?.mode ?? 'list';

  const [mode, setMode] = useState<ExploreMode>(initialMode);
  const [query, setQuery] = useState(initialQuery);
  const [filters, setFilters] = useState<FilterDraft>({
    ...DEFAULT_FILTERS,
    cuisine: initialCuisine,
  });
  const [searchFocused, setSearchFocused] = useState(false);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [locationSheetVisible, setLocationSheetVisible] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [locating, setLocating] = useState(false);
  const [nearbyError, setNearbyError] = useState<unknown>(null);
  /** Guards against duplicate permission prompts / location fixes while in flight. */
  const locatingRef = useRef(false);

  const { toggleFavorite, isFavorite } = useToggleFavorite();
  const city = useLocationStore(state => state.city);
  const area = useLocationStore(state => state.area);
  const latitude = useLocationStore(state => state.latitude);
  const longitude = useLocationStore(state => state.longitude);
  const source = useLocationStore(state => state.source);
  const locationLabel = useLocationStore(selectLocationLabel);
  const setGps = useLocationStore(state => state.setGps);

  const hasGps = source === 'gps' && latitude != null && longitude != null;
  const debouncedQuery = useDebouncedValue(query.trim(), 350);

  useEffect(() => {
    let active = true;
    loadRecentSearches()
      .then(items => {
        if (active) {
          setRecentSearches(items);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const requestGps = useCallback(async () => {
    if (locatingRef.current) {
      return;
    }
    locatingRef.current = true;
    setLocating(true);
    setNearbyError(null);
    setMode('nearby');
    try {
      const coords = await getCurrentPosition();
      setGps(coords);
    } catch (error) {
      setNearbyError(
        error instanceof LocationError
          ? error
          : new LocationError(
              'unavailable',
              "We couldn't determine your location right now. Please try again or pick your city manually.",
            ),
      );
    } finally {
      locatingRef.current = false;
      setLocating(false);
    }
  }, [setGps]);

  // Home sends a fresh requestId when a search bar / cuisine chip is tapped.
  const requestId = route.params?.requestId;
  const lastAppliedRequest = useRef<number | undefined>(requestId);
  useEffect(() => {
    if (requestId === undefined || requestId === lastAppliedRequest.current) {
      return;
    }
    lastAppliedRequest.current = requestId;
    setQuery(route.params?.initialQuery ?? '');
    setFilters({ ...DEFAULT_FILTERS, cuisine: route.params?.initialCuisine ?? null });
    const nextMode: ExploreMode = route.params?.mode ?? 'list';
    if (nextMode === 'nearby') {
      if (useLocationStore.getState().source === 'gps') {
        setMode('nearby');
      } else {
        void requestGps();
      }
    } else {
      setMode('list');
    }
  }, [requestId, route.params?.initialQuery, route.params?.initialCuisine, route.params?.mode, requestGps]);

  // Coordinates are intentionally NOT sent to /discovery/search: that backend
  // endpoint builds a `$near` query and then calls countDocuments(query),
  // which MongoDB rejects ("$geoNear/$near ... not allowed in this context").
  // /discovery/nearby is the supported coordinate consumer.
  const listParams = useMemo<SearchRestaurantsParams>(
    () => ({
      q: debouncedQuery || undefined,
      city: city ?? undefined,
      area: area ?? undefined,
      cuisine: filters.cuisine ?? undefined,
      limit: PAGE_SIZE,
    }),
    [debouncedQuery, city, area, filters.cuisine],
  );

  const searchQuery = useInfiniteQuery({
    queryKey: qk.search(listParams),
    queryFn: ({ pageParam }) => searchRestaurants({ ...listParams, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: lastPage =>
      lastPage.pagination.page < lastPage.pagination.pages
        ? lastPage.pagination.page + 1
        : undefined,
    enabled: mode === 'list',
    staleTime: 60_000,
  });

  const nearbyParams = useMemo<NearbyRestaurantsParams>(
    () => ({
      lat: latitude ?? 0,
      lng: longitude ?? 0,
      radius: filters.radius,
      limit: 20,
      cuisine: filters.cuisine ?? undefined,
      minRating: filters.minRating > 0 ? filters.minRating : undefined,
      sort: filters.sort,
    }),
    [latitude, longitude, filters.radius, filters.cuisine, filters.minRating, filters.sort],
  );

  const nearbyQuery = useQuery({
    queryKey: qk.nearby(nearbyParams),
    queryFn: () => getNearbyRestaurants(nearbyParams),
    enabled: mode === 'nearby' && hasGps,
    staleTime: 60_000,
  });

  const listItems = useMemo(
    () => searchQuery.data?.pages.flatMap(page => page.items) ?? [],
    [searchQuery.data],
  );
  const nearbyItems = nearbyQuery.data ?? [];
  const items: ExploreRestaurant[] = mode === 'list' ? listItems : nearbyItems;

  const activeFilterCount = countActiveFilters(filters, mode);
  const totalResults = mode === 'list' ? searchQuery.data?.pages[0]?.pagination.total ?? 0 : nearbyItems.length;
  const activeQuery = mode === 'list' ? searchQuery : nearbyQuery;
  const isInitialLoading =
    mode === 'list' ? searchQuery.isPending : hasGps && nearbyQuery.isPending;
  const isError = mode === 'list' ? searchQuery.isError : hasGps && nearbyQuery.isError;
  const isRefreshing =
    mode === 'list'
      ? searchQuery.isRefetching && !searchQuery.isPending
      : nearbyQuery.isRefetching && !nearbyQuery.isPending;

  const refetchActive = useCallback(() => {
    if (mode === 'list') {
      void searchQuery.refetch();
    } else if (hasGps) {
      void nearbyQuery.refetch();
    }
  }, [mode, hasGps, searchQuery, nearbyQuery]);

  const handleModeChange = useCallback(
    (next: ExploreMode) => {
      if (next === 'list') {
        setNearbyError(null);
        setMode('list');
        return;
      }
      if (hasGps) {
        setNearbyError(null);
        setMode('nearby');
        // Tapping the already-active Nearby tab refreshes results so the
        // control always acknowledges the tap.
        if (mode === 'nearby') {
          void nearbyQuery.refetch();
        }
        return;
      }
      void requestGps();
    },
    [hasGps, mode, nearbyQuery, requestGps],
  );

  // A manual city/area selection is for the list search, not Nearby mode.
  useEffect(() => {
    if (mode === 'nearby' && source === 'manual') {
      setNearbyError(null);
      setMode('list');
    }
  }, [mode, source]);

  const commitSearch = useCallback((term: string) => {
    const trimmed = term.trim();
    if (!trimmed) {
      return;
    }
    saveRecentSearch(trimmed)
      .then(setRecentSearches)
      .catch(() => undefined);
  }, []);

  const clearQuery = () => {
    setQuery('');
  };

  const handleClearRecents = () => {
    clearRecentSearches()
      .then(() => setRecentSearches([]))
      .catch(() => undefined);
  };

  const openRestaurant = useCallback(
    (restaurant: ExploreRestaurant) => {
      navigation.navigate('RestaurantDetail', {
        slug: restaurant.slug,
        discoveryId: restaurant._id,
      });
    },
    [navigation],
  );

  const loadNextPage = () => {
    if (mode === 'list' && searchQuery.hasNextPage && !searchQuery.isFetchingNextPage) {
      void searchQuery.fetchNextPage();
    }
  };

  const clearEverything = () => {
    setFilters(DEFAULT_FILTERS);
    setQuery('');
  };

  const showRecent = mode === 'list' && query.trim() === '' && recentSearches.length > 0;
  const radiusLabel =
    RADIUS_OPTIONS.find(option => option.value === filters.radius)?.label ?? `${filters.radius / 1000} km`;

  const locationLine =
    mode === 'nearby'
      ? hasGps
        ? `Near you · within ${radiusLabel}`
        : 'Location needed for nearby results'
      : city || area
        ? locationLabel
        : 'All locations';

  const nearbyErrorReason = nearbyError instanceof LocationError ? nearbyError.reason : undefined;
  const nearbyNeedsSettings =
    nearbyErrorReason === 'permission_blocked' || nearbyErrorReason === 'location_disabled';
  const nearbyBusy =
    locating || (mode === 'nearby' && hasGps && (nearbyQuery.isPending || nearbyQuery.isFetching));
  const nearbyErrorTitle =
    nearbyErrorReason === 'permission_blocked'
      ? 'Location permission is blocked'
      : nearbyErrorReason === 'permission_denied'
        ? 'Allow location access'
        : nearbyErrorReason === 'location_disabled'
          ? 'Turn on location services'
          : nearbyErrorReason === 'timeout'
            ? 'Location check timed out'
            : nearbyErrorReason === 'unavailable'
              ? "Couldn't find your location"
              : 'Turn on location for nearby restaurants';

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <AppText variant="h1" serif accessibilityRole="header">
          Explore
        </AppText>
        <Pressable
          testID="explore-filter-button"
          accessibilityRole="button"
          accessibilityLabel={`Filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
          onPress={() => setFilterSheetVisible(true)}
          style={({ pressed }) => [
            styles.filterButton,
            {
              backgroundColor: activeFilterCount ? colors.primaryTint : colors.card,
              borderColor: activeFilterCount ? colors.transparent : colors.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}>
          <SlidersHorizontal size={17} color={activeFilterCount ? colors.link : colors.foreground} strokeWidth={2.2} />
          <AppText variant="label" weight="600" color={activeFilterCount ? colors.link : colors.foreground}>
            Filters{activeFilterCount ? ` (${activeFilterCount})` : ''}
          </AppText>
        </Pressable>
      </View>

      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: colors.card,
            borderColor: searchFocused ? colors.ring : colors.border,
            borderWidth: searchFocused ? 1.5 : StyleSheet.hairlineWidth * 2,
          },
        ]}>
        <Search size={19} color={colors.mutedForeground} strokeWidth={2.2} />
        <TextInput
          testID="explore-search-input"
          value={query}
          onChangeText={setQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          onSubmitEditing={() => commitSearch(query)}
          placeholder="Search restaurants, cuisines…"
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.primary}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.searchInput, { color: colors.foreground }]}
          accessibilityLabel="Search restaurants"
        />
        {query.length > 0 ? (
          <Pressable
            testID="explore-search-clear"
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={10}
            onPress={clearQuery}>
            <X size={18} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
      </View>

      <SegmentedControl<ExploreMode>
        options={[
          { label: 'Search', value: 'list' },
          { label: 'Nearby', value: 'nearby' },
        ]}
        value={mode}
        onChange={handleModeChange}
        loadingValue={nearbyBusy ? 'nearby' : null}
        testID="explore-mode"
      />

      <View style={styles.locationRow}>
        <MapPin size={15} color={colors.mutedForeground} strokeWidth={2.2} />
        <AppText variant="caption" color={colors.mutedForeground} style={styles.locationText} numberOfLines={1}>
          {locationLine}
        </AppText>
        {mode === 'nearby' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Exit nearby mode"
            hitSlop={8}
            onPress={() => {
              setNearbyError(null);
              setMode('list');
            }}
            testID="explore-exit-nearby">
            <AppText variant="label" color={colors.link} weight="600">
              Exit nearby
            </AppText>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change location"
          hitSlop={8}
          onPress={() => setLocationSheetVisible(true)}
          testID="explore-change-location">
          <AppText variant="label" color={colors.link} weight="600">
            Change
          </AppText>
        </Pressable>
      </View>

      {showRecent ? (
        <View style={styles.recentBlock}>
          <View style={styles.recentHeader}>
            <AppText variant="title">Recent searches</AppText>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={handleClearRecents}>
              <AppText variant="label" color={colors.link}>
                Clear
              </AppText>
            </Pressable>
          </View>
          <View style={styles.chipsWrap}>
            {recentSearches.map(term => (
              <Chip
                key={term}
                label={term}
                icon={History}
                onPress={() => {
                  setQuery(term);
                  commitSearch(term);
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      {!isInitialLoading && !isError && items.length > 0 ? (
        <View style={styles.summaryRow}>
          <AppText variant="caption" color={colors.mutedForeground} style={styles.locationText}>
            {mode === 'list'
              ? `${totalResults} ${pluralize(totalResults, 'restaurant')}`
              : `${nearbyItems.length} ${pluralize(nearbyItems.length, 'restaurant')} near you`}
            {filters.cuisine ? ` · ${filters.cuisine}` : ''}
          </AppText>
          {activeFilterCount > 0 || (mode === 'list' && query.trim()) ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={clearEverything}
              testID="explore-clear-all">
              <AppText variant="label" color={colors.link} weight="600">
                Clear all
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const renderEmpty = () => {
    if (mode === 'nearby' && !hasGps) {
      if (locating) {
        return (
          <View style={styles.centerState} testID="explore-locating">
            <ActivityIndicator color={colors.primary} />
            <AppText variant="body" color={colors.mutedForeground} align="center">
              Finding your location…
            </AppText>
          </View>
        );
      }
      const retryLabel =
        nearbyErrorReason === 'permission_blocked'
          ? 'Open app settings'
          : nearbyErrorReason === 'location_disabled'
            ? 'Open location settings'
            : 'Use my current location';
      return (
        <View style={styles.stateWrap}>
          <ErrorState
            icon={LocateFixed}
            title={nearbyErrorTitle}
            message={
              nearbyError
                ? undefined
                : 'Allow location access so we can find restaurants around you.'
            }
            error={nearbyError ?? undefined}
            onRetry={() => {
              if (nearbyErrorReason === 'permission_blocked') {
                void openAppSettings();
              } else if (nearbyErrorReason === 'location_disabled') {
                void openLocationSettings();
              } else {
                void requestGps();
              }
            }}
            retryLabel={retryLabel}
            retryTestID="explore-nearby-action"
          />
          {nearbyNeedsSettings ? (
            <Button
              title="Try again"
              variant="outline"
              onPress={() => {
                void requestGps();
              }}
              testID="explore-nearby-retry"
              style={styles.secondaryAction}
            />
          ) : null}
          <Button
            title="Pick a city and area instead"
            variant="outline"
            onPress={() => {
              setMode('list');
              setLocationSheetVisible(true);
            }}
            style={styles.secondaryAction}
          />
        </View>
      );
    }

    if (isInitialLoading) {
      return (
        <View style={styles.skeletonList} testID="explore-loading">
          {[0, 1, 2, 3, 4].map(index => (
            <View key={index} style={[styles.skeletonRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Skeleton width={104} height={104} borderRadius={radius.md} />
              <View style={styles.skeletonText}>
                <Skeleton width="70%" height={18} />
                <Skeleton width="45%" height={14} />
                <Skeleton width="60%" height={14} />
              </View>
            </View>
          ))}
        </View>
      );
    }

    if (isError) {
      return (
        <View style={styles.stateWrap}>
          <ErrorState
            error={activeQuery.error}
            title="Couldn't load restaurants"
            onRetry={refetchActive}
          />
        </View>
      );
    }

    const canClear = activeFilterCount > 0 || query.trim().length > 0;
    return (
      <EmptyState
        icon={SearchX}
        title="No restaurants found"
        message={
          mode === 'list'
            ? debouncedQuery
              ? `No matches for "${debouncedQuery}". Try a different spelling, cuisine or location.`
              : 'No restaurants match these filters yet. Try clearing a filter or changing your location.'
            : `No restaurants found within ${radiusLabel}. Try a wider distance or clear your filters.`
        }
        actionLabel={canClear ? (activeFilterCount > 0 ? 'Clear filters' : 'Clear search') : undefined}
        onAction={
          canClear
            ? () => {
                setFilters(DEFAULT_FILTERS);
                setQuery('');
              }
            : undefined
        }
      />
    );
  };

  return (
    <Screen testID="explore-screen">
      <FlatList
        data={items}
        keyExtractor={item => item.restaurantId ?? item.slug ?? item._id}
        renderItem={({ item }) => (
          <View style={styles.cardRow}>
            <RestaurantCard
              restaurant={item}
              variant="horizontal"
              onPress={() => openRestaurant(item)}
              isFavorite={isFavorite(item.restaurantId)}
              onToggleFavorite={() => {
                void toggleFavorite(item.restaurantId);
              }}
              testID={`explore-card-${item.slug}`}
            />
          </View>
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={renderEmpty()}
        ListFooterComponent={
          mode === 'list' && searchQuery.isFetchingNextPage ? (
            <View style={styles.footer}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : items.length > 0 && !isInitialLoading ? (
            <AppText variant="caption" color={colors.mutedForeground} align="center" style={styles.footerText}>
              {mode === 'list' && searchQuery.hasNextPage
                ? 'Scroll for more results'
                : "You've reached the end of the list."}
            </AppText>
          ) : undefined
        }
        onEndReached={loadNextPage}
        onEndReachedThreshold={0.4}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refetchActive}
            enabled={mode === 'list' || hasGps}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      />

      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        mode={mode}
        value={filters}
        onApply={setFilters}
      />
      <LocationPickerSheet
        visible={locationSheetVisible}
        onClose={() => setLocationSheetVisible(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[3],
    gap: spacing[3],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1] + 2,
    minHeight: 40,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: spacing[3] + 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: 50,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: spacing[2],
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1] + 2,
  },
  locationText: {
    flex: 1,
  },
  recentBlock: {
    gap: spacing[2],
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  listContent: {
    paddingBottom: spacing[10],
  },
  cardRow: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[3],
  },
  stateWrap: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[5],
    gap: spacing[3],
  },
  secondaryAction: {
    marginTop: -spacing[1],
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[3],
    paddingVertical: spacing[12],
    paddingHorizontal: layout.screenPadding,
  },
  skeletonList: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[4],
    gap: spacing[3],
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: spacing[3],
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing[2] + 2,
  },
  skeletonText: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing[2],
  },
  footer: {
    paddingVertical: spacing[5],
    alignItems: 'center',
  },
  footerText: {
    paddingVertical: spacing[5],
  },
});
