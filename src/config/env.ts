import { NativeModules } from 'react-native';

/**
 * Runtime environment configuration (D7).
 *
 * Values are injected at build time by Gradle (`BuildConfig` fields) and
 * exposed through the small native `BMTBuildConfig` module. No secrets live
 * in JS source; the API base URL and socket origin are not secrets.
 *
 * Defaults (Gradle debug + release) point at the BookMyTable production
 * backend. Developers can still override the URL for a local/staging backend
 * through the Gradle properties documented in docs/ENVIRONMENT_CONFIG.md.
 *
 * The JS fallback below ONLY applies when the native module is unavailable
 * (e.g. Jest tests); it uses the same production backend so no local or
 * placeholder host can leak into a shipped runtime.
 */
export type AppEnvironment = 'development' | 'production' | (string & {});

interface NativeBuildConfig {
  apiUrl?: unknown;
  socketUrl?: unknown;
  environment?: unknown;
}

const nativeConfig = (NativeModules as { BMTBuildConfig?: NativeBuildConfig }).BMTBuildConfig;

/** Production backend origin (https://book-my-table-server-two.vercel.app). */
export const PRODUCTION_SOCKET_URL = 'https://book-my-table-server-two.vercel.app';
export const PRODUCTION_API_URL = `${PRODUCTION_SOCKET_URL}/api`;

function trimmedString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

function ensureApiSuffix(url: string): string {
  const clean = stripTrailingSlashes(url);
  return /\/api$/i.test(clean) ? clean : `${clean}/api`;
}

const rawApiUrl = trimmedString(nativeConfig?.apiUrl);
const rawSocketUrl = trimmedString(nativeConfig?.socketUrl);
const rawEnvironment = trimmedString(nativeConfig?.environment);

/** Always includes the `/api` prefix and never a trailing slash. */
export const API_URL = rawApiUrl ? ensureApiSuffix(rawApiUrl) : PRODUCTION_API_URL;

/** Origin (scheme + host + port) without the `/api` prefix. */
export const SOCKET_URL = rawSocketUrl
  ? stripTrailingSlashes(rawSocketUrl).replace(/\/api$/i, '')
  : PRODUCTION_SOCKET_URL;

export const APP_ENV: AppEnvironment = rawEnvironment || 'production';

export const IS_PRODUCTION = APP_ENV === 'production';

export const REQUEST_TIMEOUT_MS = 15000;

export const ENV = {
  apiUrl: API_URL,
  socketUrl: SOCKET_URL,
  environment: APP_ENV,
  isProduction: IS_PRODUCTION,
  requestTimeoutMs: REQUEST_TIMEOUT_MS,
} as const;
