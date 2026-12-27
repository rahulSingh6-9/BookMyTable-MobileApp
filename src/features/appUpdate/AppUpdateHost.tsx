import React, { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { checkAndroidAppUpdate } from './appUpdate.api';
import { useAppUpdateStore } from './appUpdateStore';
import { AppUpdateDialog } from './AppUpdateDialog';
import { UPDATE_CHECK_THROTTLE_MS } from './appUpdate.types';
import {
  cancelApkDownload,
  canRequestPackageInstalls,
  cleanupTempApks,
  downloadAndVerifyApk,
  getInstalledAppVersion,
  launchApkInstaller,
  openUnknownAppSourcesSettings,
  subscribeDownloadProgress,
} from './nativeUpdater';

/**
 * Mounts once inside AppShell. Checks for Android APK updates on launch and
 * on throttled foreground resumes without ever blocking or crashing the app.
 */
export function AppUpdateHost() {
  const updateInfo = useAppUpdateStore(state => state.updateInfo);
  const visible = useAppUpdateStore(state => state.visible);
  const stage = useAppUpdateStore(state => state.stage);
  const progress = useAppUpdateStore(state => state.progress);
  const bytesWritten = useAppUpdateStore(state => state.bytesWritten);
  const totalBytes = useAppUpdateStore(state => state.totalBytes);
  const downloadedFilePath = useAppUpdateStore(state => state.downloadedFilePath);
  const errorMessage = useAppUpdateStore(state => state.errorMessage);

  const checkingRef = useRef(false);
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');

  const runCheck = useCallback(async (force = false) => {
    if (checkingRef.current) {
      return;
    }
    const store = useAppUpdateStore.getState();
    if (store.stage === 'downloading') {
      return;
    }
    const now = Date.now();
    if (!force && store.lastCheckedAt > 0 && now - store.lastCheckedAt < UPDATE_CHECK_THROTTLE_MS) {
      return;
    }

    checkingRef.current = true;
    try {
      const installed = await getInstalledAppVersion();
      if (!installed) {
        return;
      }
      store.setInstalledVersion(installed);
      store.setLastCheckedAt(now);

      const info = await checkAndroidAppUpdate({
        currentVersionCode: installed.versionCode,
        currentVersionName: installed.versionName,
      });
      if (info?.updateAvailable) {
        store.showUpdate(info);
      }
    } catch {
      // Never crash the app on update check failures.
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    void cleanupTempApks();
    void runCheck(true);

    const sub = AppState.addEventListener('change', nextState => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;
      if (prev.match(/inactive|background/) && nextState === 'active') {
        const current = useAppUpdateStore.getState();
        // If user returned from Unknown App Sources settings with APK ready, re-check permission.
        if (current.stage === 'permission_required' && current.downloadedFilePath) {
          void canRequestPackageInstalls().then(allowed => {
            if (allowed) {
              useAppUpdateStore.getState().setStage('ready_to_install');
            }
          });
        } else {
          void runCheck(false);
        }
      }
    });

    return () => {
      sub.remove();
    };
  }, [runCheck]);

  useEffect(() => {
    const unsubscribe = subscribeDownloadProgress(event => {
      useAppUpdateStore
        .getState()
        .setProgress(event.progress, event.bytesWritten, event.totalBytes);
    });
    return unsubscribe;
  }, []);

  const installFile = useCallback(async (filePath: string) => {
    const store = useAppUpdateStore.getState();
    const allowed = await canRequestPackageInstalls();
    if (!allowed) {
      store.setStage('permission_required');
      return;
    }
    try {
      await launchApkInstaller(filePath);
      store.setStage('ready_to_install');
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'INSTALL_PERMISSION_REQUIRED') {
        store.setStage('permission_required');
        return;
      }
      store.setError(
        err instanceof Error ? err.message : 'Could not launch the Android installer.',
      );
    }
  }, []);

  const handleUpdateNow = useCallback(async () => {
    const store = useAppUpdateStore.getState();
    const info = store.updateInfo;
    if (
      !info?.updateAvailable ||
      !info.downloadUrl ||
      !info.checksum ||
      !info.latestVersionCode
    ) {
      store.setError('Update details are incomplete. Please try again later.');
      return;
    }
    if (store.stage === 'downloading') {
      return;
    }

    store.setError(null);
    store.setStage('downloading');
    store.setProgress(0, 0, 0);

    try {
      const result = await downloadAndVerifyApk(
        info.downloadUrl,
        info.checksum,
        info.latestVersionCode,
      );
      store.setDownloadedFilePath(result.filePath);
      await installFile(result.filePath);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'DOWNLOAD_CANCELLED') {
        store.setStage('idle');
        return;
      }
      if (code === 'CHECKSUM_MISMATCH') {
        store.setError(
          'Security verification failed (checksum mismatch). The downloaded file was deleted.',
        );
        return;
      }
      store.setError(
        err instanceof Error
          ? err.message
          : 'Failed to download the update. Please check your connection and try again.',
      );
    }
  }, [installFile]);

  const handleInstallReady = useCallback(() => {
    if (downloadedFilePath) {
      void installFile(downloadedFilePath);
    } else {
      void handleUpdateNow();
    }
  }, [downloadedFilePath, installFile, handleUpdateNow]);

  return (
    <AppUpdateDialog
      visible={visible}
      updateInfo={updateInfo}
      stage={stage}
      progress={progress}
      bytesWritten={bytesWritten}
      totalBytes={totalBytes}
      errorMessage={errorMessage}
      onUpdateNow={() => {
        void handleUpdateNow();
      }}
      onLater={() => {
        useAppUpdateStore.getState().dismissOptional();
      }}
      onCancelDownload={() => {
        cancelApkDownload();
      }}
      onOpenInstallSettings={() => {
        void openUnknownAppSourcesSettings();
      }}
      onInstallReady={handleInstallReady}
    />
  );
}
