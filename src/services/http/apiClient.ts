import axios, {
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { API_URL, REQUEST_TIMEOUT_MS } from '@/config/env';
import { logger } from '@/utils/logger';
import { ApiError, normalizeError, parseFieldErrors } from './ApiError';
import { sessionEvents } from './sessionEvents';
import { tokenStore } from './tokenStore';

/** Single Axios instance for the whole app. */
export const apiClient = axios.create({
  baseURL: API_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

/**
 * Public auth endpoints never trigger the global session-expiry event
 * (a wrong password is a form error, not an expired session).
 */
const AUTH_FREE_PATHS = [
  '/auth/login/web',
  '/auth/login/admin',
  '/auth/signup',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-reset-token',
  '/auth/google',
];

function isAuthFreeRequest(url: string | undefined): boolean {
  if (!url) {
    return false;
  }
  const path = url.split('?')[0] ?? url;
  return AUTH_FREE_PATHS.some(freePath => path === freePath || path.endsWith(freePath));
}

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStore.getCachedToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

apiClient.interceptors.response.use(
  response => {
    const data: unknown = response.data;
    if (
      data !== null &&
      typeof data === 'object' &&
      !Array.isArray(data) &&
      (data as { success?: unknown }).success === false
    ) {
      // Backend quirk: some failures arrive as HTTP 200 with success:false.
      const body = data as { message?: unknown; code?: unknown; errors?: unknown };
      return Promise.reject(
        new ApiError(typeof body.message === 'string' ? body.message : 'Request failed', {
          status: response.status,
          code: typeof body.code === 'string' ? body.code : undefined,
          fieldErrors: parseFieldErrors(body.errors),
          raw: data,
        }),
      );
    }
    return response;
  },
  (error: unknown) => {
    const apiError = normalizeError(error);
    const config = axios.isAxiosError(error)
      ? (error.config as AxiosRequestConfig | undefined)
      : undefined;

    if (apiError.status === 401 && !isAuthFreeRequest(config?.url)) {
      sessionEvents.emitSessionExpired();
    }

    logger.debug('API error', apiError.status, apiError.code, config?.method, config?.url);
    return Promise.reject(apiError);
  },
);

/** Returns the response body (for envelopes or top-level payloads). */
export async function getRaw<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.get<T>(url, config);
  return response.data;
}

export async function postRaw<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  const response = await apiClient.post<T>(url, data, config);
  return response.data;
}

export async function patchRaw<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  const response = await apiClient.patch<T>(url, data, config);
  return response.data;
}

export async function putRaw<T>(
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  const response = await apiClient.put<T>(url, data, config);
  return response.data;
}

export async function deleteRaw<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.delete<T>(url, config);
  return response.data;
}

/** Unwraps the standard `{ success, message?, data }` envelope. */
async function unwrapEnvelope<T>(request: Promise<AxiosResponse<{ data: T }>>): Promise<T> {
  const response = await request;
  return response.data.data;
}

export function get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  return unwrapEnvelope<T>(apiClient.get<{ data: T }>(url, config));
}

export function post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return unwrapEnvelope<T>(apiClient.post<{ data: T }>(url, data, config));
}

export function patch<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return unwrapEnvelope<T>(apiClient.patch<{ data: T }>(url, data, config));
}

export function put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
  return unwrapEnvelope<T>(apiClient.put<{ data: T }>(url, data, config));
}

export function del<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  return unwrapEnvelope<T>(apiClient.delete<{ data: T }>(url, config));
}
