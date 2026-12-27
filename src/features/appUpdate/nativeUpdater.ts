import { NativeEventEmitter, NativeModules, Platform } from 'react-native';
import type {
  DownloadedApkResult,
  DownloadProgressEvent,
  InstalledAppVersion,
} from './appUpdate.types';

interface NativeAppUpdaterInterface {
  versionName?: string;
  versionCode?: number;
  packageName?: string;
  getInstalledVersion?: () => Promise<InstalledAppVersion>;
  canRequestPackageInstalls?: () => Promise<boolean>;
  openUnknownAppSourcesSettings?: () => Promise<boolean>;
  downloadAndVerifyApk?: (
    downloadUrl: string,
    expectedSha256: string,
    versionCode: number,
  ) => Promise<DownloadedApkResult>;
  cancelDownload?: () => void;
  installApk?: (filePath: string) => Promise<boolean>;
  cleanupTempApks?: () => Promise<boolean>;
  addListener?: (eventName: string) => void;
  removeListeners?: (count: number) => void;
}

const nativeUpdater = (
  NativeModules as { BMTAppUpdater?: NativeAppUpdaterInterface }
).BMTAppUpdater;

export function isNativeUpdaterAvailable(): boolean {
  return Platform.OS === 'android' && Boolean(nativeUpdater?.getInstalledVersion);
}

export async function getInstalledAppVersion(): Promise<InstalledAppVersion | null> {
  if (Platform.OS !== 'android') {
    return null;
  }
  try {
    if (nativeUpdater?.getInstalledVersion) {
      const info = await nativeUpdater.getInstalledVersion();
      if (
        info &&
        typeof info.versionName === 'string' &&
        typeof info.versionCode === 'number' &&
        Number.isFinite(info.versionCode) &&
        info.versionCode >= 1
      ) {
        return {
          versionName: info.versionName,
          versionCode: Math.floor(info.versionCode),
          packageName: info.packageName || 'com.bookmytable_app',
        };
      }
    }
    if (
      typeof nativeUpdater?.versionName === 'string' &&
      typeof nativeUpdater?.versionCode === 'number'
    ) {
      return {
        versionName: nativeUpdater.versionName,
        versionCode: Math.floor(nativeUpdater.versionCode),
        packageName: nativeUpdater.packageName || 'com.bookmytable_app',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function canRequestPackageInstalls(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeUpdater?.canRequestPackageInstalls) {
    return false;
  }
  try {
    return Boolean(await nativeUpdater.canRequestPackageInstalls());
  } catch {
    return false;
  }
}

export async function openUnknownAppSourcesSettings(): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeUpdater?.openUnknownAppSourcesSettings) {
    return false;
  }
  try {
    return Boolean(await nativeUpdater.openUnknownAppSourcesSettings());
  } catch {
    return false;
  }
}

export async function downloadAndVerifyApk(
  downloadUrl: string,
  expectedSha256: string,
  versionCode: number,
): Promise<DownloadedApkResult> {
  if (Platform.OS !== 'android' || !nativeUpdater?.downloadAndVerifyApk) {
    throw new Error('In-app APK download is not available on this build.');
  }
  return nativeUpdater.downloadAndVerifyApk(downloadUrl, expectedSha256, versionCode);
}

export function cancelApkDownload(): void {
  if (Platform.OS === 'android' && nativeUpdater?.cancelDownload) {
    nativeUpdater.cancelDownload();
  }
}

export async function launchApkInstaller(filePath: string): Promise<boolean> {
  if (Platform.OS !== 'android' || !nativeUpdater?.installApk) {
    throw new Error('Package installer is not available on this build.');
  }
  return nativeUpdater.installApk(filePath);
}

export async function cleanupTempApks(): Promise<void> {
  if (Platform.OS === 'android' && nativeUpdater?.cleanupTempApks) {
    try {
      await nativeUpdater.cleanupTempApks();
    } catch {
      // Non-blocking cleanup
    }
  }
}

export function subscribeDownloadProgress(
  listener: (event: DownloadProgressEvent) => void,
): () => void {
  if (Platform.OS !== 'android' || !nativeUpdater) {
    return () => undefined;
  }
  const emitter = new NativeEventEmitter(nativeUpdater as never);
  const subscription = emitter.addListener('BMTAppUpdateProgress', event => {
    listener(event as DownloadProgressEvent);
  });
  return () => {
    subscription.remove();
  };
}
