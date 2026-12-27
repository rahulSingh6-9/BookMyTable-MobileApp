import React from 'react';
import { StatusBar, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { layout, useTheme } from '@/theme';

export interface ScreenProps {
  children?: React.ReactNode;
  /** Safe-area edges to inset (default: top). */
  edges?: Edge[];
  padded?: boolean;
  background?: 'background' | 'card';
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Full-screen canvas that respects the top safe area by default. */
export function Screen({
  children,
  edges = ['top'],
  padded = false,
  background = 'background',
  style,
  testID,
}: ScreenProps) {
  const { colors } = useTheme();
  return (
    <SafeAreaView
      testID={testID}
      edges={edges}
      style={[
        styles.flex,
        { backgroundColor: background === 'card' ? colors.card : colors.background },
        padded ? styles.padded : null,
        style,
      ]}>
      {/*
        Screens on the cream canvas always need dark status-bar glyphs. Screens
        that draw under the status bar over imagery (RestaurantDetail loaded,
        Gallery) mount their own light-content StatusBar afterwards, which
        takes precedence while focused.
      */}
      <StatusBar barStyle="dark-content" />
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: layout.screenPadding,
  },
});
