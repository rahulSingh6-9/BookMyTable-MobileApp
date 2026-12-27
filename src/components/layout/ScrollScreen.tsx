import React from 'react';
import {
  ScrollView,
  StyleSheet,
  type ScrollViewProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { layout, useTheme } from '@/theme';

export interface ScrollScreenProps extends ScrollViewProps {
  children?: React.ReactNode;
  edges?: Edge[];
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Adds bottom padding so content clears the tab bar / sticky CTA. */
  bottomInset?: number;
}

/** Scrollable screen canvas with safe-area handling and keyboard-friendly defaults. */
export function ScrollScreen({
  children,
  edges = ['top'],
  padded = true,
  contentStyle,
  bottomInset = 24,
  style,
  ...rest
}: ScrollScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView
        {...rest}
        style={[styles.flex, style]}
        contentContainerStyle={[
          { paddingBottom: bottomInset },
          padded ? { paddingHorizontal: layout.screenPadding } : null,
          contentStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
