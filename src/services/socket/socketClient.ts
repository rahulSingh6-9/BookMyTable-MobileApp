import { io, type Socket } from 'socket.io-client';
import { SOCKET_URL } from '@/config/env';
import { tokenStore } from '@/services/http/tokenStore';
import { logger } from '@/utils/logger';

/**
 * Single app-wide Socket.IO client. The backend uses it for booking and
 * table-availability notifications; socket payloads are only ever used as
 * invalidation hints for REST queries, never as authoritative data.
 *
 * Connection policy:
 * - WebSocket transport only (same path `/socket.io` and default namespace as
 *   the backend/web client). Polling is intentionally not used as a silent
 *   fallback; the production host must support persistent Socket.IO first.
 * - Retries use exponential backoff with jitter and a hard attempt cap, so a
 *   backend/host without Socket.IO support cannot cause a tight retry loop.
 * - Connection failures are logged in a throttled, sanitized form (never
 *   tokens or headers) and never break the REST-backed screens.
 */
const RECONNECTION_ATTEMPTS = 10;
const RECONNECTION_DELAY_MS = 2000;
const RECONNECTION_DELAY_MAX_MS = 30000;
const RANDOMIZATION_FACTOR = 0.5;
const CONNECT_TIMEOUT_MS = 15000;
const FAILURE_LOG_EVERY = 5;

let socket: Socket | null = null;
let joinedUserId: string | null = null;
const joinedRestaurants = new Set<string>();

let failureCount = 0;
let lastFailureKey: string | null = null;

interface SocketErrorLike {
  message?: unknown;
  type?: unknown;
  description?: unknown;
  context?: {
    status?: unknown;
    statusCode?: unknown;
    readyState?: unknown;
  };
}

interface SocketDiagnostics {
  url: string;
  transport: string;
  attempt: number;
  message: string;
  type?: string;
  description?: string;
  status?: number;
  readyState?: string;
}

function shortText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, 200) : undefined;
}

function numeric(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function buildDiagnostics(error: unknown, attempt: number): SocketDiagnostics {
  const err = (error ?? {}) as SocketErrorLike;
  const transportName = socket?.io?.engine?.transport?.name;
  const diagnostics: SocketDiagnostics = {
    url: SOCKET_URL,
    transport: typeof transportName === 'string' ? transportName : 'unknown',
    attempt,
    message: shortText(err.message) ?? 'unknown socket error',
  };
  const type = shortText(err.type);
  const description = shortText(err.description);
  const status = numeric(err.context?.status) ?? numeric(err.context?.statusCode);
  const readyState = shortText(err.context?.readyState);
  if (type) {
    diagnostics.type = type;
  }
  if (description) {
    diagnostics.description = description;
  }
  if (status !== undefined) {
    diagnostics.status = status;
  }
  if (readyState) {
    diagnostics.readyState = readyState;
  }
  return diagnostics;
}

function handleConnectError(error: unknown): void {
  failureCount += 1;
  const diagnostics = buildDiagnostics(error, failureCount);
  const key = `${diagnostics.message}|${diagnostics.type ?? ''}|${diagnostics.status ?? ''}`;
  const isNewFailureKind = key !== lastFailureKey;
  if (isNewFailureKind || failureCount === 1 || failureCount % FAILURE_LOG_EVERY === 0) {
    lastFailureKey = key;
    logger.warn('Socket connection failed', diagnostics);
  }
}

function resetFailureTracking(): void {
  failureCount = 0;
  lastFailureKey = null;
}

function createSocket(): Socket {
  return io(SOCKET_URL, {
    autoConnect: false,
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: RECONNECTION_ATTEMPTS,
    reconnectionDelay: RECONNECTION_DELAY_MS,
    reconnectionDelayMax: RECONNECTION_DELAY_MAX_MS,
    randomizationFactor: RANDOMIZATION_FACTOR,
    timeout: CONNECT_TIMEOUT_MS,
    // Read the latest in-memory JWT on every handshake/reconnect without logging it.
    auth: (cb: (data: { token?: string }) => void) => {
      const token = tokenStore.getCachedToken();
      cb(token ? { token } : {});
    },
  });
}

export function getSocket(): Socket {
  if (!socket) {
    resetFailureTracking();
    socket = createSocket();
    socket.on('connect', () => {
      const recovered = failureCount > 0;
      resetFailureTracking();
      logger.debug('Socket connected', {
        url: SOCKET_URL,
        transport: socket?.io?.engine?.transport?.name ?? 'unknown',
        recovered,
      });
      if (joinedUserId) {
        socket?.emit('join_user', joinedUserId);
      }
      joinedRestaurants.forEach(id => {
        socket?.emit('join_restaurant', id);
      });
    });
    socket.on('connect_error', handleConnectError);
    socket.on('reconnect_attempt', (attempt: number) => {
      logger.debug('Socket reconnect attempt', { url: SOCKET_URL, attempt });
    });
    socket.on('reconnect_failed', () => {
      logger.warn('Socket real-time updates unavailable', {
        url: SOCKET_URL,
        attempts: failureCount || RECONNECTION_ATTEMPTS,
        hint: 'REST-backed screens continue to work; check that the server accepts Socket.IO connections.',
      });
    });
    socket.on('disconnect', (reason: string) => {
      if (reason !== 'io client disconnect') {
        logger.debug('Socket disconnected', { url: SOCKET_URL, reason });
      }
    });
  }
  return socket;
}

export function connectSocket(): Socket {
  const instance = getSocket();
  if (!instance.connected) {
    instance.connect();
  }
  return instance;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  joinedUserId = null;
  joinedRestaurants.clear();
  resetFailureTracking();
}

export function resetSocketForTests(): void {
  disconnectSocket();
}

export function joinUserRoom(userId: string): void {
  joinedUserId = userId;
  const instance = getSocket();
  if (instance.connected) {
    instance.emit('join_user', userId);
  }
}

export function joinRestaurantRoom(restaurantId: string): void {
  joinedRestaurants.add(restaurantId);
  const instance = getSocket();
  if (instance.connected) {
    instance.emit('join_restaurant', restaurantId);
  }
}

export function leaveRestaurantRoom(restaurantId: string): void {
  joinedRestaurants.delete(restaurantId);
  if (socket?.connected) {
    socket.emit('leave_restaurant', restaurantId);
  }
}

export function onSocketEvent<T = unknown>(
  event: string,
  handler: (payload: T) => void,
): () => void {
  const instance = getSocket();
  const listener = (payload: T) => handler(payload);
  instance.on(event, listener);
  return () => {
    instance.off(event, listener);
  };
}
