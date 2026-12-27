import React, { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CalendarDays,
  Camera,
  ChevronRight,
  Clock,
  Heart,
  Info,
  MapPin,
  MessageSquare,
  Share2,
  Star,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import { getRestaurant, getRestaurantMenu } from '@/api/discovery.api';
import { qk } from '@/api/queryKeys';
import { getRestaurantReviews } from '@/api/reviews.api';
import { isApiError } from '@/services/http/ApiError';
import { radius, shadows, spacing, useTheme } from '@/theme';
import { formatTodayHours } from '@/utils/hours';
import { formatCostForTwo, formatCurrency, formatRating, joinCuisines } from '@/utils/format';
import { buildGoogleMapsUrl } from '@/utils/maps';
import { toast } from '@/stores/toastStore';
import type { RestaurantStackParamList } from '@/navigation/types';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { BackButton } from '@/components/ui/BackButton';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/ErrorState';
import { IconButton } from '@/components/ui/IconButton';
import { RemoteImage } from '@/components/ui/RemoteImage';
import { Skeleton } from '@/components/ui/Skeleton';
import { StarRating } from '@/components/ui/StarRating';
import { useToggleFavorite } from '@/features/favorites/useToggleFavorite';
import {
  getAddressLines,
  getBookingPolicies,
  getBranchId,
  getFoodKind,
  getMenuItemPrice,
  getMenuPreviewItems,
  getRestaurantImages,
} from '../restaurantUtils';
import { OpenStatusBadge } from '../components/OpenStatusBadge';
import { ReviewCard } from '../components/ReviewCard';

type Props = NativeStackScreenProps<RestaurantStackParamList, 'RestaurantDetail'>;

const REVIEW_PREVIEW_LIMIT = 3;
const MENU_PREVIEW_LIMIT = 3;

function FoodDot({ foodType }: { foodType?: string | null }) {
  const { colors } = useTheme();
  const kind = getFoodKind(foodType);
  const tone =
    kind === 'veg' ? colors.success : kind === 'nonveg' ? colors.destructive : colors.mutedForeground;
  return (
    <View style={[styles.foodDot, { borderColor: tone }]}>
      <View style={[styles.foodDotInner, { backgroundColor: kind === 'unknown' ? colors.transparent : tone }]} />
    </View>
  );
}

interface InfoRowProps {
  icon: LucideIcon;
  label: string;
  value: string;
}

function InfoRow({ icon: Icon, label, value }: InfoRowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.infoRow}>
      <View style={[styles.infoIcon, { backgroundColor: colors.muted }]}>
        <Icon size={17} color={colors.mutedForeground} strokeWidth={2} />
      </View>
      <View style={styles.infoText}>
        <AppText variant="caption" color={colors.mutedForeground}>
          {label}
        </AppText>
        <AppText variant="bodyMedium" color={colors.foreground}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

export function RestaurantDetailScreen({ navigation, route }: Props) {
  const { slug, discoveryId } = route.params;
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [imageIndex, setImageIndex] = useState(0);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const carouselRef = useRef<FlatList<string>>(null);

  const heroHeight = Math.max(260, Math.min(Math.round(width * 0.82), Math.round(height * 0.46), 380));

  const detailQuery = useQuery({
    queryKey: qk.restaurant(slug),
    queryFn: () => getRestaurant(slug),
    staleTime: 60_000,
  });
  const detail = detailQuery.data;

  const branchId = getBranchId(detail, discoveryId ?? slug);
  const menuEnabled = Boolean(detail) && detail?.hasMenu !== false;

  const reviewsQuery = useQuery({
    queryKey: qk.restaurantReviews(branchId, 'newest', REVIEW_PREVIEW_LIMIT),
    queryFn: () =>
      getRestaurantReviews(branchId, {
        page: 1,
        limit: REVIEW_PREVIEW_LIMIT,
        sort: 'newest',
      }),
    enabled: Boolean(detail) && Boolean(branchId),
    staleTime: 60_000,
  });

  const menuQuery = useQuery({
    queryKey: qk.menu(slug),
    queryFn: () => getRestaurantMenu(slug),
    enabled: menuEnabled,
    staleTime: 60_000,
  });

  const { toggleFavorite, isFavorite } = useToggleFavorite();

  const handleBack = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  }, [navigation]);

  const handleShare = useCallback(async () => {
    if (!detail) {
      return;
    }
    const address = getAddressLines(detail).join(', ');
    const message = [detail.name, joinCuisines(detail.cuisines, 4), address]
      .filter(Boolean)
      .join('\n');
    try {
      await Share.share({ message: `${message}\n\nShared from BookMyTable` });
    } catch {
      toast.error("Couldn't open the share sheet. Please try again.");
    }
  }, [detail]);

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

  const handleCarouselScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const next = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
      setImageIndex(current => (current === next ? current : next));
    },
    [width],
  );

  const openGallery = useCallback(
    (images: string[], index: number) => {
      navigation.navigate('Gallery', { images, index });
    },
    [navigation],
  );

  const goBackOrHome = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  }, [navigation]);

  const overlayTop = insets.top + spacing[2];
  const images = getRestaurantImages(detail);

  // -------------------------------------------------------------------------
  // Loading / error states
  // -------------------------------------------------------------------------

  if (detailQuery.isPending) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]} testID="restaurant-detail-loading">
        <StatusBar barStyle="dark-content" />
        <View style={{ height: heroHeight, backgroundColor: colors.skeleton }} />
        <View style={[styles.loadingBody]}>
          <Skeleton width="70%" height={28} />
          <Skeleton width="45%" height={16} />
          <Skeleton width="85%" height={16} />
          <View style={[styles.loadingTiles]}>
            {[0, 1, 2].map(index => (
              <Skeleton key={index} width="31%" height={82} borderRadius={radius.lg} />
            ))}
          </View>
          <Skeleton width="100%" height={96} borderRadius={radius.lg} />
          <Skeleton width="100%" height={140} borderRadius={radius.lg} />
        </View>
        <View style={[styles.overlayBar, { top: overlayTop }]}>
          <BackButton
            variant="glass"
            accessibilityLabel="Go back"
            onPress={handleBack}
            testID="detail-back"
          />
        </View>
      </View>
    );
  }

  if (detailQuery.isError || !detail) {
    const notFound = isApiError(detailQuery.error) && detailQuery.error.status === 404;
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]} testID="restaurant-detail-error">
        <StatusBar barStyle="dark-content" />
        <View style={[styles.errorTop, { paddingTop: insets.top + spacing[2] }]}>
          <BackButton
            accessibilityLabel="Go back"
            onPress={handleBack}
            testID="detail-back"
          />
        </View>
        <View style={styles.errorBody}>
          {notFound ? (
            <>
              <View style={[styles.errorIcon, { backgroundColor: colors.muted }]}>
                <UtensilsCrossed size={30} color={colors.mutedForeground} strokeWidth={1.8} />
              </View>
              <AppText variant="h3" align="center">
                Restaurant not found
              </AppText>
              <AppText variant="body" color={colors.mutedForeground} align="center">
                This restaurant may have been removed or isn&apos;t available right now. Try
                another place from Home or Explore.
              </AppText>
              <Button
                title="Go back"
                variant="outline"
                fullWidth={false}
                onPress={goBackOrHome}
                style={styles.errorAction}
              />
            </>
          ) : (
            <ErrorState
              error={detailQuery.error}
              title="Couldn't load this restaurant"
              onRetry={() => {
                void detailQuery.refetch();
              }}
              style={styles.errorCard}
            />
          )}
        </View>
      </View>
    );
  }

  // -------------------------------------------------------------------------
  // Ready
  // -------------------------------------------------------------------------

  const reviewsData = reviewsQuery.data;
  const reviewItems = reviewsData?.reviews ?? [];
  const averageRating = Number(reviewsData?.averageRating ?? detail.averageRating ?? 0) || 0;
  const totalReviews = Number(reviewsData?.totalReviews ?? detail.totalReviews ?? 0) || 0;

  const menuItems = getMenuPreviewItems(menuQuery.data, MENU_PREVIEW_LIMIT);
  const showMenuSection = detail.hasMenu !== false;
  const addressLines = getAddressLines(detail);
  const shortAddress = [detail.area, detail.city].filter(Boolean).join(', ');
  const favorite = isFavorite(branchId);

  const settings = detail.settings;
  const openingHours = settings?.openingHours;
  const todayHours = openingHours ? formatTodayHours(openingHours) : null;
  const policies = getBookingPolicies(settings);
  const guestsValue = policies.find(policy => policy.key === 'guests')?.value ?? 'Not specified';
  const advanceValue = policies.find(policy => policy.key === 'advance')?.value ?? 'Not specified';
  const cancellationValue = policies.find(policy => policy.key === 'cancellation')?.value ?? null;

  const cuisinesLabel = joinCuisines(detail.cuisines, 5);
  const costLabel = formatCostForTwo(detail.costForTwo);
  const subtitle = detail.branchName && detail.branchName !== detail.name ? detail.branchName : '';

  const quickTiles: Array<{
    key: string;
    label: string;
    hint: string;
    icon: LucideIcon;
    testID: string;
    onPress: () => void;
  }> = [
    {
      key: 'menu',
      label: 'Menu',
      hint: showMenuSection ? 'See dishes' : 'Not added yet',
      icon: UtensilsCrossed,
      testID: 'detail-quick-menu',
      onPress: () => navigation.navigate('RestaurantMenu', { slug, name: detail.name }),
    },
    {
      key: 'reviews',
      label: 'Reviews',
      hint: totalReviews > 0 ? `${totalReviews} ${totalReviews === 1 ? 'review' : 'reviews'}` : 'No reviews yet',
      icon: MessageSquare,
      testID: 'detail-quick-reviews',
      onPress: () =>
        navigation.navigate('RestaurantReviews', { restaurantId: branchId, name: detail.name }),
    },
    {
      key: 'info',
      label: 'Info',
      hint: 'Hours & policies',
      icon: Info,
      testID: 'detail-quick-info',
      onPress: () =>
        navigation.navigate('RestaurantInfo', {
          slug,
          branchId,
          name: detail.name,
        }),
    },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="restaurant-detail">
      <StatusBar barStyle="light-content" />

      <ScrollView
        testID="restaurant-detail-scroll"
        style={styles.root}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}
        contentInsetAdjustmentBehavior="never">
        {/* Hero carousel */}
        <View style={{ height: heroHeight, backgroundColor: colors.imagePlaceholder }}>
          {images.length > 0 ? (
            <FlatList
              ref={carouselRef}
              data={images}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item, index) => `${index}_${item}`}
              getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
              onMomentumScrollEnd={handleCarouselScroll}
              renderItem={({ item, index }) => (
                <Pressable
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`${detail.name} photo ${index + 1} of ${images.length}`}
                  onPress={() => openGallery(images, index)}
                  style={{ width, height: heroHeight }}>
                  <RemoteImage
                    uri={item}
                    style={styles.heroImage}
                    accessibilityLabel={`${detail.name} photo ${index + 1}`}
                    fallbackIconSize={44}
                  />
                </Pressable>
              )}
            />
          ) : (
            <View style={[styles.heroFallback, { backgroundColor: colors.imagePlaceholder }]}>
              <Camera size={46} color={colors.mutedForeground} strokeWidth={1.5} />
              <AppText variant="caption" color={colors.mutedForeground}>
                No photos yet
              </AppText>
            </View>
          )}

          {images.length > 0 ? (
            <>
              <View style={[styles.counter, { backgroundColor: colors.overlay }]}>
                <AppText variant="caption" color={colors.white} weight="600">
                  {Math.min(imageIndex + 1, images.length)} / {images.length}
                </AppText>
              </View>
              <View style={[styles.heroScrimBottom]} pointerEvents="none" />
            </>
          ) : null}
        </View>

        {/* Header block */}
        <View style={styles.headerBlock}>
          <AppText variant="h1" serif accessibilityRole="header">
            {detail.name}
          </AppText>
          {subtitle ? (
            <AppText variant="body" color={colors.mutedForeground}>
              {subtitle}
            </AppText>
          ) : null}
          {cuisinesLabel ? (
            <AppText variant="label" color={colors.mutedForeground}>
              {cuisinesLabel}
            </AppText>
          ) : null}

          <View style={styles.ratingRow}>
            {averageRating > 0 ? (
              <>
                <View style={[styles.ratingPill, { backgroundColor: colors.success }]}>
                  <Star size={13} color={colors.white} fill={colors.white} strokeWidth={0} />
                  <AppText variant="caption" weight="700" color={colors.white}>
                    {formatRating(averageRating)}
                  </AppText>
                </View>
                <StarRating rating={averageRating} size={15} />
                <AppText variant="caption" color={colors.mutedForeground}>
                  {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
                </AppText>
              </>
            ) : (
              <>
                <StarRating rating={0} size={15} />
                <AppText variant="caption" color={colors.mutedForeground}>
                  {totalReviews > 0
                    ? `${totalReviews} ${totalReviews === 1 ? 'review' : 'reviews'}`
                    : 'No reviews yet'}
                </AppText>
              </>
            )}
          </View>

          {costLabel ? (
            <AppText variant="bodyMedium" color={colors.foreground}>
              {costLabel}
            </AppText>
          ) : null}

          <OpenStatusBadge openingHours={openingHours} timezone={settings?.timezone} />

          {shortAddress ? (
            <View style={styles.addressRow}>
              <MapPin size={16} color={colors.mutedForeground} strokeWidth={2} />
              <AppText variant="caption" color={colors.mutedForeground} style={styles.flexText}>
                {shortAddress}
              </AppText>
            </View>
          ) : null}
        </View>

        {/* Quick tiles */}
        <View style={styles.tilesRow}>
          {quickTiles.map(tile => (
            <Pressable
              key={tile.key}
              testID={tile.testID}
              accessibilityRole="button"
              accessibilityLabel={`${tile.label}. ${tile.hint}`}
              onPress={tile.onPress}
              style={({ pressed }) => [
                styles.tile,
                shadows.card,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <View style={[styles.tileIcon, { backgroundColor: colors.primaryTint }]}>
                <tile.icon size={19} color={colors.primary} strokeWidth={2.1} />
              </View>
              <AppText variant="label" weight="600" numberOfLines={1}>
                {tile.label}
              </AppText>
              <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
                {tile.hint}
              </AppText>
            </Pressable>
          ))}
        </View>

        {/* About */}
        {detail.description?.trim() ? (
          <View style={styles.section}>
            <AppText variant="h3">About</AppText>
            <AppText
              variant="body"
              color={colors.mutedForeground}
              numberOfLines={aboutExpanded ? undefined : 4}>
              {detail.description.trim()}
            </AppText>
            {detail.description.trim().length > 180 ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => setAboutExpanded(value => !value)}
                testID="detail-about-toggle"
                style={styles.textLink}>
                <AppText variant="label" color={colors.link} weight="600">
                  {aboutExpanded ? 'Show less' : 'Read more'}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Location */}
        <View style={styles.section}>
          <AppText variant="h3">Location</AppText>
          <Card padded style={styles.locationCard}>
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
            <Button
              title="Open in Google Maps"
              variant="outline"
              icon={MapPin}
              onPress={() => {
                void handleOpenMaps();
              }}
              testID="detail-open-maps"
            />
          </Card>
        </View>

        {/* Menu preview */}
        {showMenuSection ? (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <AppText variant="h3">Menu highlights</AppText>
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => navigation.navigate('RestaurantMenu', { slug, name: detail.name })}
                testID="detail-menu-link"
                style={styles.linkRow}>
                <AppText variant="label" color={colors.link} weight="600">
                  Full menu
                </AppText>
                <ChevronRight size={16} color={colors.link} strokeWidth={2.4} />
              </Pressable>
            </View>
            <Card padded style={styles.listCard}>
              {menuQuery.isPending ? (
                <View style={styles.skeletonStack}>
                  {[0, 1, 2].map(index => (
                    <View key={index} style={styles.menuRow}>
                      <Skeleton width={16} height={16} borderRadius={4} />
                      <View style={styles.flexText}>
                        <Skeleton width="65%" height={16} />
                        <Skeleton width="35%" height={13} />
                      </View>
                    </View>
                  ))}
                </View>
              ) : menuQuery.isError ? (
                <View style={styles.inlineMessage}>
                  <AppText variant="body" color={colors.mutedForeground}>
                    We couldn&apos;t load the menu right now.
                  </AppText>
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => {
                      void menuQuery.refetch();
                    }}>
                    <AppText variant="label" color={colors.link} weight="600">
                      Try again
                    </AppText>
                  </Pressable>
                </View>
              ) : menuItems.length === 0 ? (
                <AppText variant="body" color={colors.mutedForeground}>
                  This restaurant hasn&apos;t added its menu yet.
                </AppText>
              ) : (
                <>
                  {menuItems.map((item, index) => {
                    const price = getMenuItemPrice(item);
                    return (
                      <View
                        key={item._id}
                        style={[
                          styles.menuRow,
                          index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing[3] } : null,
                        ]}>
                        <FoodDot foodType={item.foodType} />
                        <View style={styles.flexText}>
                          <AppText variant="bodyMedium" numberOfLines={1}>
                            {item.name}
                          </AppText>
                          {item.description?.trim() ? (
                            <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
                              {item.description.trim()}
                            </AppText>
                          ) : null}
                        </View>
                        {price != null ? (
                          <AppText variant="price" color={colors.foreground}>
                            {formatCurrency(price)}
                          </AppText>
                        ) : null}
                      </View>
                    );
                  })}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => navigation.navigate('RestaurantMenu', { slug, name: detail.name })}
                    style={[styles.cardFooterLink, { borderTopColor: colors.border }]}>
                    <AppText variant="label" color={colors.link} weight="600">
                      View the full menu
                    </AppText>
                    <ChevronRight size={16} color={colors.link} strokeWidth={2.4} />
                  </Pressable>
                </>
              )}
            </Card>
          </View>
        ) : null}

        {/* Reviews preview */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <AppText variant="h3">Reviews</AppText>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() =>
                navigation.navigate('RestaurantReviews', { restaurantId: branchId, name: detail.name })
              }
              testID="detail-reviews-link"
              style={styles.linkRow}>
              <AppText variant="label" color={colors.link} weight="600">
                See all
              </AppText>
              <ChevronRight size={16} color={colors.link} strokeWidth={2.4} />
            </Pressable>
          </View>

          {reviewsQuery.isPending ? (
            <View style={styles.skeletonStack}>
              <Skeleton width="100%" height={104} borderRadius={radius.lg} />
              <Skeleton width="100%" height={104} borderRadius={radius.lg} />
            </View>
          ) : reviewsQuery.isError ? (
            <Card>
              <View style={styles.inlineMessage}>
                <AppText variant="body" color={colors.mutedForeground}>
                  We couldn&apos;t load reviews right now.
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => {
                    void reviewsQuery.refetch();
                  }}>
                  <AppText variant="label" color={colors.link} weight="600">
                    Try again
                  </AppText>
                </Pressable>
              </View>
            </Card>
          ) : reviewItems.length === 0 ? (
            <Card>
              <AppText variant="body" color={colors.mutedForeground}>
                No reviews yet.
              </AppText>
            </Card>
          ) : (
            <View style={styles.reviewList}>
              {reviewItems.map(review => (
                <ReviewCard key={review._id} review={review} />
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  navigation.navigate('RestaurantReviews', { restaurantId: branchId, name: detail.name })
                }
                style={styles.allReviewsButton}>
                <AppText variant="label" color={colors.link} weight="600">
                  {totalReviews > reviewItems.length
                    ? `Read all ${totalReviews} reviews`
                    : 'Open reviews'}
                </AppText>
              </Pressable>
            </View>
          )}
        </View>

        {/* Good to know */}
        <View style={styles.section}>
          <AppText variant="h3">Good to know</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Opening hours, guest limits and booking policies"
            onPress={() =>
              navigation.navigate('RestaurantInfo', { slug, branchId, name: detail.name })
            }
            testID="detail-good-to-know"
            style={({ pressed }) => [
              styles.goodToKnow,
              { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.9 : 1 },
            ]}>
            <InfoRow icon={Clock} label="Today's hours" value={todayHours ?? 'Hours not listed'} />
            <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />
            <InfoRow icon={Users} label="Guests per booking" value={guestsValue} />
            <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />
            <InfoRow icon={CalendarDays} label="Advance booking" value={advanceValue} />
            {cancellationValue ? (
              <>
                <View style={[styles.rowDivider, { backgroundColor: colors.border }]} />
                <InfoRow icon={Info} label="Cancellation" value={cancellationValue} />
              </>
            ) : null}
            <View style={[styles.goodToKnowFooter, { borderTopColor: colors.border }]}>
              <AppText variant="label" color={colors.link} weight="600">
                Hours &amp; policies
              </AppText>
              <ChevronRight size={16} color={colors.link} strokeWidth={2.4} />
            </View>
          </Pressable>
        </View>
      </ScrollView>

      {/* Floating top bar */}
      <View style={[styles.overlayBar, { top: overlayTop }]} pointerEvents="box-none">
        <BackButton
          variant="glass"
          accessibilityLabel="Go back"
          onPress={handleBack}
          testID="detail-back"
        />
        <View style={styles.overlayActions}>
          <IconButton
            icon={Share2}
            accessibilityLabel={`Share ${detail.name}`}
            onPress={() => {
              void handleShare();
            }}
            variant="glass"
            testID="detail-share"
          />
          <IconButton
            icon={Heart}
            accessibilityLabel={favorite ? `Remove ${detail.name} from favorites` : `Add ${detail.name} to favorites`}
            onPress={() => {
              void toggleFavorite(branchId);
            }}
            variant="glass"
            color={favorite ? colors.primary : colors.foreground}
            fill={favorite ? colors.primary : colors.transparent}
            testID="detail-favorite"
          />
        </View>
      </View>

      {/* Sticky booking bar */}
      <View
        style={[
          styles.stickyBar,
          shadows.elevated,
          {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, spacing[3]),
          },
        ]}>
        {costLabel ? (
          <View style={styles.stickyPrice}>
            <AppText variant="caption" color={colors.mutedForeground}>
              Cost for two
            </AppText>
            <AppText variant="title" color={colors.foreground} numberOfLines={1}>
              {formatCurrency(detail.costForTwo)}
            </AppText>
          </View>
        ) : null}
        <Button
          title="Book a table"
          size="lg"
          onPress={() =>
            navigation.navigate('BookTable', {
              slug,
              branchId,
              name: detail.name,
            })
          }
          testID="detail-book"
          style={styles.bookButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flexText: {
    flex: 1,
  },
  heroImage: {
    width: '100%',
    height: '100%',
    borderRadius: 0,
  },
  heroFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
  },
  counter: {
    position: 'absolute',
    bottom: spacing[4],
    right: spacing[4],
    borderRadius: radius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: 4,
  },
  heroScrimBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 48,
    backgroundColor: 'rgba(15, 23, 41, 0.18)',
  },
  overlayBar: {
    position: 'absolute',
    left: spacing[4],
    right: spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  overlayActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  loadingBody: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[5],
    gap: spacing[3],
  },
  loadingTiles: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing[2],
  },
  errorTop: {
    paddingHorizontal: spacing[4],
  },
  errorBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[5],
    gap: spacing[3],
  },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorAction: {
    marginTop: spacing[2],
  },
  errorCard: {
    width: '100%',
  },
  headerBlock: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
    gap: spacing[1] + 2,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[1],
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1] + 2,
    marginTop: 2,
  },
  tilesRow: {
    flexDirection: 'row',
    gap: spacing[2] + 2,
    paddingHorizontal: spacing[5],
    marginTop: spacing[5],
  },
  tile: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[2],
    alignItems: 'center',
    gap: spacing[1],
  },
  tileIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  section: {
    paddingHorizontal: spacing[5],
    marginTop: spacing[6],
    gap: spacing[3],
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  textLink: {
    alignSelf: 'flex-start',
  },
  locationCard: {
    gap: spacing[3],
  },
  addressBlock: {
    gap: 2,
  },
  listCard: {
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[4],
  },
  skeletonStack: {
    gap: spacing[3],
    paddingVertical: spacing[2],
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[1],
  },
  foodDot: {
    width: 15,
    height: 15,
    borderRadius: 3,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodDotInner: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  inlineMessage: {
    gap: spacing[1],
    alignItems: 'flex-start',
    paddingVertical: spacing[1],
  },
  cardFooterLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing[2],
    paddingTop: spacing[3],
    paddingBottom: spacing[1],
  },
  reviewList: {
    gap: spacing[3],
  },
  allReviewsButton: {
    alignSelf: 'center',
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
  },
  goodToKnow: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingVertical: spacing[3],
  },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: {
    flex: 1,
    gap: 1,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
  },
  goodToKnowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing[3],
  },
  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
  },
  stickyPrice: {
    gap: 0,
  },
  bookButton: {
    flex: 1,
  },
});
