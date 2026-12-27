import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { BackButton } from '@/components/ui/BackButton';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  /** Large serif title for tab roots; compact title for pushed screens. */
  large?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
  large = false,
  style,
  testID,
}: ScreenHeaderProps) {
  const { colors } = useTheme();
  return (
    <View testID={testID} style={[styles.container, style]}>
      {onBack ? (
        <BackButton onPress={onBack} accessibilityLabel="Go back" testID="header-back" />
      ) : null}
      <View style={styles.titleBlock}>
        <AppText variant={large ? 'h1' : 'h3'} serif={large} numberOfLines={1} accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.mutedForeground} numberOfLines={2}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[2],
    minHeight: 56,
  },
  titleBlock: {
    flex: 1,
    gap: 1,
    paddingHorizontal: spacing[1],
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
  },
});
