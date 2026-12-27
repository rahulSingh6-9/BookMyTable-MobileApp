/**
 * Verifies the centralized environment configuration (Issue 2):
 * production backend defaults, trailing-slash normalization and no local or
 * placeholder hosts in the fallback.
 */
type EnvModule = typeof import('@/config/env');

function loadEnvWithNativeConfig(config: {
  apiUrl?: string;
  socketUrl?: string;
  environment?: string;
} | null): EnvModule {
  const { NativeModules } = require('react-native');
  const previous = NativeModules.BMTBuildConfig;
  if (config) {
    NativeModules.BMTBuildConfig = config;
  } else {
    delete NativeModules.BMTBuildConfig;
  }
  let loaded: EnvModule | undefined;
  jest.isolateModules(() => {
    loaded = require('@/config/env') as EnvModule;
  });
  if (previous === undefined) {
    delete NativeModules.BMTBuildConfig;
  } else {
    NativeModules.BMTBuildConfig = previous;
  }
  if (!loaded) {
    throw new Error('env module did not load');
  }
  return loaded;
}

describe('env configuration', () => {
  it('falls back to the production backend when the native module is missing', () => {
    const env = loadEnvWithNativeConfig(null);
    expect(env.API_URL).toBe('https://book-my-table-server-two.vercel.app/api');
    expect(env.SOCKET_URL).toBe('https://book-my-table-server-two.vercel.app');
    expect(env.APP_ENV).toBe('production');
    expect(env.IS_PRODUCTION).toBe(true);
    expect(env.API_URL).not.toMatch(/10\.0\.2\.2|localhost|example\.invalid|127\.0\.0\.1/);
  });

  it('normalizes trailing slashes and a missing /api suffix without double slashes', () => {
    const env = loadEnvWithNativeConfig({
      apiUrl: 'https://book-my-table-server-two.vercel.app/',
      socketUrl: 'https://book-my-table-server-two.vercel.app/',
      environment: 'production',
    });
    expect(env.API_URL).toBe('https://book-my-table-server-two.vercel.app/api');
    expect(env.SOCKET_URL).toBe('https://book-my-table-server-two.vercel.app');
    expect(env.API_URL).not.toContain('//api');
  });

  it('keeps an /api suffix from being duplicated and strips it from the socket origin', () => {
    const env = loadEnvWithNativeConfig({
      apiUrl: 'https://book-my-table-server-two.vercel.app/api/',
      socketUrl: 'https://book-my-table-server-two.vercel.app/api/',
      environment: 'production',
    });
    expect(env.API_URL).toBe('https://book-my-table-server-two.vercel.app/api');
    expect(env.SOCKET_URL).toBe('https://book-my-table-server-two.vercel.app');
  });
});
