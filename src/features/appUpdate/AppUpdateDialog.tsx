import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AlertTriangle, Download, ShieldAlert, Sparkles } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import type { AppUpdateInfo, AppUpdateStage } from './appUpdate.types';

export interface AppUpdateDialogProps {
  visible: boolean;
  updateInfo: AppUpdateInfo | null;
  stage: AppUpdateStage;
  progress: number;
  bytesWritten: number;
  totalBytes: number;
  errorMessage: string | null;
  onUpdateNow: () => void;
  onLater: () => void;
  onCancelDownload: () => void;
  onOpenInstallSettings: () => void;
  onInstallReady: () => void;
}

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '';
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AppUpdateDialog({
  visible,
  updateInfo,
  stage,
  progress,
  bytesWritten,
  totalBytes,
  errorMessage,
  onUpdateNow,
  onLater,
  onCancelDownload,
  onOpenInstallSettings,
  onInstallReady,
}: AppUpdateDialogProps) {
  const { colors } = useTheme();

  if (!visible || !updateInfo || !updateInfo.updateAvailable) {
    return null;
  }

  const mandatory = updateInfo.isMandatory;
  const title = mandatory ? 'Update Required' : 'New Update Available';
  const percent =
    progress >= 0 && progress <= 1 ? Math.round(progress * 100) : null;
  const sizeLabel =
    totalBytes > 0
      ? `${formatMb(bytesWritten)} / ${formatMb(totalBytes)}`
      : formatMb(bytesWritten);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!mandatory && stage !== 'downloading') {
          onLater();
        }
      }}>
      <View style={styles.root} testID="app-update-dialog">
        <Pressable
          accessibilityLabel="Close update dialog"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          onPress={() => {
            if (!mandatory && stage !== 'downloading') {
              onLater();
            }
          }}
        />
        <View
          style={[
            styles.dialog,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}>
          <View style={styles.headerRow}>
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: mandatory
                    ? colors.warningBg
                    : colors.primaryTint,
                },
              ]}>
              {mandatory ? (
                <AlertTriangle size={22} color={colors.warningText} strokeWidth={2.2} />
              ) : (
                <Sparkles size={22} color={colors.primary} strokeWidth={2.2} />
              )}
            </View>
            <View style={styles.flex}>
              <AppText variant="h3" testID="app-update-title">
                {title}
              </AppText>
              <AppText variant="caption" color={colors.mutedForeground}>
                Version {updateInfo.latestVersionName}
              </AppText>
            </View>
          </View>

          {updateInfo.releaseNotes ? (
            <ScrollView
              style={[styles.notesBox, { backgroundColor: colors.muted }]}
              showsVerticalScrollIndicator={false}>
              <AppText variant="caption" color={colors.foreground}>
                {updateInfo.releaseNotes}
              </AppText>
            </ScrollView>
          ) : null}

          {stage === 'downloading' ? (
            <View style={styles.progressBlock} testID="app-update-progress">
              <View style={styles.progressHeader}>
                <AppText variant="label" color={colors.foreground}>
                  Downloading update…
                </AppText>
                <AppText variant="caption" color={colors.mutedForeground}>
                  {percent != null ? `${percent}%` : sizeLabel || 'Starting…'}
                </AppText>
              </View>
              <View style={[styles.track, { backgroundColor: colors.muted }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: colors.primary,
                      width: percent != null ? `${percent}%` : '35%',
                    },
                  ]}
                />
              </View>
              {sizeLabel ? (
                <AppText variant="caption" color={colors.mutedForeground}>
                  {sizeLabel}
                </AppText>
              ) : null}
            </View>
          ) : null}

          {stage === 'permission_required' ? (
            <View style={[styles.noticeBox, { backgroundColor: colors.warningBg }]}>
              <ShieldAlert size={16} color={colors.warningText} strokeWidth={2.2} />
              <AppText variant="caption" color={colors.warningText} style={styles.flex}>
                Allow &ldquo;Install unknown apps&rdquo; for BookMyTable in Android Settings,
                then return and tap Install Update.
              </AppText>
            </View>
          ) : null}

          {stage === 'error' && errorMessage ? (
            <View
              style={[styles.noticeBox, { backgroundColor: colors.warningBg }]}
              testID="app-update-error">
              <AlertTriangle size={16} color={colors.destructive} strokeWidth={2.2} />
              <AppText variant="caption" color={colors.destructive} style={styles.flex}>
                {errorMessage}
              </AppText>
            </View>
          ) : null}

          <View style={styles.actions}>
            {stage === 'downloading' ? (
              !mandatory ? (
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={onCancelDownload}
                  testID="app-update-cancel"
                />
              ) : null
            ) : stage === 'permission_required' ? (
              <>
                <Button
                  title="Open Settings"
                  onPress={onOpenInstallSettings}
                  testID="app-update-open-settings"
                />
                <Button
                  title="Install Update"
                  variant="outline"
                  onPress={onInstallReady}
                  testID="app-update-install"
                />
              </>
            ) : stage === 'ready_to_install' ? (
              <>
                <Button
                  title="Install Update"
                  icon={Download}
                  onPress={onInstallReady}
                  testID="app-update-install"
                />
                {!mandatory ? (
                  <Button
                    title="Later"
                    variant="outline"
                    onPress={onLater}
                    testID="app-update-later"
                  />
                ) : null}
              </>
            ) : (
              <>
                <Button
                  title={stage === 'error' ? 'Retry Update' : 'Update Now'}
                  icon={Download}
                  onPress={onUpdateNow}
                  testID="app-update-now"
                />
                {!mandatory ? (
                  <Button
                    title="Later"
                    variant="outline"
                    onPress={onLater}
                    testID="app-update-later"
                  />
                ) : null}
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[5],
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing[5],
    gap: spacing[3],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notesBox: {
    maxHeight: 160,
    borderRadius: radius.md,
    padding: spacing[3],
  },
  progressBlock: {
    gap: spacing[1] + 2,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  track: {
    height: 8,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.full,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    borderRadius: radius.md,
    padding: spacing[3],
  },
  actions: {
    gap: spacing[2],
    marginTop: spacing[1],
  },
});
