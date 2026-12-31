import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AlertCircle, CornerDownRight, RotateCcw, Sparkles } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import type { ChatMessageItem } from '../types';
import { AiRecommendationCard } from './AiRecommendationCard';
import { AiMenuItemCard } from './AiMenuItemCard';
import { AiTableCard } from './AiTableCard';
import { AiTimingsCard } from './AiTimingsCard';
import { AiAvailabilityCard } from './AiAvailabilityCard';

export interface ChatMessageBubbleProps {
  message: ChatMessageItem;
  isLatest?: boolean;
  disabled?: boolean;
  onRetry?: (message: ChatMessageItem) => void;
  onSuggestion?: (suggestion: string) => void;
  onViewRestaurant: (params: { slug: string; branchId?: string; name: string }) => void;
  onBookRestaurant: (params: { slug: string; branchId: string; name: string }) => void;
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const hh = date.getHours();
  const mm = String(date.getMinutes()).padStart(2, '0');
  const period = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${mm} ${period}`;
}

export function ChatMessageBubble({
  message,
  isLatest = false,
  disabled = false,
  onRetry,
  onSuggestion,
  onViewRestaurant,
  onBookRestaurant,
}: ChatMessageBubbleProps) {
  const { colors } = useTheme();
  const timeLabel = formatMessageTime(message.createdAt);

  if (message.role === 'user') {
    return (
      <View style={styles.userWrap} testID="ai-user-message">
        <View
          style={[
            styles.userBubble,
            {
              backgroundColor: message.failed ? colors.destructive : colors.primary,
            },
          ]}>
          <AppText variant="body" color={colors.primaryForeground}>
            {message.content}
          </AppText>
        </View>
        <View style={styles.userMeta}>
          {message.failed ? (
            <View style={styles.errorRow}>
              <AlertCircle size={12} color={colors.destructive} strokeWidth={2.2} />
              <AppText variant="caption" color={colors.destructive}>
                {message.errorMessage || 'Not sent'}
              </AppText>
              {onRetry ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  disabled={disabled}
                  onPress={() => onRetry(message)}
                  style={styles.retryBtn}
                  testID="ai-retry-message">
                  <RotateCcw size={12} color={colors.link} strokeWidth={2.2} />
                  <AppText variant="caption" color={colors.link} weight="600">
                    Retry
                  </AppText>
                </Pressable>
              ) : null}
            </View>
          ) : timeLabel ? (
            <AppText variant="caption" color={colors.mutedForeground}>
              {timeLabel}
            </AppText>
          ) : null}
        </View>
      </View>
    );
  }

  const responseType = message.responseType;
  const recommendations = Array.isArray(message.recommendations) ? message.recommendations : [];
  const menuItems = Array.isArray(message.menuItems) ? message.menuItems : [];
  const tables = Array.isArray(message.tables) ? message.tables : [];
  const timings = message.timings ?? null;
  const availability = message.availability ?? null;

  const showRestaurants =
    responseType === 'restaurant' ||
    (!responseType && recommendations.length > 0 && menuItems.length === 0 && tables.length === 0 && !timings);
  const showMenu = responseType === 'menu' || (!responseType && menuItems.length > 0);
  const showTables =
    responseType === 'table' ||
    responseType === 'availability' ||
    (!responseType && tables.length > 0);
  const showTimings = responseType === 'timings' || (!responseType && Boolean(timings));
  const showAvailability = responseType === 'availability' && Boolean(availability);
  const suggestions =
    isLatest && !disabled && Array.isArray(message.followUpSuggestions)
      ? message.followUpSuggestions.filter(s => typeof s === 'string' && s.trim()).slice(0, 4)
      : [];

  return (
    <View style={styles.assistantRow} testID="ai-assistant-message">
      <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
        <Sparkles size={14} color={colors.primaryForeground} strokeWidth={2.2} />
      </View>
      <View style={styles.assistantContent}>
        {message.content ? (
          <View
            style={[
              styles.assistantBubble,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}>
            <AppText variant="body" color={colors.foreground}>
              {message.content}
            </AppText>
            {message.followUpQuestion ? (
              <View style={[styles.followUpQuestion, { borderTopColor: colors.border }]}>
                <CornerDownRight size={13} color={colors.primary} strokeWidth={2} />
                <AppText variant="caption" color={colors.mutedForeground} style={styles.flex}>
                  {message.followUpQuestion}
                </AppText>
              </View>
            ) : null}
            {message.degraded ? (
              <View style={[styles.degradedNotice, { backgroundColor: colors.warningBg }]}>
                <AlertCircle size={12} color={colors.warningText} strokeWidth={2.2} />
                <AppText variant="caption" color={colors.warningText} style={styles.flex}>
                  Limited AI response — results may be less detailed than usual.
                </AppText>
              </View>
            ) : null}
          </View>
        ) : null}

        {showRestaurants && recommendations.length > 0 ? (
          <View style={styles.recsWrap} testID="ai-recommendations">
            {recommendations.map((rec, index) => (
              <AiRecommendationCard
                key={`${rec.restaurant_id || rec.slug || rec.name}-${index}`}
                recommendation={rec}
                onViewDetails={onViewRestaurant}
                onBookTable={onBookRestaurant}
              />
            ))}
          </View>
        ) : null}

        {showMenu && menuItems.length > 0 ? (
          <View style={styles.recsWrap} testID="ai-menu-items">
            {menuItems.map((item, index) => (
              <AiMenuItemCard
                key={`${item.item_id || item.name}-${index}`}
                item={item}
              />
            ))}
          </View>
        ) : null}

        {showAvailability && availability ? (
          <AiAvailabilityCard availability={availability} onBookTable={onBookRestaurant} />
        ) : null}

        {showTimings && timings ? (
          <AiTimingsCard timings={timings} />
        ) : null}

        {showTables && tables.length > 0 ? (
          <View style={styles.recsWrap} testID="ai-tables">
            {tables.map((table, index) => (
              <AiTableCard
                key={`${table.table_id || table.name}-${index}`}
                table={table}
              />
            ))}
          </View>
        ) : null}

        {suggestions.length > 0 ? (
          <View style={styles.suggestionsWrap} testID="ai-follow-up-suggestions">
            {suggestions.map((suggestion, idx) => (
              <Pressable
                key={`${suggestion}-${idx}`}
                accessibilityRole="button"
                disabled={disabled}
                onPress={() => onSuggestion?.(suggestion)}
                style={({ pressed }) => [
                  styles.suggestionChip,
                  {
                    backgroundColor: colors.primaryTint,
                    borderColor: colors.border,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}>
                <AppText variant="caption" weight="600" color={colors.link}>
                  {suggestion}
                </AppText>
              </Pressable>
            ))}
          </View>
        ) : null}

        {timeLabel && !message.streaming ? (
          <AppText variant="caption" color={colors.mutedForeground}>
            {timeLabel}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  userWrap: {
    alignItems: 'flex-end',
    gap: 4,
  },
  userBubble: {
    maxWidth: '84%',
    borderRadius: radius.xl,
    borderBottomRightRadius: radius.sm,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2] + 2,
  },
  userMeta: {
    paddingRight: 2,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1] + 2,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: spacing[1],
  },
  assistantRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  assistantContent: {
    flex: 1,
    gap: spacing[2],
  },
  assistantBubble: {
    maxWidth: '94%',
    borderRadius: radius.xl,
    borderTopLeftRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    gap: spacing[2],
  },
  followUpQuestion: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[1] + 2,
    paddingTop: spacing[2],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  degradedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1] + 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: spacing[1] + 2,
  },
  recsWrap: {
    gap: spacing[2],
  },
  suggestionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  suggestionChip: {
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[1] + 2,
  },
});
