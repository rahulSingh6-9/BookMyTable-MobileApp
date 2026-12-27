import React, { useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageResizeMode,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { UtensilsCrossed, type LucideIcon } from 'lucide-react-native';
import { useTheme } from '@/theme';

export interface RemoteImageProps {
  uri?: string | null;
  style?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
  fallbackIcon?: LucideIcon;
  fallbackIconSize?: number;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Image with a warm tinted placeholder when the URL is missing or fails to
 * load (restaurant covers, menu photos, avatars).
 */
export function RemoteImage({
  uri,
  style,
  resizeMode = 'cover',
  fallbackIcon: FallbackIcon = UtensilsCrossed,
  fallbackIconSize = 28,
  accessibilityLabel,
  testID,
}: RemoteImageProps) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const showImage = Boolean(uri) && !failed;

  return (
    <View
      testID={testID}
      style={[styles.base, { backgroundColor: colors.imagePlaceholder }, style]}>
      {showImage ? (
        <Image
          source={{ uri: uri as string }}
          style={StyleSheet.absoluteFill}
          resizeMode={resizeMode}
          onError={() => {
            setFailed(true);
            setLoading(false);
          }}
          onLoadEnd={() => setLoading(false)}
          accessibilityLabel={accessibilityLabel}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <FallbackIcon size={fallbackIconSize} color={colors.mutedForeground} strokeWidth={1.5} />
      )}
      {showImage && loading ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.skeleton }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
