import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { layout, spacing, useTheme } from '@/theme';
import { Screen } from '@/components/layout/Screen';
import { AppText } from '@/components/ui/AppText';
import { BackButton } from '@/components/ui/BackButton';

export interface AuthScaffoldProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Shared layout for auth screens: back button, serif title, keyboard-safe scroll. */
export function AuthScaffold({
  title,
  subtitle,
  onBack,
  children,
  contentStyle,
  testID,
}: AuthScaffoldProps) {
  const { colors } = useTheme();
  return (
    <Screen testID={testID}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.content, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.topRow}>
            {onBack ? (
              <BackButton onPress={onBack} accessibilityLabel="Go back" testID="auth-back" />
            ) : null}
          </View>
          <View style={styles.heading}>
            <AppText variant="h1" serif accessibilityRole="header">
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="body" color={colors.mutedForeground}>
                {subtitle}
              </AppText>
            ) : null}
          </View>
          <View style={styles.body}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing[2],
    paddingBottom: spacing[10],
    flexGrow: 1,
  },
  topRow: {
    height: 48,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  heading: {
    marginTop: spacing[3],
    gap: spacing[2],
  },
  body: {
    marginTop: spacing[6],
    gap: spacing[4],
  },
});
