import * as Keychain from 'react-native-keychain';
import { logger } from '@/utils/logger';
import { SessionStorageError } from './ApiError';

/**
 * JWT storage. The token lives ONLY in the OS-backed keystore
 * (Android Keystore via react-native-keychain) — never in AsyncStorage or
 * plain source. An in-memory mirror is used by the Axios request interceptor.
 */
export const KEYCHAIN_SERVICE = 'com.bookmytable.app.auth';
const KEYCHAIN_USERNAME = 'bmt_token';

let cachedToken: string | null = null;
let loaded = false;

async function loadTokenFromKeychain(): Promise<string | null> {
  try {
    const credentials = await Keychain.getGenericPassword({ service: KEYCHAIN_SERVICE });
    if (credentials && typeof credentials !== 'boolean' && credentials.password) {
      return credentials.password;
    }
    return null;
  } catch (error) {
    logger.warn('Secure storage read failed', error instanceof Error ? error.message : 'unknown');
    return null;
  }
}

export const tokenStore = {
  /** Returns the cached token, loading it from secure storage on first use. */
  async getToken(): Promise<string | null> {
    if (loaded) {
      return cachedToken;
    }
    cachedToken = await loadTokenFromKeychain();
    loaded = true;
    return cachedToken;
  },

  /** Synchronous accessor for the request interceptor (null until hydrated). */
  getCachedToken(): string | null {
    return cachedToken;
  },

  /** Persists the token in secure storage; throws SessionStorageError on failure. */
  async saveToken(token: string): Promise<void> {
    try {
      const result = await Keychain.setGenericPassword(KEYCHAIN_USERNAME, token, {
        service: KEYCHAIN_SERVICE,
        accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK,
      });
      if (result === false) {
        throw new Error('Keychain refused to store credentials');
      }
      cachedToken = token;
      loaded = true;
    } catch (error) {
      cachedToken = null;
      loaded = true;
      logger.warn('Secure storage write failed', error instanceof Error ? error.message : 'unknown');
      throw new SessionStorageError();
    }
  },

  /** Removes the token from secure storage and memory. Never throws. */
  async clearToken(): Promise<void> {
    cachedToken = null;
    loaded = true;
    try {
      await Keychain.resetGenericPassword({ service: KEYCHAIN_SERVICE });
    } catch (error) {
      logger.warn('Secure storage clear failed', error instanceof Error ? error.message : 'unknown');
    }
  },

  /** Test helper: clears the in-memory cache without touching the keystore. */
  resetCacheForTests(): void {
    cachedToken = null;
    loaded = false;
  },
};
