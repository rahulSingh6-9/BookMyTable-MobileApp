import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { MessageSquare } from 'lucide-react-native';
import { getRestaurantReviews, REVIEWS_PAGE_SIZE } from '@/api/reviews.api';
import { qk } from '@/api/queryKeys';
import type { RatingBreakdown, RestaurantReviewsData, Review, ReviewSort } from '@/api/types';
import { radius, spacing, useTheme } from '@/theme';
import { formatRating, pluralize } from '@/utils/format';
import type { RestaurantStackParamList } from '@/navigation/types';
import { Screen } from '@/components/layout/Screen';
import { ScreenHeader } from '@/components/layout/ScreenHeader';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { StarRating } from '@/components/ui/StarRating';
import { ReviewCard } from '../components/ReviewCard';

type Props = NativeStackScreenProps<RestaurantStackParamList, 'RestaurantReviews'>;

const SORT_OPTIONS: Array<{ label: string; value: ReviewSort }> = [
  { label: 'Newest', value: 'newest' },
  { label: 'Highest', value: 'highest' },
  { label: 'Lowest', value: 'lowest' },
];

function clampPercent(value: number): `${number}%` {
  const clamped = Math.max(0, Math.min(100, value));
  return `${clamped}%`;
}

function BreakdownBar({ label, value }: { label: string; value?: number }) {
  const { colors } = useTheme();
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  const width = clampPercent((value / 5) * 100);
  return (
    <View style={styles.breakdownRow}>
      <AppText variant="caption" color={colors.mutedForeground} style={styles.breakdownLabel}>
        {label}
      </AppText>
      <View style={[styles.breakdownTrack, { backgroundColor: colors.muted }]}>
        <View style={[styles.breakdownFill, { width, backgroundColor: colors.primary }]} />
      </View>
      <AppText variant="caption" weight="700" color={colors.foreground} style={styles.breakdownValue}>
        {formatRating(value)}
      </AppText>
    </View>
  );
}

function RatingSummary({
  data,
  fallbackTotal,
}: {
  data: RestaurantReviewsData;
  fallbackTotal: number;
}) {
  const { colors } = useTheme();
  const rating = Number(data.averageRating ?? 0) || 0;
  const total = Number(data.totalReviews ?? fallbackTotal ?? 0) || 0;
  const breakdown: RatingBreakdown = data.ratingBreakdown ?? {};
  const hasBreakdown = [breakdown.food, breakdown.ambience, breakdown.service].some(
    value => typeof value === 'number' && value > 0,
  );

  return (
    <Card padded style={styles.summaryCard}>
      <View style={styles.summaryTop}>
        <View style={styles.summaryScore}>
          <AppText variant="displayHero" serif>
            {formatRating(rating)}
          </AppText>
          <StarRating rating={rating} size={17} />
          <AppText variant="caption" color={colors.mutedForeground}>
            {total} {pluralize(total, 'review')}
          </AppText>
        </View>
        {hasBreakdown ? (
          <View style={styles.breakdownBlock}>
            <BreakdownBar label="Food" value={breakdown.food} />
            <BreakdownBar label="Ambience" value={breakdown.ambience} />
            <BreakdownBar label="Service" value={breakdown.service} />
          </View>
        ) : (
          <AppText variant="caption" color={colors.mutedForeground} style={styles.summaryNote}>
            Ratings come from diners who visited this restaurant. Detailed category scores
            aren&apos;t available yet.
          </AppText>
        )}
      </View>
    </Card>
  );
}

