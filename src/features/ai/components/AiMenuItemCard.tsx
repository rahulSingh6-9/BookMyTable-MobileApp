import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { UtensilsCrossed } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import type { AiMenuItem } from '../types';

const FOOD_LABELS: Record<string, string> = {
  veg: 'Veg',
  vegan: 'Vegan',
  jain: 'Jain',
  non_veg: 'Non-Veg',
  egg: 'Egg',
};

function formatPrice(value?: number | null): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function AiMenuItemCard({ item }: { item: AiMenuItem }) {
  const { colors } = useTheme();
  const basePrice = formatPrice(item.price);
  const discountedPrice =
    typeof item.discounted_price === 'number' &&
    typeof item.price === 'number' &&
    item.discounted_price < item.price
      ? formatPrice(item.discounted_price)
      : null;
  const foodLabel = item.food_type ? FOOD_LABELS[item.food_type.toLowerCase()] : undefined;

  return (
    <View
      testID="ai-menu-item-card"
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}>
      <View style={[styles.thumb, { backgroundColor: colors.muted }]}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.image} resizeMode="cover" />
        ) : (
          <UtensilsCrossed size={20} color={colors.mutedForeground} />
        )}
      </View>
      <View style={styles.body}>
        <View style={styles.topRow}>
          <View style={styles.titleWrap}>
            <AppText variant="label" color={colors.foreground} numberOfLines={1}>
              {item.name}
            </AppText>
            {item.category ? (
              <AppText variant="caption" color={colors.mutedForeground} numberOfLines={1}>
                {item.category}
              </AppText>
            ) : null}
          </View>
          <View style={styles.priceWrap}>
            {discountedPrice ? (
              <>
                <AppText variant="label" color={colors.foreground}>
                  {discountedPrice}
                </AppText>
                {basePrice ? (
                  <AppText variant="caption" color={colors.mutedForeground} style={styles.strike}>
                    {basePrice}
                  </AppText>
                ) : null}
              </>
            ) : basePrice ? (
              <AppText variant="label" color={colors.foreground}>
                {basePrice}
              </AppText>
            ) : null}
          </View>
        </View>
        {item.description ? (
          <AppText variant="caption" color={colors.mutedForeground} numberOfLines={2}>
            {item.description}
          </AppText>
        ) : null}
        <View style={styles.badges}>
          {foodLabel ? (
            <View style={[styles.badge, { backgroundColor: colors.muted }]}>
              <AppText variant="caption" color={colors.foreground}>
                {foodLabel}
              </AppText>
            </View>
          ) : null}
          <View style={[styles.badge, { backgroundColor: colors.muted }]}>
            <AppText variant="caption" color={colors.foreground}>
              {item.is_available === false ? 'Unavailable' : 'Available'}
            </AppText>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing[3],
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing[3],
  },
  thumb: {
    width: 60,
    height: 60,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: { width: '100%', height: '100%' },
  body: { flex: 1, gap: 4 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing[2] },
  titleWrap: { flex: 1 },
  priceWrap: { alignItems: 'flex-end' },
  strike: { textDecorationLine: 'line-through' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] + 2, marginTop: 2 },
  badge: {
    borderRadius: radius.full,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
  },
});
