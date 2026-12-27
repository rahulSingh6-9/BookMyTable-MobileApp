import MockAdapter from 'axios-mock-adapter';
import { apiClient, get, post } from '@/services/http/apiClient';
import { ApiError, SessionStorageError, isApiError } from '@/services/http/ApiError';
import { sessionEvents } from '@/services/http/sessionEvents';
import { KEYCHAIN_SERVICE, tokenStore } from '@/services/http/tokenStore';
import * as Keychain from 'react-native-keychain';

const mock = new MockAdapter(apiClient);

beforeEach(async () => {
  mock.reset();
  sessionEvents.resetForTests();
  (Keychain as unknown as { __resetStore: () => void }).__resetStore();
  await tokenStore.clearToken();
  tokenStore.resetCacheForTests();
});

afterAll(() => {
  mock.restore();
});

describe('apiClient', () => {
  it('unwraps the standard success envelope', async () => {
    mock.onGet('/restaurants/demo').reply(200, { success: true, data: { _id: 'demo', name: 'Demo' } });
    await expect(get('/restaurants/demo')).resolves.toEqual({ _id: 'demo', name: 'Demo' });
  });

  it('treats HTTP 200 success:false as an ApiError', async () => {
    mock.onPost('/auth/login/web').reply(200, {
      success: false,
      message: 'Invalid credentials',
      code: 'INVALID_CREDENTIALS',
    });
    const error = await post('/auth/login/web', {}).catch((e: unknown) => e);
    expect(isApiError(error)).toBe(true);
    expect((error as ApiError).status).toBe(200);
    expect((error as ApiError).message).toBe('Invalid credentials');
    expect((error as ApiError).code).toBe('INVALID_CREDENTIALS');
  });

  it('adds the cached bearer token to authenticated requests', async () => {
    (Keychain as unknown as { __setPassword: (p: string) => void }).__setPassword('jwt-token');
    await tokenStore.getToken();
    mock.onGet('/users/me').reply(config => {
      expect(config.headers?.Authorization).toBe('Bearer jwt-token');
      return [200, { success: true, data: { _id: 'u1' } }];
    });
    await expect(get('/users/me')).resolves.toEqual({ _id: 'u1' });
    expect(mock.history.get).toHaveLength(1);
  });

  it('emits a deduplicated session-expired event on 401 from authenticated endpoints', async () => {
    const listener = jest.fn();
    const unsubscribe = sessionEvents.onSessionExpired(listener);
    mock.onGet('/users/me').reply(401, { success: false, message: 'Not authorized' });
    await expect(get('/users/me')).rejects.toMatchObject({ status: 401 });
    await expect(get('/users/me')).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();

    sessionEvents.resetForTests();
    const second = jest.fn();
    const unsub2 = sessionEvents.onSessionExpired(second);
    mock.onPost('/auth/login/web').reply(401, { success: false, message: 'Invalid credentials' });
    await expect(post('/auth/login/web', {})).rejects.toMatchObject({ status: 401 });
    expect(second).not.toHaveBeenCalled();
    unsub2();
  });

  it('normalizes network and timeout failures to status 0', async () => {
    mock.onGet('/discovery/homepage-sections').networkError();
    await expect(get('/discovery/homepage-sections')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });

    mock.onGet('/discovery/homepage-sections').timeout();
    const timeout = await get('/discovery/homepage-sections').catch((e: unknown) => e);
    expect(timeout).toBeInstanceOf(ApiError);
    expect((timeout as ApiError).status).toBe(0);
    expect((timeout as ApiError).code).toBe('TIMEOUT');
  });

  it('parses field errors and Retry-After headers', async () => {
    mock.onPost('/auth/signup').reply(
      422,
      {
        success: false,
        message: 'Validation error',
        errors: [{ field: 'phone', message: 'Invalid phone number format' }],
      },
      { 'retry-after': '30' },
    );
    const error = (await post('/auth/signup', {}).catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(422);
    expect(error.fieldErrors).toEqual([{ field: 'phone', message: 'Invalid phone number format' }]);
    expect(error.retryAfterSeconds).toBe(30);
  });
});

describe('tokenStore', () => {
  it('persists the token only in secure storage and reports storage failures', async () => {
    await tokenStore.saveToken('secret-token');
    tokenStore.resetCacheForTests();
    await expect(tokenStore.getToken()).resolves.toBe('secret-token');

    const setSpy = jest
      .spyOn(Keychain, 'setGenericPassword')
      .mockRejectedValueOnce(new Error('keystore unavailable'));
    await expect(tokenStore.saveToken('another')).rejects.toBeInstanceOf(SessionStorageError);
    expect(tokenStore.getCachedToken()).toBeNull();
    setSpy.mockRestore();

    await tokenStore.saveToken('fresh');
    await tokenStore.clearToken();
    tokenStore.resetCacheForTests();
    await expect(tokenStore.getToken()).resolves.toBeNull();
    expect(KEYCHAIN_SERVICE).toBe('com.bookmytable.app.auth');
  });
});
