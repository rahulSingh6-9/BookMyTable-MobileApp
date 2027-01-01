import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type DimensionValue,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

export interface AppBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  /** Used when `scrollable` is true; highest percentage sets the max height. */
  snapPoints?: Array<string | number>;
  scrollable?: boolean;
  footer?: React.ReactNode;
  testID?: string;
}

function resolveMaxHeight(
  snapPoints: Array<string | number> | undefined,
  scrollable: boolean,
): DimensionValue {
  if (!scrollable) {
    return '88%';
  }
  if (!snapPoints || snapPoints.length === 0) {
    return '90%';
  }
  const last = snapPoints[snapPoints.length - 1];
  if (typeof last === 'number' && Number.isFinite(last) && last > 0) {
    return last;
  }
  if (typeof last === 'string' && /^\d+(\.\d+)?%$/.test(last.trim())) {
    return last.trim() as `${number}%`;
  }
  return '90%';
}

/**
 * Controlled bottom-sheet modal built on React Native's native Modal so it
 * works reliably on Android and iOS (including hardware back button dismissal,
 * backdrop tap, rapid re-opening, and keyboard avoidance) without depending on
 * @gorhom/bottom-sheet's incompatible Reanimated 4 / Gesture Handler 3 path.
 */
export function AppBottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  snapPoints,
  scrollable = false,
  footer,
  testID,
}: AppBottomSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(48)).current;
  const maxHeight = resolveMaxHeight(snapPoints, scrollable);

  useEffect(() => {
    if (!visible) {
      return;
    }
    translateY.setValue(48);
    const animation = Animated.timing(translateY, {
      toValue: 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
    };
  }, [visible, translateY]);

  const header =
    title || subtitle ? (
      <View style={styles.header}>
        <View style={styles.headerText}>
          {title ? <AppText variant="h3">{title}</AppText> : null}
          {subtitle ? (
            <AppText variant="caption" color={colors.mutedForeground}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <IconButton icon={X} accessibilityLabel="Close" onPress={onClose} variant="surface" />
      </View>
    ) : null;

  const content = scrollable ? (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.scrollContent,
        footer ? undefined : { paddingBottom: Math.max(spacing[6], insets.bottom + spacing[3]) },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {header}
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.viewContent,
        footer ? undefined : { paddingBottom: Math.max(spacing[6], insets.bottom + spacing[3]) },
      ]}>
      {header}
      {children}
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close sheet"
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onClose}
        />
        <Animated.View
          testID={testID}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              maxHeight,
              transform: [{ translateY }],
            },
          ]}>
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>
          {content}
          {footer ? (
            <View
              style={[
                styles.footer,
                {
                  borderTopColor: colors.border,
                  backgroundColor: colors.card,
                  paddingBottom: Math.max(spacing[4], insets.bottom + spacing[2]),
                },
              ]}>
              {footer}
            </View>
          ) : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sheet: {
    width: '100%',
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    overflow: 'hidden',
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: spacing[2] + 2,
    paddingBottom: spacing[2],
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing[3],
    paddingHorizontal: spacing[5],
    paddingBottom: spacing[3],
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  scroll: {
    flexGrow: 0,
  },
  viewContent: {
    paddingBottom: spacing[6],
  },
  scrollContent: {
    paddingBottom: spacing[6],
  },
  footer: {
    padding: spacing[4],
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
