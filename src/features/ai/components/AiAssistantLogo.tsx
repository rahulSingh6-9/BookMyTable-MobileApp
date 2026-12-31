import React from 'react';
import {
  Image,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme, withAlpha } from '@/theme';
import aiAssistantLogo from '../assets/ai-assistant-logo.png';

const SIZES = {
  xs: { diameter: 28, padding: 2 },
  sm: { diameter: 32, padding: 2 },
  md: { diameter: 40, padding: 4 },
  lg: { diameter: 64, padding: 6 },
  xl: { diameter: 80, padding: 8 },
} as const;

export type AiAssistantLogoSize = keyof typeof SIZES;

export interface AiAssistantLogoProps {
  size?: AiAssistantLogoSize;
  style?: StyleProp<ViewStyle>;
}

/**
 * Round burgundy brand badge for the transparent AI assistant sparkle logo.
 *
 * Ported from the web AiChatWidget so assistant avatars, empty states and
 * launchers share the same ivory/gold artwork and burgundy/gold badge.
 * The floating launcher intentionally renders AI_ASSISTANT_LOGO directly.
 */
export function AiAssistantLogo({ size = 'md', style }: AiAssistantLogoProps) {
  const { colors } = useTheme();
  const { diameter, padding } = SIZES[size];

  return (
    <View
      testID="ai-assistant-logo-badge"
      style={[
        styles.badge,
        {
          width: diameter,
          height: diameter,
          borderRadius: diameter / 2,
          padding,
          backgroundColor: colors.aiBadge,
          borderColor: withAlpha(colors.aiBadgeRing, 0.55),
          shadowColor: colors.aiBadge,
        },
        style,
      ]}>
      <Image
        source={aiAssistantLogo}
        resizeMode="contain"
        style={styles.image}
        testID="ai-assistant-logo"
      />
    </View>
  );
}

export { aiAssistantLogo as AI_ASSISTANT_LOGO };

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
