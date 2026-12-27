import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { useTheme } from '@/theme';

export interface StarRatingProps {
  rating: number;
  size?: number;
  /** Number of stars to draw (default 5). */
  count?: number;
}

/** Read-only star row. Rounds to the nearest whole star for simplicity. */
export function StarRating({ rating, size = 16, count = 5 }: StarRatingProps) {
  const { colors } = useTheme();
  const filled = Math.max(0, Math.min(count, Math.round(rating)));
  return (
    <View style={styles.row} accessibilityLabel={`${rating} out of ${count} stars`}>
      {Array.from({ length: count }).map((_, index) => {
        const active = index < filled;
        return (
          <Star
            key={index}
            size={size}
            color={active ? colors.star : colors.border}
            fill={active ? colors.star : colors.transparent}
            strokeWidth={1.8}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
});
