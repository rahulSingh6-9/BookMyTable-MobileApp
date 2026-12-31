import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Clock } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import type { AiTimingsPayload } from '../types';

export function AiTimingsCard({ timings }: { timings: AiTimingsPayload }) {
  const { colors } = useTheme();
  const days = Array.isArray(timings.days) ? timings.days : [];
  const isOpen = timings.is_open_now;

  return (
    <View
      testID="ai-timings-card"
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Clock size={16} color={colors.primary} strokeWidth={2.2} />
          <View style={styles.titleWrap}>
            <AppText variant="label" color={colors.foreground} numberOfLines={1}>
              {timings.restaurant_name} — Hours
            </AppText>
            {timings.timezone ? (
              <AppText variant="caption" color={colors.mutedForeground}>
                {timings.timezone}
              </AppText>
            ) : null}
          </View>
        </View>
        {typeof isOpen === 'boolean' ? (
          <View
            style={[
              styles.statusPill,
              { backgroundColor: isOpen ? '#ECFDF5' : '#FEF2F2' },
            ]}>
            <AppText
              variant="caption"
              weight="600"
              color={isOpen ? '#047857' : '#B91C1C'}>
              {isOpen ? 'Open now' : 'Closed now'}
            </AppText>
          </View>
        ) : null}
      </View>

      {timings.today_summary ? (
        <View style={[styles.todayBox, { backgroundColor: colors.muted }]}>
          <AppText variant="caption" weight="600" color={colors.foreground}>
            Today ({timings.current_day || 'Today'}): {timings.today_summary}
          </AppText>
        </View>
      ) : null}

      {days.length > 0 ? (
        <View style={styles.list}>
          {days.map(day => {
            const isToday = timings.current_day && day.label === timings.current_day;
            const value = day.is_closed
              ? 'Closed'
              : day.open_time && day.close_time
                ? `${day.open_time} – ${day.close_time}`
                : 'Not specified';
            return (
              <View key={day.day} style={styles.dayRow}>
                <AppText
                  variant="caption"
                  weight={isToday ? '700' : '400'}
                  color={isToday ? colors.foreground : colors.mutedForeground}>
                  {day.label}
                </AppText>
                <AppText
                  variant="caption"
                  weight={isToday ? '700' : '400'}
                  color={isToday ? colors.foreground : colors.mutedForeground}>
                  {value}
                </AppText>
              </View>
            );
          })}
        </View>
      ) : (
        <AppText variant="caption" color={colors.mutedForeground}>
          Operating hours are not listed.
        </AppText>
      )}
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing[2],
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    flex: 1,
  },
  titleWrap: { flex: 1 },
  statusPill: {
    borderRadius: radius.full,
    paddingHorizontal: spacing[2],
    paddingVertical: 2,
  },
  todayBox: {
    borderRadius: radius.md,
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: spacing[1] + 2,
  },
  list: { gap: 4 },
  dayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
});
