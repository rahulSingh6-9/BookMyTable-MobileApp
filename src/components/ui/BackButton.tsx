import React from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { ArrowLeft, type LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/theme';

export interface BackButtonProps {
  onPress: () => void;
  /**
   * `surface` — cream/white circular control for solid headers.
   * `glass` — frosted circular control over photos or dark canvases.
   */
  variant?: 'surface' | 'glass';
  /** Defaults to a left arrow; pass another icon for close/dismiss controls. */
  icon?: LucideIcon;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

const BUTTON_SIZE = 44;
const ICON_SIZE = 20;

/**
 * Shared circular back/close control used by headers and overlays.
 * 44dp visual size + hitSlop gives a comfortable touch target while staying
 * visually light: hairline border, warm surface, subtle pressed feedback.
 */
export function BackButton({
  onPress,
  variant = 'surface',
  icon: Icon = ArrowLeft,
  accessibilityLabel = 'Go back',
  testID = 'back-button',
  style,
}: BackButtonProps) {
  const { colors } = useTheme();
  const isGlass = variant === 'glass';
  // `glass` sits over photos (detail hero, gallery) and needs a dark scrim so
  // the white glyph stays visible on both light and dark imagery. In the light
  // theme `glassBg` is near-opaque white, so it must not be used for the icon
  // container.
  const surface = isGlass ? colors.scrim : colors.card;
  const pressedSurface = isGlass ? colors.overlay : colors.secondary;
  const border = isGlass ? colors.glassBorder : colors.border;
  const iconColor = isGlass ? colors.white : colors.foreground;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      android_ripple={{
        color: isGlass ? 'rgba(255, 255, 255, 0.18)' : colors.primaryTint,
        borderless: false,
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed ? pressedSurface : surface,
          borderColor: border,
          opacity: pressed && isGlass ? 0.85 : 1,
        },
        style,
      ]}>
      <Icon size={ICON_SIZE} color={iconColor} strokeWidth={2.2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