export function RestaurantReviewsScreen({ navigation, route }: Props) {
  const { restaurantId, name } = route.params;
  const { colors } = useTheme();
  const [sort, setSort] = useState<ReviewSort>('newest');

  const reviewsQuery = useInfiniteQuery({
    queryKey: qk.restaurantReviews(restaurantId, sort, REVIEWS_PAGE_SIZE),
    queryFn: ({ pageParam }) =>
      getRestaurantReviews(restaurantId, {
        page: pageParam,
        limit: REVIEWS_PAGE_SIZE,
        sort,
      }),
    initialPageParam: 1,
    getNextPageParam: lastPage =>
      lastPage.pagination.hasMore &&
      (lastPage.pagination.totalPages === 0 ||
        lastPage.pagination.page < lastPage.pagination.totalPages)
        ? lastPage.pagination.page + 1
        : undefined,
    staleTime: 60_000,
  });

  const reviews = useMemo<Review[]>(
    () => reviewsQuery.data?.pages.flatMap(page => page.reviews) ?? [],
    [reviewsQuery.data],
  );
  const firstPage = reviewsQuery.data?.pages[0];

  const listHeader = firstPage ? (
    <View style={styles.listHeader}>
      <RatingSummary data={firstPage} fallbackTotal={reviews.length} />
    </View>
  ) : undefined;

  const listFooter = (
    <View style={styles.footer}>
      {reviewsQuery.isFetchingNextPage ? (
        <ActivityIndicator color={colors.primary} />
      ) : reviewsQuery.isFetchNextPageError ? (
        <View style={styles.nextPageError}>
          <AppText variant="caption" color={colors.mutedForeground} align="center">
            We couldn&apos;t load more reviews.
          </AppText>
          <Button
            title="Try again"
            variant="outline"
            size="sm"
            fullWidth={false}
            onPress={() => {
              void reviewsQuery.fetchNextPage();
            }}
          />
        </View>
      ) : reviewsQuery.hasNextPage ? (
        <Button
          title="Load more reviews"
          variant="outline"
          size="sm"
          fullWidth={false}
          onPress={() => {
            void reviewsQuery.fetchNextPage();
          }}
          testID="reviews-load-more"
        />
      ) : reviews.length > 0 ? (
        <AppText variant="caption" color={colors.mutedForeground} align="center">
          You&apos;ve reached the end of the reviews.
        </AppText>
      ) : null}
    </View>
  );

  let body: React.ReactNode;
  if (reviewsQuery.isPending) {
    body = (
      <View style={styles.loadingBody} testID="reviews-loading">
        <Skeleton width="100%" height={112} borderRadius={radius.lg} />
        {[0, 1, 2, 4].map(index => (
          <Skeleton key={index} width="100%" height={124} borderRadius={radius.lg} />
        ))}
      </View>
    );
  } else if (reviewsQuery.isError) {
    body = (
      <View style={styles.stateWrap} testID="reviews-error">
        <ErrorState
          error={reviewsQuery.error}
          title="Couldn't load reviews"
          onRetry={() => {
            void reviewsQuery.refetch();
          }}
        />
      </View>
    );
  } else if (reviews.length === 0) {
    body = (
      <View style={styles.stateWrap} testID="reviews-empty">
        <EmptyState
          icon={MessageSquare}
          title="No reviews yet"
          message={`${name} hasn't received any reviews so far. Check back after your next visit.`}
        />
      </View>
    );
  } else {
    body = (
      <FlatList
        testID="reviews-list"
        data={reviews}
        keyExtractor={item => item._id}
        renderItem={({ item }) => (
          <View style={styles.reviewWrap}>
            <ReviewCard review={item} />
          </View>
        )}
        ListHeaderComponent={listHeader}
        ListFooterComponent={listFooter}
        onEndReached={() => {
          if (reviewsQuery.hasNextPage && !reviewsQuery.isFetchingNextPage) {
            void reviewsQuery.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
      />
    );
  }

  return (
    <Screen testID="restaurant-reviews-screen">
      <ScreenHeader title="Reviews" subtitle={name} onBack={() => navigation.goBack()} />
      <View style={styles.sortWrap}>
        <SegmentedControl<ReviewSort>
          options={SORT_OPTIONS}
          value={sort}
          onChange={setSort}
          testID="reviews-sort"
        />
      </View>
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sortWrap: {
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
  },
  listContent: {
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[8],
  },
  listHeader: {
    paddingBottom: spacing[4],
  },
  summaryCard: {
    padding: spacing[5],
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
  },
  summaryScore: {
    alignItems: 'center',
    gap: spacing[1],
    minWidth: 96,
  },
  summaryNote: {
    flex: 1,
  },
  breakdownBlock: {
    flex: 1,
    gap: spacing[2],
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  breakdownLabel: {
    width: 62,
  },
  breakdownTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  breakdownFill: {
    height: '100%',
    borderRadius: 3,
  },
  breakdownValue: {
    width: 28,
    textAlign: 'right',
  },
  reviewWrap: {
    paddingBottom: spacing[3],
  },
  footer: {
    alignItems: 'center',
    paddingVertical: spacing[5],
    gap: spacing[2],
  },
  nextPageError: {
    alignItems: 'center',
    gap: spacing[2],
  },
  loadingBody: {
    paddingHorizontal: spacing[5],
    gap: spacing[3],
  },
  stateWrap: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
  },
});
