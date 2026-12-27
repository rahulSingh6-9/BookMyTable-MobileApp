import { create } from 'zustand';
import type {
  AppUpdateInfo,
  AppUpdateStage,
  InstalledAppVersion,
} from './appUpdate.types';

interface AppUpdateState {
  installedVersion: InstalledAppVersion | null;
  updateInfo: AppUpdateInfo | null;
  visible: boolean;
  stage: AppUpdateStage;
  progress: number;
  bytesWritten: number;
  totalBytes: number;
  downloadedFilePath: string | null;
  errorMessage: string | null;
  lastCheckedAt: number;
  dismissedVersionCodes: number[];

  setInstalledVersion: (version: InstalledAppVersion | null) => void;
  setLastCheckedAt: (timestamp: number) => void;
  showUpdate: (info: AppUpdateInfo) => void;
  dismissOptional: () => void;
  setStage: (stage: AppUpdateStage) => void;
  setProgress: (progress: number, bytesWritten?: number, totalBytes?: number) => void;
  setDownloadedFilePath: (filePath: string | null) => void;
  setError: (message: string | null) => void;
  reset: () => void;
}

export const useAppUpdateStore = create<AppUpdateState>((set, get) => ({
  installedVersion: null,
  updateInfo: null,
  visible: false,
  stage: 'idle',
  progress: 0,
  bytesWritten: 0,
  totalBytes: 0,
  downloadedFilePath: null,
  errorMessage: null,
  lastCheckedAt: 0,
  dismissedVersionCodes: [],

  setInstalledVersion: installedVersion => set({ installedVersion }),
  setLastCheckedAt: lastCheckedAt => set({ lastCheckedAt }),

  showUpdate: info => {
    const state = get();
    if (!info.updateAvailable || !info.latestVersionCode) {
      if (!info.isMandatory && state.stage === 'idle') {
        set({ updateInfo: null, visible: false });
      }
      return;
    }
    // Respect session dismissal for optional updates only.
    if (
      !info.isMandatory &&
      state.dismissedVersionCodes.includes(info.latestVersionCode)
    ) {
      return;
    }
    set({
      updateInfo: info,
      visible: true,
      errorMessage: state.stage === 'error' ? state.errorMessage : null,
    });
  },

  dismissOptional: () => {
    const { updateInfo, dismissedVersionCodes, stage } = get();
    if (updateInfo?.isMandatory || stage === 'downloading') {
      return;
    }
    const code = updateInfo?.latestVersionCode;
    set({
      visible: false,
      stage: 'idle',
      errorMessage: null,
      dismissedVersionCodes:
        code && !dismissedVersionCodes.includes(code)
          ? [...dismissedVersionCodes, code]
          : dismissedVersionCodes,
    });
  },

  setStage: stage => set({ stage }),
  setProgress: (progress, bytesWritten = 0, totalBytes = 0) =>
    set({ progress, bytesWritten, totalBytes }),
  setDownloadedFilePath: downloadedFilePath => set({ downloadedFilePath }),
  setError: errorMessage =>
    set({
      stage: errorMessage ? 'error' : 'idle',
      errorMessage,
    }),

  reset: () =>
    set({
      installedVersion: null,
      updateInfo: null,
      visible: false,
      stage: 'idle',
      progress: 0,
      bytesWritten: 0,
      totalBytes: 0,
      downloadedFilePath: null,
      errorMessage: null,
      lastCheckedAt: 0,
      dismissedVersionCodes: [],
    }),
}));
