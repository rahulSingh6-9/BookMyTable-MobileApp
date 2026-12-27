import { get } from '@/services/http/apiClient';
import {
  UPDATE_CHECK_TIMEOUT_MS,
  type AppUpdateInfo,
} from './appUpdate.types';

const SHA256_RE = /^[a-f0-9]{64}$/i;

export function isValidHttpsUrl(url: unknown): url is string {
  if (typeof url !== 'string' || !url.trim()) {
    return false;
  }
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Validates and normalizes the backend update payload defensively so malformed
 * server responses can never crash the app or trigger unsafe downloads.
 */
export function normalizeAppUpdateResponse(raw: unknown): AppUpdateInfo | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  if (typeof obj.updateAvailable !== 'boolean') {
    return null;
  }

  const latestVersionCode =
    typeof obj.latestVersionCode === 'number' && Number.isInteger(obj.latestVersionCode)
      ? obj.latestVersionCode
      : null;
  const latestVersionName =
    typeof obj.latestVersionName === 'string' && obj.latestVersionName.trim()
      ? obj.latestVersionName.trim()
      : null;
  const minSupportedVersionCode =
    typeof obj.minSupportedVersionCode === 'number' &&
    Number.isInteger(obj.minSupportedVersionCode)
      ? obj.minSupportedVersionCode
      : null;
  const downloadUrl = isValidHttpsUrl(obj.downloadUrl) ? obj.downloadUrl.trim() : null;
  const checksum =
    typeof obj.checksum === 'string' && SHA256_RE.test(obj.checksum.trim())
      ? obj.checksum.trim().toLowerCase()
      : null;

  if (obj.updateAvailable && (!latestVersionCode || !latestVersionName || !downloadUrl || !checksum)) {
    return null;
  }

  return {
    updateAvailable: obj.updateAvailable,
    isMandatory: Boolean(obj.isMandatory),
    latestVersionName,
    latestVersionCode,
    releaseNotes: typeof obj.releaseNotes === 'string' ? obj.releaseNotes : '',
    downloadUrl,
    checksum,
    minSupportedVersionCode,
    publishedAt: typeof obj.publishedAt === 'string' ? obj.publishedAt : null,
  };
}

/**
 * GET /api/app-updates/android
 * Returns null on network/timeout/malformed errors so launch checks never crash.
 */
export async function checkAndroidAppUpdate(params: {
  currentVersionCode: number;
  currentVersionName?: string;
}): Promise<AppUpdateInfo | null> {
  if (!Number.isInteger(params.currentVersionCode) || params.currentVersionCode < 1) {
    return null;
  }
  try {
    const data = await get<unknown>('/app-updates/android', {
      params: {
        currentVersionCode: params.currentVersionCode,
        ...(params.currentVersionName ? { currentVersionName: params.currentVersionName } : {}),
      },
      timeout: UPDATE_CHECK_TIMEOUT_MS,
    });
    return normalizeAppUpdateResponse(data);
  } catch {
    return null;
  }
}
