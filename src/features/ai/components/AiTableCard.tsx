import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Users } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import type { AiTableItem } from '../types';

const TYPE_LABELS: Record<string, string> = {
  indoor_dining: 'Indoor Dining',
  outdoor_dining: 'Outdoor Dining',
  rooftop_dining: 'Rooftop Dining',
  private_room: 'Private Room',
};

function formatPrice(value?: number | null): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function AiTableCard({ table }: { table: AiTableItem }) {
  const { colors } = useTheme();
  const title = table.display_name || table.name || 'Table';
  const typeLabel = table.type ? TYPE_LABELS[table.type] || table.type : undefined;
  const priceLabel = formatPrice(table.price);
  const minSpendLabel = formatPrice(table.minimum_spend);
  const slots = Array.isArray(table.available_slots) ? table.available_slots.slice(0, 4) : [];

  return (
    <View
      testID="ai-table-card"
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}>
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <AppText variant="label" color={colors.foreground} numberOfLines={1}>
            {title}
          </AppText>
          <View style={styles.metaRow}>
            {typeLabel ? (
              <AppText variant="caption" color={colors.mutedForeground}>
                {typeLabel}
              </AppText>
            ) : null}
            {typeof table.capacity === 'number' && table.capacity > 0 ? (
              <View style={styles.capRow}>
                <Users size={12} color={colors.mutedForeground} />
                <AppText variant="caption" color={colors.mutedForeground}>
                  {table.capacity} guests
                </AppText>
              </View>
            ) : null}
          </View>
        </View>
        <View style={styles.priceWrap}>
          <AppText variant="label" color={priceLabel ? colors.foreground : colors.mutedForeground}>
            {priceLabel || 'Price not set'}
          </AppText>
          {priceLabel ? (
            <AppText variant="caption" color={colors.mutedForeground}>
              table price
            </AppText>
          ) : null}
        </View>
      </View>

      <View style={styles.badges}>
        <View style={[styles.badge, { backgroundColor: colors.muted }]}>
          <AppText variant="caption" color={colors.foreground}>
            {table.is_available === false ? 'Unavailable' : 'Available'}
          </AppText>
        </View>
        {minSpendLabel ? (
          <View style={[styles.badge, { backgroundColor: colors.muted }]}>
            <AppText variant="caption" color={colors.foreground}>
              Min spend: {minSpendLabel}
            </AppText>
          </View>
        ) : null}
        {table.requires_deposit ? (
          <View style={[styles.badge, { backgroundColor: colors.warningBg }]}>
            <AppText variant="caption" color={colors.warningText}>
              Deposit required
            </AppText>
          </View>
        ) : null}
      </View>

      {slots.length > 0 ? (
        <View style={styles.slotsRow}>
          {slots.map(slot => (
            <View
              key={slot}
              style={[
                styles.slotChip,
                { backgroundColor: colors.primaryTint, borderColor: colors.border },
              ]}>
              <AppText variant="caption" color={colors.link} weight="600">
                {slot}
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
    padding: spacing[3],
    gap: spacing[2],
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing[2] },
  titleWrap: { flex: 1, gap: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] },
  capRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  priceWrap: { alignItems: 'flex-end' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] + 2 },
  badge: {
    borderRadius: radius.full,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
  },
  slotsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] + 2 },
  slotChip: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
  },
});
