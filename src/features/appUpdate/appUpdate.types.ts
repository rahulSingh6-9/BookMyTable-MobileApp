export interface InstalledAppVersion {
  versionName: string;
  versionCode: number;
  packageName: string;
}

export interface AppUpdateInfo {
  updateAvailable: boolean;
  isMandatory: boolean;
  latestVersionName: string | null;
  latestVersionCode: number | null;
  releaseNotes: string;
  downloadUrl: string | null;
  checksum: string | null;
  minSupportedVersionCode: number | null;
  publishedAt?: string | null;
}

export interface DownloadProgressEvent {
  progress: number; // 0..1, or -1 if totalBytes unknown
  bytesWritten: number;
  totalBytes: number;
}

export interface DownloadedApkResult {
  filePath: string;
  sha256: string;
  bytes: number;
}

export type AppUpdateStage =
  | 'idle'
  | 'downloading'
  | 'permission_required'
  | 'ready_to_install'
  | 'error';

export const UPDATE_CHECK_THROTTLE_MS = 5 * 60 * 1000; // 5 minutes
export const UPDATE_CHECK_TIMEOUT_MS = 10_000;
