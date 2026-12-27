import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Info } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import type { ExploreMode } from '@/navigation/types';
import { AppText } from '@/components/ui/AppText';
import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { POPULAR_CUISINES } from '@/features/home/cuisines';

export type NearbySort = 'nearest' | 'rating';

export interface FilterDraft {
  cuisine: string | null;
  minRating: number;
  radius: number;
  sort: NearbySort;
}

export const DEFAULT_RADIUS_M = 5000;

export const DEFAULT_FILTERS: FilterDraft = {
  cuisine: null,
  minRating: 0,
  radius: DEFAULT_RADIUS_M,
  sort: 'nearest',
};

export const RADIUS_OPTIONS: Array<{ label: string; value: number }> = [
  { label: '1 km', value: 1000 },
  { label: '2 km', value: 2000 },
  { label: '5 km', value: 5000 },
  { label: '10 km', value: 10000 },
  { label: '20 km', value: 20000 },
];

export const MIN_RATING_OPTIONS: Array<{ label: string; value: number }> = [
  { label: 'Any', value: 0 },
  { label: '3.5+', value: 3.5 },
  { label: '4.0+', value: 4.0 },
  { label: '4.5+', value: 4.5 },
];

/** Number of filters that differ from the defaults for the given mode. */
export function countActiveFilters(draft: FilterDraft, mode: ExploreMode): number {
  let count = draft.cuisine ? 1 : 0;
  if (mode === 'nearby') {
    if (draft.minRating > 0) {
      count += 1;
    }
    if (draft.radius !== DEFAULT_RADIUS_M) {
      count += 1;
    }
    if (draft.sort !== 'nearest') {
      count += 1;
    }
  }
  return count;
}

export interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
  mode: ExploreMode;
  value: FilterDraft;
  onApply: (draft: FilterDraft) => void;
}

/**
 * Filter bottom sheet.
 *
 * - Cuisine applies to both modes.
 * - Min rating, radius and sort apply in Nearby mode only: the list search
 *   endpoint does not support them, so the sheet says so instead of silently
 *   ignoring selections.
 */
export function FilterSheet({ visible, onClose, mode, value, onApply }: FilterSheetProps) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<FilterDraft>(value);

  useEffect(() => {
    if (visible) {
      setDraft(value);
    }
    // Only re-sync when the sheet is opened; `value` changes on Apply.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      subtitle={mode === 'nearby' ? 'Refine restaurants near you' : 'Refine your search results'}
      scrollable
      snapPoints={['80%', '94%']}
      testID="filter-sheet"
      footer={
        <View style={styles.footerRow}>
          <Button
            title="Reset"
            variant="ghost"
            fullWidth={false}
            onPress={() => setDraft(DEFAULT_FILTERS)}
            testID="filter-reset"
          />
          <Button
            title="Apply filters"
            onPress={handleApply}
            style={styles.applyButton}
            testID="filter-apply"
          />
        </View>
      }>
      <View style={styles.body}>
        <View style={styles.section}>
          <AppText variant="title">Cuisine</AppText>
          <View style={styles.chipsWrap}>
            <Chip
              label="Any cuisine"
              selected={draft.cuisine === null}
              onPress={() => setDraft(current => ({ ...current, cuisine: null }))}
            />
            {POPULAR_CUISINES.map(cuisine => (
              <Chip
                key={cuisine}
                label={cuisine}
                selected={draft.cuisine === cuisine}
                onPress={() =>
                  setDraft(current => ({
                    ...current,
                    cuisine: current.cuisine === cuisine ? null : cuisine,
                  }))
                }
              />
            ))}
          </View>
        </View>

        {mode === 'list' ? (
          <View style={[styles.note, { backgroundColor: colors.infoBg }]}>
            <Info size={17} color={colors.infoText} strokeWidth={2.2} />
            <AppText variant="caption" color={colors.infoText} style={styles.noteText}>
              Minimum rating, distance and sorting are available in Nearby mode only. The
              restaurant search service doesn&apos;t support those filters yet.
            </AppText>
          </View>
        ) : (
          <>
            <View style={styles.section}>
              <AppText variant="title">Minimum rating</AppText>
              <View style={styles.chipsWrap}>
                {MIN_RATING_OPTIONS.map(option => (
                  <Chip
                    key={option.value}
                    label={option.label}
                    selected={draft.minRating === option.value}
                    onPress={() => setDraft(current => ({ ...current, minRating: option.value }))}
                  />
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <AppText variant="title">Distance</AppText>
              <View style={styles.chipsWrap}>
                {RADIUS_OPTIONS.map(option => (
                  <Chip
                    key={option.value}
                    label={option.label}
                    selected={draft.radius === option.value}
                    onPress={() => setDraft(current => ({ ...current, radius: option.value }))}
                  />
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <AppText variant="title">Sort by</AppText>
              <SegmentedControl<NearbySort>
                options={[
                  { label: 'Nearest first', value: 'nearest' },
                  { label: 'Top rated', value: 'rating' },
                ]}
                value={draft.sort}
                onChange={sort => setDraft(current => ({ ...current, sort }))}
              />
            </View>
          </>
        )}
      </View>
    </AppBottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: spacing[5],
    gap: spacing[5],
  },
  section: {
    gap: spacing[2],
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    borderRadius: radius.md,
    padding: spacing[3],
  },
  noteText: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  applyButton: {
    flex: 1,
  },
});
