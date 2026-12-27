import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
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
  /** Used when `scrollable` is true; ignored for dynamic-height sheets. */
  snapPoints?: Array<string | number>;
  scrollable?: boolean;
  footer?: React.ReactNode;
  testID?: string;
}

/**
 * Controlled wrapper around @gorhom/bottom-sheet's BottomSheetModal.
 * Dismissing via backdrop, drag or the close button calls `onClose`.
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
  const modalRef = useRef<BottomSheetModal>(null);

  useEffect(() => {
    if (visible) {
      modalRef.current?.present();
    } else {
      modalRef.current?.dismiss();
    }
  }, [visible]);

  const handleDismiss = useCallback(() => {
    if (visible) {
      onClose();
    }
  }, [visible, onClose]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior="close"
        opacity={0.5}
      />
    ),
    [],
  );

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
    <BottomSheetScrollView
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {header}
      {children}
    </BottomSheetScrollView>
  ) : (
    <BottomSheetView style={styles.viewContent}>
      {header}
      {children}
    </BottomSheetView>
  );

  return (
    <BottomSheetModal
      ref={modalRef}
      index={0}
      snapPoints={scrollable ? snapPoints ?? ['65%', '92%'] : undefined}
      enableDynamicSizing={!scrollable}
      enablePanDownToClose
      onDismiss={handleDismiss}
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: colors.card, borderRadius: radius.xl }}
      handleIndicatorStyle={{ backgroundColor: colors.border, width: 40 }}
      keyboardBehavior="interactive"
      android_keyboardInputMode="adjustResize">
      <View testID={testID} style={styles.flex}>
        {content}
        {footer ? (
          <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.card }]}>
            {footer}
          </View>
        ) : null}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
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
