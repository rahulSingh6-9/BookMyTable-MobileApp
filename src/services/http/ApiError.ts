import axios from 'axios';

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorOptions {
  status?: number;
  code?: string;
  fieldErrors?: ApiFieldError[];
  retryAfterSeconds?: number;
  raw?: unknown;
}

/**
 * Normalised error for every failed API call. `status` is 0 for network and
 * timeout failures; `code` is the backend code when supplied.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly fieldErrors?: ApiFieldError[];
  readonly retryAfterSeconds?: number;
  readonly raw?: unknown;

  constructor(message: string, options: ApiErrorOptions = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = options.status ?? 0;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.raw = options.raw;
    Object.setPrototypeOf(this, ApiError.prototype);
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

/** Thrown when the session token cannot be persisted in secure storage. */
export class SessionStorageError extends Error {
  constructor(message = 'Could not save your session securely on this device.') {
    super(message);
    this.name = 'SessionStorageError';
    Object.setPrototypeOf(this, SessionStorageError.prototype);
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseFieldErrors(value: unknown): ApiFieldError[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const parsed: ApiFieldError[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) {
      continue;
    }
    const field = typeof entry.field === 'string' ? entry.field : '';
    const message = typeof entry.message === 'string' ? entry.message : '';
    if (field || message) {
      parsed.push({ field, message });
    }
  }
  return parsed.length ? parsed : undefined;
}

function defaultMessageForStatus(status: number): string {
  if (status === 400) {
    return 'Please check the details and try again.';
  }
  if (status === 401) {
    return 'Please sign in to continue.';
  }
  if (status === 403) {
    return 'You do not have permission to do that.';
  }
  if (status === 404) {
    return 'We could not find what you were looking for.';
  }
  if (status === 409) {
    return 'That just changed — please try again.';
  }
  if (status === 429) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (status >= 500) {
    return 'Something went wrong on our side. Please try again in a moment.';
  }
  return 'Something went wrong. Please try again.';
}

/** Converts any thrown value (Axios error, Error, unknown) into an ApiError. */
export function normalizeError(error: unknown): ApiError {
  if (isApiError(error)) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    const isTimeout = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
    if (!error.response) {
      return new ApiError(
        isTimeout
          ? 'The request timed out. Please try again.'
          : "Can't reach BookMyTable. Check your internet connection and try again.",
        {
          status: 0,
          code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
          raw: error.message,
        },
      );
    }

    const { status, data, headers } = error.response;
    const body = isRecord(data) ? data : {};
    const backendMessage = typeof body.message === 'string' ? body.message.trim() : '';
    const retryAfterHeader =
      headers && typeof headers === 'object'
        ? (headers as Record<string, unknown>)['retry-after']
        : undefined;
    const retryAfterSeconds =
      typeof retryAfterHeader === 'string' && /^\d+$/.test(retryAfterHeader)
        ? Number(retryAfterHeader)
        : typeof retryAfterHeader === 'number'
          ? retryAfterHeader
          : undefined;

    return new ApiError(backendMessage || defaultMessageForStatus(status), {
      status,
      code: typeof body.code === 'string' ? body.code : undefined,
      fieldErrors: parseFieldErrors(body.errors),
      retryAfterSeconds,
      raw: data,
    });
  }

  if (error instanceof Error) {
    return new ApiError(error.message || 'Something went wrong. Please try again.', {
      status: 0,
      raw: error,
    });
  }

  return new ApiError('Something went wrong. Please try again.', { status: 0, raw: error });
}
