import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Heart, MapPin, Star } from 'lucide-react-native';
import type { DiscoveryRestaurant, FavoriteCard, NearbyRestaurant } from '@/api/types';
import { radius, shadows, spacing, useTheme } from '@/theme';
import { formatDistance, formatRating, joinCuisines } from '@/utils/format';
import { AppText } from '@/components/ui/AppText';
import { RemoteImage } from '@/components/ui/RemoteImage';

export type RestaurantCardData = DiscoveryRestaurant | NearbyRestaurant | FavoriteCard;

export interface RestaurantCardProps {
  restaurant: RestaurantCardData;
  variant?: 'vertical' | 'horizontal';
  onPress: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  width?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface CardModel {
  name: string;
  image: string | null;
  cuisines: string[];
  area: string;
  rating: number;
  reviews: number;
  costForTwo?: number;
  distanceMeters?: number;
}

function toModel(input: RestaurantCardData): CardModel {
  const discovery = input as Partial<DiscoveryRestaurant & NearbyRestaurant>;
  const favorite = input as Partial<FavoriteCard>;
  const image =
    favorite.coverImage ??
    discovery.coverImage ??
    (Array.isArray(discovery.images) ? discovery.images[0] : undefined) ??
    discovery.logo ??
    null;
  return {
    name: input.name ?? 'Restaurant',
    image: image || null,
    cuisines: Array.isArray(input.cuisines) ? input.cuisines : [],
    area: [input.area, input.city].filter(Boolean).join(', '),
    rating: Number(input.averageRating ?? 0) || 0,
    reviews: Number(input.totalReviews ?? 0) || 0,
    costForTwo: input.costForTwo,
    distanceMeters: discovery.distanceMeters ?? discovery.distance,
  };
}

function RatingPill({ rating }: { rating: number }) {
  const { colors } = useTheme();
  if (rating <= 0) {
    return (
      <View style={[styles.ratingPill, { backgroundColor: colors.muted }]}>
        <AppText variant="caption" weight="700" color={colors.mutedForeground} style={styles.ratingText}>
          New
        </AppText>
      </View>
    );
  }
  return (
    <View style={[styles.ratingPill, { backgroundColor: colors.success }]}>
      <Star size={12} color={colors.white} fill={colors.white} strokeWidth={0} />
      <AppText variant="caption" weight="700" color={colors.white} style={styles.ratingText}>
        {formatRating(rating)}
      </AppText>
    </View>
  );
}

function MetaRow({ model, compact = false }: { model: CardModel; compact?: boolean }) {
  const { colors } = useTheme();
  const cost = model.costForTwo && model.costForTwo > 0 ? `₹${Math.round(model.costForTwo)} for two` : '';
  const secondary = [model.area, formatDistance(model.distanceMeters)].filter(Boolean).join(' · ');
  return (
    <View style={styles.metaBlock}>
      <View style={styles.metaRow}>
        <RatingPill rating={model.rating} />
        {model.reviews > 0 ? (
          <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
            {model.reviews} {model.reviews === 1 ? 'review' : 'reviews'}
          </AppText>
        ) : null}
        {cost ? (
          <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
            • {cost}
          </AppText>
        ) : null}
      </View>
      {secondary && !compact ? (
        <View style={styles.metaRow}>
          <MapPin size={13} color={colors.mutedForeground} strokeWidth={2} />
          <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1} style={styles.flexText}>
            {secondary}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Restaurant summary card used in home rails, search results and the nearby
 * list. Prices/ratings come straight from the server; the "Top rated" badge is
 * a display-only heuristic (rating ≥ 4.5 with at least 20 reviews).
 */
export function RestaurantCard({
  restaurant,
  variant = 'vertical',
  onPress,
  isFavorite = false,
  onToggleFavorite,
  width = 272,
  style,
  testID,
}: RestaurantCardProps) {
  const { colors } = useTheme();
  const model = toModel(restaurant);
  const topRated = model.rating >= 4.5 && model.reviews >= 20;
  const cuisineLabel = joinCuisines(model.cuisines, 2);

  const favoriteButton = (inline: boolean) =>
    onToggleFavorite ? (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isFavorite ? `Remove ${model.name} from favorites` : `Add ${model.name} to favorites`}
        accessibilityState={{ selected: isFavorite }}
        onPress={onToggleFavorite}
        hitSlop={8}
        style={[
          inline ? styles.heartInline : styles.heart,
          { backgroundColor: colors.glassBg, borderColor: colors.glassBorder },
        ]}>
        <Heart
          size={18}
          color={isFavorite ? colors.primary : colors.foreground}
          fill={isFavorite ? colors.primary : colors.transparent}
          strokeWidth={2.2}
        />
      </Pressable>
    ) : null;

  if (variant === 'horizontal') {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${model.name}${model.area ? `, ${model.area}` : ''}`}
        onPress={onPress}
        style={({ pressed }) => [
          styles.horizontal,
          shadows.card,
          { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.9 : 1 },
          style,
        ]}>
        <View style={styles.horizontalImageWrap}>
          <RemoteImage uri={model.image} style={styles.horizontalImage} accessibilityLabel={model.name} />
          {topRated ? (
            <View style={[styles.topRated, { backgroundColor: colors.primary }]}>
              <AppText variant="overline" color={colors.primaryForeground} style={styles.topRatedText}>
                Top rated
              </AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.horizontalBody}>
          <View style={styles.titleRow}>
            <AppText variant="title" numberOfLines={1} style={styles.flexText}>
              {model.name}
            </AppText>
            {favoriteButton(true)}
          </View>
          {cuisineLabel ? (
            <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
              {cuisineLabel}
            </AppText>
          ) : null}
          <MetaRow model={model} />
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${model.name}${model.area ? `, ${model.area}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.vertical,
        shadows.card,
        { width, backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.92 : 1 },
        style,
      ]}>
      <View style={styles.imageWrap}>
        <RemoteImage uri={model.image} style={styles.image} accessibilityLabel={model.name} />
        {topRated ? (
          <View style={[styles.topRated, { backgroundColor: colors.primary }]}>
            <AppText variant="overline" color={colors.primaryForeground} style={styles.topRatedText}>
              Top rated
            </AppText>
          </View>
        ) : null}
        {favoriteButton(false)}
      </View>
      <View style={styles.body}>
        <AppText variant="title" numberOfLines={1}>
          {model.name}
        </AppText>
        {cuisineLabel ? (
          <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
            {cuisineLabel}
          </AppText>
        ) : null}
        <MetaRow model={model} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  vertical: {
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  imageWrap: {
    position: 'relative',
  },
  image: {
    width: '100%',
    height: 152,
    borderRadius: 0,
  },
  body: {
    padding: spacing[3],
    gap: spacing[1],
  },
  heart: {
    position: 'absolute',
    top: spacing[2],
    right: spacing[2],
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  heartInline: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  topRated: {
    position: 'absolute',
    top: spacing[2],
    left: spacing[2],
    borderRadius: radius.full,
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: 4,
  },
  topRatedText: {
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.6,
  },
  metaBlock: {
    gap: 4,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  ratingText: {
    fontSize: 12,
    lineHeight: 16,
  },
  horizontal: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    padding: spacing[2] + 2,
    gap: spacing[3],
  },
  horizontalImageWrap: {
    width: 104,
    height: 104,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  horizontalImage: {
    width: '100%',
    height: '100%',
    borderRadius: radius.md,
  },
  horizontalBody: {
    flex: 1,
    paddingVertical: 2,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  flexText: {
    flex: 1,
  },
});
