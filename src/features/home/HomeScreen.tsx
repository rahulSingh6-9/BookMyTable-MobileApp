import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ArrowRight, Search, Sparkles, UtensilsCrossed } from 'lucide-react-native';
import { getHomepageSections, type HomeSectionsParams } from '@/api/discovery.api';
import { qk } from '@/api/queryKeys';
import type { DiscoveryRestaurant, HomeSection } from '@/api/types';
import { layout, radius, shadows, spacing, useTheme } from '@/theme';
import { selectLocationLabel, useLocationStore } from '@/stores/locationStore';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import type { HomeStackParamList } from '@/navigation/types';
import { useRootNavigation } from '@/navigation/helpers';
import { Screen } from '@/components/layout/Screen';
import { AppText } from '@/components/ui/AppText';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { RestaurantCard } from '@/components/restaurant/RestaurantCard';
import { LocationChip } from '@/features/location/LocationChip';
import { LocationPickerSheet } from '@/features/location/LocationPickerSheet';
import { useToggleFavorite } from '@/features/favorites/useToggleFavorite';
import { POPULAR_CUISINES } from './cuisines';

type Props = NativeStackScreenProps<HomeStackParamList, 'Home'>;

const CARD_WIDTH = 272;

function HomeSkeleton() {
  return (
    <View style={styles.skeletonRoot} testID="home-loading">
      {[0, 1].map(section => (
        <View key={section} style={styles.section}>
          <View style={styles.sectionHeader}>
            <Skeleton width={180} height={22} />
            <Skeleton width={120} height={14} />
          </View>
          <View style={styles.skeletonRow}>
            {[0, 1, 2].map(card => (
              <View key={card} style={[styles.skeletonCard, { backgroundColor: 'transparent' }]}>
                <Skeleton width={CARD_WIDTH} height={152} borderRadius={radius.xl} />
                <Skeleton width={190} height={18} />
                <Skeleton width={130} height={14} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

export function HomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const rootNavigation = useRootNavigation();
  const [locationSheetVisible, setLocationSheetVisible] = useState(false);

  const city = useLocationStore(state => state.city);
  const area = useLocationStore(state => state.area);
  const latitude = useLocationStore(state => state.latitude);
  const longitude = useLocationStore(state => state.longitude);
  const source = useLocationStore(state => state.source);
  const locationLabel = useLocationStore(selectLocationLabel);
  const hasLocation = useLocationStore(
    state => Boolean(state.city || state.area || (state.latitude != null && state.longitude != null)),
  );

  const authStatus = useAuthStore(state => state.status);
  const user = useAuthStore(state => state.user);
  const setOrigin = useAuthFlowStore(state => state.setOrigin);
  const { toggleFavorite, isFavorite } = useToggleFavorite();

  const homeParams = useMemo<HomeSectionsParams>(() => {
    if (source === 'gps' && latitude != null && longitude != null) {
      return { lat: latitude, lng: longitude };
    }
    return {
      city: city ?? undefined,
      area: area ?? undefined,
    };
  }, [source, latitude, longitude, city, area]);

  const sectionsQuery = useQuery({
    queryKey: qk.homeSections(homeParams),
    queryFn: () => getHomepageSections(homeParams),
    staleTime: 60_000,
  });

  const sections = useMemo(
    () => (sectionsQuery.data ?? []).filter(section => section.items && section.items.length > 0),
    [sectionsQuery.data],
  );

  const openRestaurant = useCallback(
    (restaurant: DiscoveryRestaurant) => {
      navigation.navigate('RestaurantDetail', {
        slug: restaurant.slug,
        discoveryId: restaurant._id,
      });
    },
    [navigation],
  );

  const openExplore = useCallback(
    (params?: { initialQuery?: string; initialCuisine?: string }) => {
      rootNavigation.navigate('MainTabs', {
        screen: 'ExploreTab',
        params: { screen: 'Explore', params: { ...params, requestId: Date.now() } },
      });
    },
    [rootNavigation],
  );

  const handleSignIn = () => {
    setOrigin('browse');
    rootNavigation.navigate('Login', { origin: 'browse' });
  };

  const showInitialSkeleton = sectionsQuery.isPending;
  const signedOut = authStatus === 'signedOut';
  const greetingName = user?.name?.trim().split(/\s+/)[0] ?? '';

  const renderSection = ({ item }: { item: HomeSection }) => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <AppText variant="h3">{item.title}</AppText>
        {item.description ? (
          <AppText variant="caption" color={colors.mutedForeground}>
            {item.description}
          </AppText>
        ) : null}
      </View>
      <FlatList
        horizontal
        data={item.items}
        keyExtractor={restaurant => `${item.id}_${restaurant._id ?? restaurant.restaurantId ?? restaurant.slug}`}
        renderItem={({ item: restaurant }) => (
          <RestaurantCard
            restaurant={restaurant}
            width={CARD_WIDTH}
            onPress={() => openRestaurant(restaurant)}
            isFavorite={isFavorite(restaurant.restaurantId)}
            onToggleFavorite={() => {
              void toggleFavorite(restaurant.restaurantId);
            }}
            testID={`home-card-${restaurant.slug}`}
          />
        )}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.railContent}
        ItemSeparatorComponent={RailSeparator}
      />
    </View>
  );

  return (
    <Screen testID="home-screen">
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={sectionsQuery.isRefetching && !sectionsQuery.isPending}
            onRefresh={() => {
              void sectionsQuery.refetch();
            }}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }>
        {/* Top bar: location + account */}
        <View style={styles.topBar}>
          <LocationChip onPress={() => setLocationSheetVisible(true)} />
          {authStatus === 'signedIn' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open profile${greetingName ? `, ${greetingName}` : ''}`}
              hitSlop={8}
              onPress={() => rootNavigation.navigate('MainTabs', { screen: 'ProfileTab' })}>
              <Avatar uri={user?.avatar} name={user?.name} size={40} />
            </Pressable>
          ) : (
            <Button
              title="Sign in"
              variant="outline"
              size="sm"
              fullWidth={false}
              onPress={handleSignIn}
              testID="home-signin"
            />
          )}
        </View>

        {/* Greeting + search */}
        <View style={styles.hero}>
          <AppText variant="h1" serif accessibilityRole="header">
            {authStatus === 'signedIn' && greetingName ? `Hungry, ${greetingName}?` : 'Find your table'}
          </AppText>
          <AppText variant="body" color={colors.mutedForeground}>
            {source === 'gps'
              ? 'Showing restaurants near you.'
              : hasLocation
                ? `Discover great places to eat around ${locationLabel}.`
                : 'Discover great places to eat, wherever you are.'}
          </AppText>

          <Pressable
            accessibilityRole="search"
            accessibilityLabel="Search restaurants and cuisines"
            onPress={() => openExplore()}
            testID="home-search"
            style={({ pressed }) => [
              styles.searchBar,
              shadows.card,
              { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.9 : 1 },
            ]}>
            <Search size={19} color={colors.mutedForeground} strokeWidth={2.2} />
            <AppText variant="body" color={colors.mutedForeground} style={styles.searchText}>
              Search restaurants, cuisines…
            </AppText>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ask AI dining assistant"
            onPress={() => navigation.navigate('AiChat')}
            testID="home-ai-entry"
            style={({ pressed }) => [
              styles.aiEntryCard,
              {
                backgroundColor: colors.primaryTint,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}>
            <View style={[styles.aiIconCircle, { backgroundColor: colors.primary }]}>
              <Sparkles size={16} color={colors.primaryForeground} strokeWidth={2.2} />
            </View>
            <View style={styles.flex}>
              <AppText variant="label" weight="700" color={colors.foreground}>
                Ask AI Dining Assistant
              </AppText>
              <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
                Get personalized picks &amp; check availability
              </AppText>
            </View>
            <ArrowRight size={16} color={colors.primary} strokeWidth={2.2} />
          </Pressable>
        </View>

        {/* Cuisine quick chips */}
        <View style={styles.cuisineBlock}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.cuisineRow}>
            {POPULAR_CUISINES.map(cuisine => (
              <Pressable
                key={cuisine}
                accessibilityRole="button"
                accessibilityLabel={`Explore ${cuisine} restaurants`}
                onPress={() => openExplore({ initialCuisine: cuisine })}
                style={({ pressed }) => [
                  styles.cuisineChip,
                  { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
                ]}>
                <AppText variant="label" color={colors.foreground} numberOfLines={1}>
                  {cuisine}
                </AppText>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Content */}
        {showInitialSkeleton ? (
          <HomeSkeleton />
        ) : sectionsQuery.isError ? (
          <View style={styles.stateWrap}>
            <ErrorState
              error={sectionsQuery.error}
              title="Couldn't load restaurants"
              onRetry={() => {
                void sectionsQuery.refetch();
              }}
            />
          </View>
        ) : sections.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No restaurants to show yet"
            message={
              hasLocation
                ? `We couldn't find restaurants around ${locationLabel} right now. Try a different location or search by name.`
                : 'Restaurants are added all the time. Pull down to refresh or try a different location.'
            }
            actionLabel={hasLocation ? 'Change location' : undefined}
            onAction={hasLocation ? () => setLocationSheetVisible(true) : undefined}
          />
        ) : (
          <View style={styles.sections}>
            {sectionsQuery.isRefetching ? (
              <AppText variant="caption" color={colors.mutedForeground} style={styles.refreshingHint}>
                Updating…
              </AppText>
            ) : null}
            {sections.map(section => (
              <React.Fragment key={section.id}>{renderSection({ item: section })}</React.Fragment>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() => openExplore()}
              style={styles.browseAll}>
              <AppText variant="label" color={colors.link} weight="600">
                Browse all restaurants
              </AppText>
              <ArrowRight size={16} color={colors.link} strokeWidth={2.2} />
            </Pressable>
          </View>
        )}

        {/* Signed-out nudge */}
        {signedOut ? (
          <View style={styles.stateWrap}>
            <View style={[styles.nudge, shadows.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.nudgeText}>
                <AppText variant="title">Save places you love</AppText>
                <AppText variant="caption" color={colors.mutedForeground}>
                  Sign in to keep a list of favourite restaurants across your devices.
                </AppText>
              </View>
              <Button
                title="Sign in"
                size="sm"
                fullWidth={false}
                onPress={handleSignIn}
                testID="home-nudge-signin"
              />
            </View>
          </View>
        ) : null}
      </ScrollView>

      <LocationPickerSheet
        visible={locationSheetVisible}
        onClose={() => setLocationSheetVisible(false)}
      />

      {/* Persistent floating Ask AI button — stays fixed above the tab bar while scrolling */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ask AI dining assistant"
        onPress={() => navigation.navigate('AiChat')}
        testID="home-floating-ask-ai"
        style={({ pressed }) => [
          styles.floatingAiBtn,
          shadows.elevated,
          {
            backgroundColor: colors.primary,
            borderColor: 'rgba(251, 250, 249, 0.25)',
            transform: [{ scale: pressed ? 0.96 : 1 }],
          },
        ]}>
        <View style={styles.floatingAiIconWrap}>
          <Sparkles size={18} color={colors.primaryForeground} strokeWidth={2.3} />
          <View
            style={[
              styles.floatingAiDot,
              { backgroundColor: colors.accent, borderColor: colors.primary },
            ]}
          />
        </View>
        <AppText variant="label" color={colors.primaryForeground} style={styles.floatingAiLabel}>
          Ask AI
        </AppText>
      </Pressable>
    </Screen>
  );
}

function RailSeparator() {
  return <View style={{ width: spacing[3] }} />;
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing[10] + 68,
  },
  floatingAiBtn: {
    position: 'absolute',
    right: layout.screenPadding,
    bottom: spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingVertical: spacing[3],
    paddingLeft: spacing[3] + 2,
    paddingRight: spacing[4],
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    elevation: 8,
    zIndex: 20,
  },
  floatingAiIconWrap: {
    position: 'relative',
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingAiDot: {
    position: 'absolute',
    right: -3,
    top: -3,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  floatingAiLabel: {
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: 0.2,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[3],
  },
  hero: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[5],
    gap: spacing[2],
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: 50,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[4],
    marginTop: spacing[2],
  },
  searchText: {
    flex: 1,
  },
  aiEntryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[3] + 2,
    paddingVertical: spacing[2] + 2,
    marginTop: spacing[1],
  },
  aiIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cuisineBlock: {
    marginTop: spacing[4],
  },
  cuisineRow: {
    paddingHorizontal: layout.screenPadding,
    gap: spacing[2],
  },
  cuisineChip: {
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: spacing[4],
    minHeight: 40,
    justifyContent: 'center',
  },
  sections: {
    marginTop: spacing[5],
    gap: spacing[6],
  },
  refreshingHint: {
    paddingHorizontal: layout.screenPadding,
    marginBottom: -spacing[3],
  },
  section: {
    gap: spacing[3],
  },
  sectionHeader: {
    paddingHorizontal: layout.screenPadding,
    gap: 2,
  },
  railContent: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing[2],
  },
  stateWrap: {
    paddingHorizontal: layout.screenPadding,
    marginTop: spacing[5],
  },
  browseAll: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing[1],
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
  },
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing[4],
  },
  nudgeText: {
    flex: 1,
    gap: 2,
  },
  skeletonRoot: {
    marginTop: spacing[5],
    gap: spacing[6],
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: spacing[3],
    paddingHorizontal: layout.screenPadding,
    overflow: 'hidden',
  },
  skeletonCard: {
    width: CARD_WIDTH,
    gap: spacing[2],
  },
});
