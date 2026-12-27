import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BadgeCheck, Star } from 'lucide-react-native';
import type { Review } from '@/api/types';
import { formatIsoDate } from '@/utils/dates';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Avatar } from '@/components/ui/Avatar';

export interface ReviewCardProps {
  review: Review;
}

/** Single review with author initials, rating and optional sub-ratings. */
export function ReviewCard({ review }: ReviewCardProps) {
  const { colors } = useTheme();
  const author = review.userDisplayName?.trim() || 'BookMyTable diner';
  const dateLabel = formatIsoDate(review.createdAt, 'd MMM yyyy');
  const text = review.review?.trim();
  const subRatings: Array<{ label: string; value?: number }> = [
    { label: 'Food', value: review.ratings?.food },
    { label: 'Ambience', value: review.ratings?.ambience },
    { label: 'Service', value: review.ratings?.service },
  ].filter(item => typeof item.value === 'number' && item.value > 0);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.headerRow}>
        <Avatar name={author} size={36} />
        <View style={styles.authorBlock}>
          <AppText variant="bodyMedium" numberOfLines={1}>
            {author}
          </AppText>
          <View style={styles.metaRow}>
            {dateLabel ? (
              <AppText variant="caption" color={colors.mutedForeground}>
                {dateLabel}
              </AppText>
            ) : null}
            {review.verifiedDiner ? (
              <View style={styles.verified}>
                <BadgeCheck size={13} color={colors.successText} strokeWidth={2.2} />
                <AppText variant="caption" color={colors.successText} weight="600">
                  Verified diner
                </AppText>
              </View>
            ) : null}
          </View>
        </View>
        <View style={[styles.ratingPill, { backgroundColor: colors.success }]}>
          <Star size={12} color={colors.white} fill={colors.white} strokeWidth={0} />
          <AppText variant="caption" weight="700" color={colors.white}>
            {Number(review.overallRating ?? 0).toFixed(1)}
          </AppText>
        </View>
      </View>

      {text ? (
        <AppText variant="body" color={colors.foreground}>
          {text}
        </AppText>
      ) : (
        <AppText variant="body" color={colors.mutedForeground}>
          This diner left a rating without a written review.
        </AppText>
      )}

      {subRatings.length > 0 ? (
        <View style={styles.subRatings}>
          {subRatings.map(item => (
            <View key={item.label} style={[styles.subRating, { backgroundColor: colors.muted }]}>
              <AppText variant="caption" color={colors.mutedForeground}>
                {item.label}
              </AppText>
              <AppText variant="caption" weight="700" color={colors.foreground}>
                {Number(item.value).toFixed(1)}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing[4],
    gap: spacing[3],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  authorBlock: {
    flex: 1,
    gap: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  verified: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: radius.sm,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  subRatings: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  subRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: 3,
  },
});
