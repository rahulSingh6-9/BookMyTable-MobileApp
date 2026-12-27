import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ChevronDown, MapPin } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { useLocationStore, selectLocationLabel } from '@/stores/locationStore';
import { AppText } from '@/components/ui/AppText';

export interface LocationChipProps {
  onPress: () => void;
  testID?: string;
}

/** Tappable chip showing the current browsing location; opens the picker. */
export function LocationChip({ onPress, testID }: LocationChipProps) {
  const { colors } = useTheme();
  const label = useLocationStore(selectLocationLabel);
  const isGps = useLocationStore(state => state.source === 'gps');
  const isSet = useLocationStore(
    state => Boolean(state.city || state.area || (state.latitude != null && state.longitude != null)),
  );

  return (
    <Pressable
      testID={testID ?? 'location-chip'}
      accessibilityRole="button"
      accessibilityLabel={`Change location. Current: ${label}`}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: isSet ? colors.primaryTint : colors.card,
          borderColor: isSet ? colors.transparent : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      <MapPin size={16} color={colors.primary} strokeWidth={2.2} />
      <AppText
        variant="label"
        color={isSet ? colors.link : colors.foreground}
        weight="600"
        numberOfLines={1}
        style={styles.label}>
        {isGps ? 'Near you' : label}
      </AppText>
      <ChevronDown size={15} color={isSet ? colors.link : colors.mutedForeground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1] + 2,
    borderRadius: radius.full,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: spacing[3],
    minHeight: 40,
    maxWidth: 240,
  },
  label: {
    flexShrink: 1,
  },
});
