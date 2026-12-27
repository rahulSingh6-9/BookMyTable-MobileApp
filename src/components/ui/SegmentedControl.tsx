import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { radius, shadows, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';

export interface SegmentOption<T extends string> {
  label: string;
  value: T;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** Segment that should show an inline activity indicator (e.g. locating). */
  loadingValue?: T | null;
  testID?: string;
}

/** Equal-width pill tabs for switching views or sort orders. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  loadingValue = null,
  testID,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  return (
    <View testID={testID} style={[styles.track, { backgroundColor: colors.secondary }]}>
      {options.map(option => {
        const selected = option.value === value;
        const loading = loadingValue === option.value;
        return (
          <Pressable
            key={option.value}
            testID={testID ? `${testID}-${option.value}` : undefined}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, busy: loading }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              selected ? [{ backgroundColor: colors.card }, shadows.card] : null,
              { opacity: pressed ? 0.72 : 1 },
            ]}>
            {loading ? (
              <ActivityIndicator
                size="small"
                color={selected ? colors.primary : colors.mutedForeground}
              />
            ) : null}
            <AppText
              variant="label"
              weight={selected ? '600' : '500'}
              color={selected ? colors.foreground : colors.mutedForeground}
              numberOfLines={1}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: radius.full,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1] + 2,
    paddingHorizontal: spacing[2],
  },
});
