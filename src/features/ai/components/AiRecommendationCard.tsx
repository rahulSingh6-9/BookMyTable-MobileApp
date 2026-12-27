import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowUpRight, CalendarCheck, MapPin, Sparkles, Star } from 'lucide-react-native';
import { radius, shadows, spacing, useTheme } from '@/theme';
import { formatCostForTwo, formatRating, joinCuisines } from '@/utils/format';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { RemoteImage } from '@/components/ui/RemoteImage';
import { resolveRecommendationTarget, type AiRecommendation } from '../types';

export interface AiRecommendationCardProps {
  recommendation: AiRecommendation;
  onViewDetails: (params: { slug: string; branchId?: string; name: string }) => void;
  onBookTable?: (params: { slug: string; branchId: string; name: string }) => void;
  testID?: string;
}

/**
 * Compact native restaurant recommendation card rendered inside AI assistant
 * messages. Only displays fields returned by the backend — never fabricates
 * missing images, ratings, prices or locations.
 */
export function AiRecommendationCard({
  recommendation,
  onViewDetails,
  onBookTable,
  testID = 'ai-recommendation-card',
}: AiRecommendationCardProps) {
  const { colors } = useTheme();
  const name = recommendation.name?.trim() || 'Restaurant';
  const cuisines = joinCuisines(recommendation.cuisines, 3);
  const ratingVal = Number(recommendation.average_rating ?? 0);
  const hasRating = Number.isFinite(ratingVal) && ratingVal > 0;
  const reviewsVal = Number(recommendation.total_reviews ?? 0);
  const hasReviews = Number.isFinite(reviewsVal) && reviewsVal > 0;
  const costLabel = formatCostForTwo(recommendation.cost_for_two);
  const locality = [recommendation.area, recommendation.city].filter(Boolean).join(', ');
  const reason = recommendation.reason?.trim() || null;
  const matched = Array.isArray(recommendation.matched_preferences)
    ? recommendation.matched_preferences.filter(p => typeof p === 'string' && p.trim()).slice(0, 4)
    : [];

  const target = resolveRecommendationTarget(recommendation);
  const canNavigate = Boolean(target.slug);
  const canBook =
    Boolean(onBookTable) &&
    recommendation.reservation_enabled !== false &&
    Boolean(target.slug && target.branchId);

  const handleViewDetails = () => {
    if (!target.slug) {
      return;
    }
    onViewDetails({ slug: target.slug, branchId: target.branchId, name });
  };

  const handleBook = () => {
    if (!onBookTable || !target.slug || !target.branchId) {
      return;
    }
    onBookTable({ slug: target.slug, branchId: target.branchId, name });
  };

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        shadows.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}>
      <Pressable
        accessibilityRole={canNavigate ? 'button' : 'none'}
        accessibilityLabel={`View details for ${name}`}
        disabled={!canNavigate}
        onPress={handleViewDetails}
        style={styles.topRow}>
        <RemoteImage
          uri={recommendation.image}
          style={styles.image}
          accessibilityLabel={name}
          fallbackIconSize={24}
        />
        <View style={styles.info}>
          <View style={styles.titleRow}>
            <AppText variant="title" numberOfLines={1} style={styles.flex}>
              {name}
            </AppText>
            {hasRating ? (
              <View style={[styles.ratingPill, { backgroundColor: colors.success }]}>
                <Star size={11} color={colors.white} fill={colors.white} strokeWidth={0} />
                <AppText variant="caption" weight="700" color={colors.white} style={styles.ratingText}>
                  {formatRating(ratingVal)}
                </AppText>
              </View>
            ) : null}
          </View>

          {cuisines ? (
            <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
              {cuisines}
            </AppText>
          ) : null}

          <View style={styles.metaRow}>
            {locality ? (
              <View style={styles.inlineMeta}>
                <MapPin size={12} color={colors.mutedForeground} strokeWidth={2} />
                <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
                  {locality}
                </AppText>
              </View>
            ) : null}
            {costLabel ? (
              <AppText variant="caption" color={colors.foreground} weight="500">
                {costLabel}
              </AppText>
            ) : null}
            {hasReviews ? (
              <AppText variant="caption" color={colors.mutedForeground}>
                {Math.round(reviewsVal)} {reviewsVal === 1 ? 'review' : 'reviews'}
              </AppText>
            ) : null}
          </View>
        </View>
      </Pressable>

      {reason || matched.length > 0 ? (
        <View style={styles.reasonBlock}>
          {reason ? (
            <View style={[styles.reasonBox, { backgroundColor: colors.primaryTint }]}>
              <Sparkles size={13} color={colors.primary} strokeWidth={2.2} style={styles.sparkle} />
              <AppText variant="caption" color={colors.foreground} style={styles.flex}>
                {reason}
              </AppText>
            </View>
          ) : null}
          {matched.length > 0 ? (
            <View style={styles.tagsWrap}>
              {matched.map((pref, i) => (
                <View
                  key={`${pref}-${i}`}
                  style={[
                    styles.tagPill,
                    { backgroundColor: colors.muted, borderColor: colors.border },
                  ]}>
                  <AppText variant="caption" color={colors.mutedForeground}>
                    {pref}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {canNavigate || canBook ? (
        <View style={[styles.actionsRow, { borderTopColor: colors.border }]}>
          {canNavigate ? (
            <Button
              title="View details"
              variant="outline"
              size="sm"
              icon={ArrowUpRight}
              onPress={handleViewDetails}
              style={styles.flex}
              testID="ai-rec-view-details"
            />
          ) : null}
          {canBook ? (
            <Button
              title="Book a table"
              size="sm"
              icon={CalendarCheck}
              onPress={handleBook}
              style={styles.flex}
              testID="ai-rec-book-table"
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    gap: spacing[3],
    padding: spacing[3],
  },
  image: {
    width: 76,
    height: 76,
    borderRadius: radius.md,
  },
  info: {
    flex: 1,
    gap: 3,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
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
    fontSize: 11,
    lineHeight: 14,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing[2],
    marginTop: 2,
  },
  inlineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    maxWidth: '100%',
  },
  reasonBlock: {
    paddingHorizontal: spacing[3],
    paddingBottom: spacing[3],
    gap: spacing[2],
  },
  reasonBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    borderRadius: radius.md,
    padding: spacing[2] + 2,
  },
  sparkle: {
    marginTop: 2,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[1] + 2,
  },
  tagPill: {
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing[2],
    padding: spacing[2] + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
