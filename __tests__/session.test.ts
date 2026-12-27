import MockAdapter from 'axios-mock-adapter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import { apiClient } from '@/services/http/apiClient';
import { sessionEvents } from '@/services/http/sessionEvents';
import { tokenStore } from '@/services/http/tokenStore';
import { resetSocketForTests } from '@/services/socket/socketClient';
import { bootstrapSession } from '@/app/bootstrap';
import { clearLocalSession, establishSession, isSessionRejectedError } from '@/app/session';
import { queryClient } from '@/app/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { ApiError } from '@/services/http/ApiError';
import { STORAGE_KEYS } from '@/services/storage/storage';
import type { AuthResult, UserProfile } from '@/api/types';

const mock = new MockAdapter(apiClient);

const storage = AsyncStorage as unknown as {
  __reset: () => void;
  __seed: (key: string, value: string) => void;
  __dump: () => Record<string, string>;
};
const keychain = Keychain as unknown as {
  __resetStore: () => void;
  __setPassword: (password: string, service?: string) => void;
};

const PROFILE: UserProfile = {
  _id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  roles: ['customer'],
};

const AUTH_RESULT: AuthResult = {
  token: 'fresh-jwt',
  user: { id: 'user-1', name: 'Asha Rao', email: 'asha@example.com', roles: ['customer'] },
  scope: 'web',
};

beforeEach(async () => {
  mock.reset();
  sessionEvents.resetForTests();
  resetSocketForTests();
  queryClient.clear();
  storage.__reset();
  keychain.__resetStore();
  await tokenStore.clearToken();
  tokenStore.resetCacheForTests();
  useAuthStore.getState().reset();
  useAuthFlowStore.getState().reset();
  useFavoritesStore.getState().reset();
});

afterAll(() => {
  mock.restore();
});

describe('session lifecycle', () => {
  it('establishSession stores the token securely, signs in, and caches the profile snapshot', async () => {
    useAuthFlowStore.getState().setOrigin('browse');
    await establishSession(AUTH_RESULT);

    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(useAuthStore.getState().user).toMatchObject({ id: 'user-1', email: 'asha@example.com' });
    expect(useAuthFlowStore.getState().origin).toBe('welcome');
    expect(tokenStore.getCachedToken()).toBe('fresh-jwt');
    expect(keychain).toBeDefined();
    expect(storage.__dump()[STORAGE_KEYS.profileSnapshot]).toContain('asha@example.com');
    // The token must never be written to AsyncStorage.
    expect(JSON.stringify(storage.__dump())).not.toContain('fresh-jwt');
  });

  it('establishSession leaves state untouched when secure storage fails', async () => {
    const spy = jest
      .spyOn(Keychain, 'setGenericPassword')
      .mockRejectedValueOnce(new Error('keystore unavailable'));
    await expect(establishSession(AUTH_RESULT)).rejects.toMatchObject({
      name: 'SessionStorageError',
    });
    expect(useAuthStore.getState().status).toBe('bootstrapping');
    expect(tokenStore.getCachedToken()).toBeNull();
    expect(storage.__dump()[STORAGE_KEYS.profileSnapshot]).toBeUndefined();
    spy.mockRestore();
  });

  it('clearLocalSession wipes token, snapshot, queries and favorites', async () => {
    await establishSession(AUTH_RESULT);
    useFavoritesStore.getState().setIds(['branch-1']);
    useAuthFlowStore.getState().setOrigin('browse');

    await clearLocalSession();

    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(useAuthStore.getState().user).toBeNull();
    expect(useFavoritesStore.getState().ids).toEqual([]);
    expect(useFavoritesStore.getState().hydrated).toBe(false);
    expect(useAuthFlowStore.getState().origin).toBe('welcome');
    tokenStore.resetCacheForTests();
    await expect(tokenStore.getToken()).resolves.toBeNull();
    expect(storage.__dump()[STORAGE_KEYS.profileSnapshot]).toBeUndefined();
  });

  it('classifies rejected sessions but not timeouts or rate limits', () => {
    expect(isSessionRejectedError(new ApiError('x', { status: 401 }))).toBe(true);
    expect(isSessionRejectedError(new ApiError('x', { status: 403 }))).toBe(true);
    expect(isSessionRejectedError(new ApiError('x', { status: 408 }))).toBe(false);
    expect(isSessionRejectedError(new ApiError('x', { status: 429 }))).toBe(false);
    expect(isSessionRejectedError(new ApiError('x', { status: 500 }))).toBe(false);
    expect(isSessionRejectedError(new ApiError('x', { status: 0 }))).toBe(false);
    expect(isSessionRejectedError(new Error('nope'))).toBe(false);
  });
});

