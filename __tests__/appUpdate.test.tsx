import React from 'react';
import { fireEvent } from '@testing-library/react-native';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/services/http/apiClient';
import {
  checkAndroidAppUpdate,
  normalizeAppUpdateResponse,
} from '@/features/appUpdate/appUpdate.api';
import { useAppUpdateStore } from '@/features/appUpdate/appUpdateStore';
import { AppUpdateDialog } from '@/features/appUpdate/AppUpdateDialog';
import { renderWithProviders } from '@/utils/test-utils/render';

const VALID_SHA = 'b'.repeat(64);
const VALID_URL = 'https://github.com/OWNER/REPO/releases/download/v1.0.1/BookMyTable.apk';

const mock = new MockAdapter(apiClient);

beforeEach(() => {
  mock.reset();
  useAppUpdateStore.getState().reset();
});

afterAll(() => {
  mock.restore();
});

describe('appUpdate.api', () => {
  it('accepts valid HTTPS release payload with SHA-256 checksum', () => {
    const normalized = normalizeAppUpdateResponse({
      updateAvailable: true,
      isMandatory: false,
      latestVersionName: '1.0.1',
      latestVersionCode: 2,
      releaseNotes: 'Bug fixes',
      downloadUrl: VALID_URL,
      checksum: VALID_SHA,
      minSupportedVersionCode: 1,
    });
    expect(normalized?.updateAvailable).toBe(true);
    expect(normalized?.latestVersionCode).toBe(2);
    expect(normalized?.checksum).toBe(VALID_SHA);
  });

  it('rejects insecure HTTP URLs and invalid checksums', () => {
    expect(
      normalizeAppUpdateResponse({
        updateAvailable: true,
        isMandatory: false,
        latestVersionName: '1.0.1',
        latestVersionCode: 2,
        downloadUrl: 'http://example.com/app.apk',
        checksum: VALID_SHA,
      }),
    ).toBeNull();

    expect(
      normalizeAppUpdateResponse({
        updateAvailable: true,
        isMandatory: false,
        latestVersionName: '1.0.1',
        latestVersionCode: 2,
        downloadUrl: VALID_URL,
        checksum: 'bad',
      }),
    ).toBeNull();
  });

  it('returns null safely on network failure', async () => {
    mock.onGet('/app-updates/android').networkError();
    const result = await checkAndroidAppUpdate({ currentVersionCode: 1, currentVersionName: '1.0' });
    expect(result).toBeNull();
  });
});

describe('useAppUpdateStore', () => {
  it('suppresses dismissed optional update for the same session', () => {
    const info = {
      updateAvailable: true,
      isMandatory: false,
      latestVersionName: '1.0.1',
      latestVersionCode: 2,
      releaseNotes: 'Notes',
      downloadUrl: VALID_URL,
      checksum: VALID_SHA,
      minSupportedVersionCode: 1,
    };
    useAppUpdateStore.getState().showUpdate(info);
    expect(useAppUpdateStore.getState().visible).toBe(true);

    useAppUpdateStore.getState().dismissOptional();
    expect(useAppUpdateStore.getState().visible).toBe(false);

    useAppUpdateStore.getState().showUpdate(info);
    expect(useAppUpdateStore.getState().visible).toBe(false);
  });

  it('prevents dismissing a mandatory update', () => {
    const info = {
      updateAvailable: true,
      isMandatory: true,
      latestVersionName: '2.0.0',
      latestVersionCode: 5,
      releaseNotes: 'Critical update',
      downloadUrl: VALID_URL,
      checksum: VALID_SHA,
      minSupportedVersionCode: 5,
    };
    useAppUpdateStore.getState().showUpdate(info);
    useAppUpdateStore.getState().dismissOptional();
    expect(useAppUpdateStore.getState().visible).toBe(true);
  });
});

describe('AppUpdateDialog', () => {
  const baseProps = {
    visible: true,
    stage: 'idle' as const,
    progress: 0,
    bytesWritten: 0,
    totalBytes: 0,
    errorMessage: null,
    onUpdateNow: jest.fn(),
    onLater: jest.fn(),
    onCancelDownload: jest.fn(),
    onOpenInstallSettings: jest.fn(),
    onInstallReady: jest.fn(),
  };

  it('renders optional update dialog with Update Now and Later', () => {
    const onLater = jest.fn();
    const { getByTestId, getByText } = renderWithProviders(
      <AppUpdateDialog
        {...baseProps}
        onLater={onLater}
        updateInfo={{
          updateAvailable: true,
          isMandatory: false,
          latestVersionName: '1.0.1',
          latestVersionCode: 2,
          releaseNotes: 'New features',
          downloadUrl: VALID_URL,
          checksum: VALID_SHA,
          minSupportedVersionCode: 1,
        }}
      />,
    );
    expect(getByText('New Update Available')).toBeTruthy();
    expect(getByText('New features')).toBeTruthy();
    expect(getByTestId('app-update-now')).toBeTruthy();
    fireEvent.press(getByTestId('app-update-later'));
    expect(onLater).toHaveBeenCalledTimes(1);
  });

  it('renders mandatory update dialog without Later button', () => {
    const { queryByTestId, getByText } = renderWithProviders(
      <AppUpdateDialog
        {...baseProps}
        updateInfo={{
          updateAvailable: true,
          isMandatory: true,
          latestVersionName: '2.0.0',
          latestVersionCode: 5,
          releaseNotes: 'Security fix required',
          downloadUrl: VALID_URL,
          checksum: VALID_SHA,
          minSupportedVersionCode: 5,
        }}
      />,
    );
    expect(getByText('Update Required')).toBeTruthy();
    expect(queryByTestId('app-update-later')).toBeNull();
  });

  it('renders download progress and checksum mismatch error state', () => {
    const { getByTestId, getByText, rerender } = renderWithProviders(
      <AppUpdateDialog
        {...baseProps}
        stage="downloading"
        progress={0.45}
        bytesWritten={4_500_000}
        totalBytes={10_000_000}
        updateInfo={{
          updateAvailable: true,
          isMandatory: false,
          latestVersionName: '1.0.1',
          latestVersionCode: 2,
          releaseNotes: 'Fixes',
          downloadUrl: VALID_URL,
          checksum: VALID_SHA,
          minSupportedVersionCode: 1,
        }}
      />,
    );
    expect(getByTestId('app-update-progress')).toBeTruthy();
    expect(getByText('45%')).toBeTruthy();

    rerender(
      <AppUpdateDialog
        {...baseProps}
        stage="error"
        errorMessage="Security verification failed (checksum mismatch)."
        updateInfo={{
          updateAvailable: true,
          isMandatory: false,
          latestVersionName: '1.0.1',
          latestVersionCode: 2,
          releaseNotes: 'Fixes',
          downloadUrl: VALID_URL,
          checksum: VALID_SHA,
          minSupportedVersionCode: 1,
        }}
      />,
    );
    expect(getByTestId('app-update-error')).toBeTruthy();
    expect(getByText('Retry Update')).toBeTruthy();
  });
});
