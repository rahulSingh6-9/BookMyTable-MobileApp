import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { CalendarCheck, Clock, Users } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import type { AiAvailabilityPayload } from '../types';

export function AiAvailabilityCard({
  availability,
  onBookTable,
}: {
  availability: AiAvailabilityPayload;
  onBookTable?: (params: { slug: string; branchId: string; name: string }) => void;
}) {
  const { colors } = useTheme();
  const slots = Array.isArray(availability.matched_slots) ? availability.matched_slots : [];
  const canBook =
    Boolean(onBookTable) &&
    Boolean(availability.restaurant_slug || availability.restaurant_id);

  return (
    <View
      testID="ai-availability-card"
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}>
      <View style={styles.header}>
        <View style={styles.titleWrap}>
          <AppText variant="label" color={colors.foreground} numberOfLines={1}>
            {availability.restaurant_name || 'Restaurant'} — Availability
          </AppText>
          <View style={styles.metaRow}>
            {availability.date ? (
              <View style={styles.metaItem}>
                <CalendarCheck size={12} color={colors.mutedForeground} />
                <AppText variant="caption" color={colors.mutedForeground}>
                  {availability.date}
                </AppText>
              </View>
            ) : null}
            {typeof availability.guests === 'number' ? (
              <View style={styles.metaItem}>
                <Users size={12} color={colors.mutedForeground} />
                <AppText variant="caption" color={colors.mutedForeground}>
                  {availability.guests} guest{availability.guests === 1 ? '' : 's'}
                </AppText>
              </View>
            ) : null}
            {availability.preferred_time ? (
              <View style={styles.metaItem}>
                <Clock size={12} color={colors.mutedForeground} />
                <AppText variant="caption" color={colors.mutedForeground}>
                  {availability.preferred_time}
                </AppText>
              </View>
            ) : null}
          </View>
        </View>
        <View
          style={[
            styles.statusPill,
            { backgroundColor: availability.available ? '#ECFDF5' : '#FEF2F2' },
          ]}>
          <AppText
            variant="caption"
            weight="600"
            color={availability.available ? '#047857' : '#B91C1C'}>
            {availability.available ? 'Available' : 'No slots'}
          </AppText>
        </View>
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

      {canBook ? (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            onBookTable?.({
              slug: availability.restaurant_slug || availability.restaurant_id || '',
              branchId: availability.restaurant_id || availability.restaurant_slug || '',
              name: availability.restaurant_name || 'Restaurant',
            })
          }
          style={[styles.bookBtn, { backgroundColor: colors.primary }]}>
          <CalendarCheck size={14} color={colors.primaryForeground} strokeWidth={2.2} />
          <AppText variant="caption" weight="600" color={colors.primaryForeground}>
            Book a table
          </AppText>
        </Pressable>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing[2],
  },
  titleWrap: { flex: 1, gap: 4 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statusPill: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
  },
  slotsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] + 2 },
  slotChip: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[2],
    paddingVertical: 3,
  },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1] + 2,
    borderRadius: radius.md,
    paddingVertical: spacing[2],
    marginTop: 2,
  },
});