describe('bootstrapSession', () => {
  it('signs out when no token is stored', async () => {
    await bootstrapSession();
    expect(useAuthStore.getState().status).toBe('signedOut');
  });

  it('signs in immediately from the cached snapshot and refreshes /users/me', async () => {
    keychain.__setPassword('stored-jwt');
    storage.__seed(
      STORAGE_KEYS.profileSnapshot,
      JSON.stringify({ _id: 'user-1', name: 'Cached Asha', email: 'asha@example.com', roles: ['customer'] }),
    );
    mock.onGet('/users/me').reply(200, {
      success: true,
      data: { ...PROFILE, name: 'Asha Rao', loyalty: { tier: 'silver', rewardPoints: 40, totalBookings: 4, nextTierPoints: 100 } },
    });

    await bootstrapSession();

    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(useAuthStore.getState().user?.name).toBe('Asha Rao');
    expect(queryClient.getQueryData(['me'])).toMatchObject({ name: 'Asha Rao' });
  });

  it('keeps the cached session usable when the refresh fails offline', async () => {
    keychain.__setPassword('stored-jwt');
    storage.__seed(
      STORAGE_KEYS.profileSnapshot,
      JSON.stringify({ _id: 'user-1', name: 'Cached Asha', email: 'asha@example.com', roles: ['customer'] }),
    );
    mock.onGet('/users/me').networkError();

    await bootstrapSession();

    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(useAuthStore.getState().user?.name).toBe('Cached Asha');
    expect(storage.__dump()[STORAGE_KEYS.profileSnapshot]).toContain('Cached Asha');
  });

  it('signs out and clears storage when the cached token is rejected', async () => {
    keychain.__setPassword('expired-jwt');
    storage.__seed(
      STORAGE_KEYS.profileSnapshot,
      JSON.stringify({ _id: 'user-1', name: 'Cached Asha', email: 'asha@example.com', roles: ['customer'] }),
    );
    mock.onGet('/users/me').reply(401, { success: false, message: 'Not authorized' });

    await bootstrapSession();

    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(storage.__dump()[STORAGE_KEYS.profileSnapshot]).toBeUndefined();
    tokenStore.resetCacheForTests();
    await expect(tokenStore.getToken()).resolves.toBeNull();
  });

  it('keeps the splash up with a network issue when a token has no snapshot', async () => {
    keychain.__setPassword('stored-jwt');
    mock.onGet('/users/me').networkError();

    await bootstrapSession();

    expect(useAuthStore.getState().status).toBe('bootstrapping');
    expect(useAuthStore.getState().bootstrapIssue).toBe('network');
  });

  it('confirms a token without snapshot via /users/me', async () => {
    keychain.__setPassword('stored-jwt');
    mock.onGet('/users/me').reply(200, { success: true, data: PROFILE });

    await bootstrapSession();

    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(useAuthStore.getState().user?.name).toBe('Asha Rao');
    expect(storage.__dump()[STORAGE_KEYS.profileSnapshot]).toContain('Asha Rao');
  });

  it('clears a rejected token without snapshot', async () => {
    keychain.__setPassword('bad-jwt');
    mock.onGet('/users/me').reply(401, { success: false, message: 'Not authorized' });

    await bootstrapSession();

    expect(useAuthStore.getState().status).toBe('signedOut');
    tokenStore.resetCacheForTests();
    await expect(tokenStore.getToken()).resolves.toBeNull();
  });
});
