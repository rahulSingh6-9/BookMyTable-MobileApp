import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Clock } from 'lucide-react-native';
import type { OpeningHours } from '@/api/types';
import { getOpenStatus } from '@/utils/hours';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';

export interface OpenStatusBadgeProps {
  openingHours?: OpeningHours | null;
  timezone?: string;
  /** Hide the secondary "Closes 11:00 PM" text. */
  compact?: boolean;
}

/** Display-only open/closed hint; availability is always confirmed at booking time. */
export function OpenStatusBadge({ openingHours, timezone, compact = false }: OpenStatusBadgeProps) {
  const { colors } = useTheme();
  const status = getOpenStatus(openingHours, { timezone });
  const tone =
    status.state === 'open'
      ? { bg: colors.successBg, fg: colors.successText }
      : status.state === 'closed'
        ? { bg: colors.destructiveBg, fg: colors.destructiveText }
        : { bg: colors.muted, fg: colors.mutedForeground };

  if (status.state === 'unknown' && compact) {
    return null;
  }

  return (
    <View style={styles.row}>
      <View style={[styles.badge, { backgroundColor: tone.bg }]}>
        <Clock size={13} color={tone.fg} strokeWidth={2.4} />
        <AppText variant="caption" weight="700" color={tone.fg} style={styles.badgeText}>
          {status.label}
        </AppText>
      </View>
      {!compact && status.detail ? (
        <AppText variant="caption" color={colors.mutedForeground}>
          {status.detail}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.full,
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
  },
});
