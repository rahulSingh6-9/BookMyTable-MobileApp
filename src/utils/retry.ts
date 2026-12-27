import { isApiError } from '@/services/http/ApiError';

/**
 * TanStack Query retry policy: one retry for transient/network/5xx failures,
 * never for 4xx responses (including 401 so session expiry is handled once).
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (isApiError(error)) {
    if (error.status >= 400 && error.status < 500) {
      return false;
    }
    if (error.code === 'AUTHENTICATION_REQUIRED') {
      return false;
    }
  }
  return failureCount < 1;
}
