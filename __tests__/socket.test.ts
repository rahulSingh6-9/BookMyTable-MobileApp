import * as socketIoClient from 'socket.io-client';
import { logger } from '@/utils/logger';
import { tokenStore } from '@/services/http/tokenStore';
import { SOCKET_URL } from '@/config/env';
import {
  connectSocket,
  disconnectSocket,
  joinRestaurantRoom,
  joinUserRoom,
  leaveRestaurantRoom,
  onSocketEvent,
  resetSocketForTests,
} from '@/services/socket/socketClient';

type FakeSocket = {
  connected: boolean;
  on: jest.Mock;
  off: jest.Mock;
  removeAllListeners: jest.Mock;
  emit: jest.Mock;
  connect: jest.Mock;
  disconnect: jest.Mock;
  __trigger: (event: string, payload?: unknown) => void;
};

const socketModule = socketIoClient as unknown as {
  io: jest.Mock;
  __getSocket: () => FakeSocket;
  __reset: () => void;
};

beforeEach(() => {
  resetSocketForTests();
  tokenStore.resetCacheForTests();
  socketModule.__reset();
  socketModule.io.mockClear();
  (logger.warn as jest.Mock).mockClear();
  (logger.debug as jest.Mock).mockClear();
});

afterAll(() => {
  resetSocketForTests();
});

describe('socketClient', () => {
  it('uses the production origin with bounded exponential backoff and the existing event contract', () => {
    connectSocket();

    expect(socketModule.io).toHaveBeenCalledTimes(1);
    const [url, options] = socketModule.io.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe(SOCKET_URL);
    expect(options).toMatchObject({
      autoConnect: false,
      transports: ['websocket'],
      reconnection: true,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 30000,
      randomizationFactor: 0.5,
      reconnectionAttempts: 10,
      timeout: 15000,
    });
  });

  it('sends the latest session JWT in Socket.IO handshake auth on connect and reconnect', async () => {
    await tokenStore.saveToken('jwt-first');
    connectSocket();

    const [, options] = socketModule.io.mock.calls[0] as [
      string,
      { auth: (cb: (data: { token?: string }) => void) => void },
    ];
    const callback = jest.fn();

    options.auth(callback);
    expect(callback).toHaveBeenLastCalledWith({ token: 'jwt-first' });

    await tokenStore.saveToken('jwt-refreshed');
    options.auth(callback);
    expect(callback).toHaveBeenLastCalledWith({ token: 'jwt-refreshed' });
  });

  it('omits auth token when no session token is available', () => {
    connectSocket();
    const [, options] = socketModule.io.mock.calls[0] as [
      string,
      { auth: (cb: (data: { token?: string }) => void) => void },
    ];
    const callback = jest.fn();
    options.auth(callback);
    expect(callback).toHaveBeenLastCalledWith({});
  });

  it('re-joins user and restaurant rooms after connecting and preserves event names', () => {
    connectSocket();
    const fake = socketModule.__getSocket();

    joinUserRoom('user-1');
    joinRestaurantRoom('rest-1');
    joinRestaurantRoom('rest-2');
    fake.__trigger('connect');

    expect(fake.emit).toHaveBeenCalledWith('join_user', 'user-1');
    expect(fake.emit).toHaveBeenCalledWith('join_restaurant', 'rest-1');
    expect(fake.emit).toHaveBeenCalledWith('join_restaurant', 'rest-2');

    leaveRestaurantRoom('rest-1');
    expect(fake.emit).toHaveBeenCalledWith('leave_restaurant', 'rest-1');

    const handler = jest.fn();
    const unsubscribe = onSocketEvent('table:availability_changed', handler);
    const payload = { restaurantId: 'rest-1', tableIds: ['t1'], status: 'held' };
    fake.__trigger('table:availability_changed', payload);
    expect(handler).toHaveBeenCalledWith(payload);

    unsubscribe();
    fake.__trigger('table:availability_changed', payload);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('re-joins user and restaurant rooms and refreshes auth after a reconnect', async () => {
    await tokenStore.saveToken('jwt-before-reconnect');
    connectSocket();
    const fake = socketModule.__getSocket();
    joinUserRoom('user-1');
    joinRestaurantRoom('rest-1');
    fake.__trigger('connect');
    fake.emit.mockClear();

    const [, options] = socketModule.io.mock.calls[0] as [
      string,
      { auth: (cb: (data: { token?: string }) => void) => void },
    ];
    await tokenStore.saveToken('jwt-after-reconnect');
    const authCallback = jest.fn();
    options.auth(authCallback);
    expect(authCallback).toHaveBeenLastCalledWith({ token: 'jwt-after-reconnect' });

    fake.__trigger('connect');
    expect(fake.emit).toHaveBeenCalledWith('join_user', 'user-1');
    expect(fake.emit).toHaveBeenCalledWith('join_restaurant', 'rest-1');
  });

  it('logs one sanitized diagnostic for repeated identical connection failures', () => {
    connectSocket();
    const fake = socketModule.__getSocket();
    const error = Object.assign(new Error('websocket error'), {
      type: 'TransportError',
      description: { status: 404 },
      context: { status: 404, headers: { authorization: 'Bearer super-secret-jwt' } },
    });

    fake.__trigger('connect_error', error);
    fake.__trigger('connect_error', error);
    fake.__trigger('connect_error', error);

    expect(logger.warn).toHaveBeenCalledTimes(1);
    const [message, diagnostics] = (logger.warn as jest.Mock).mock.calls[0] as [
      string,
      Record<string, unknown>,
    ];
    expect(message).toBe('Socket connection failed');
    expect(diagnostics).toMatchObject({
      url: SOCKET_URL,
      message: 'websocket error',
      type: 'TransportError',
      status: 404,
      attempt: 1,
    });
    expect(JSON.stringify(diagnostics)).not.toContain('super-secret-jwt');
    expect(JSON.stringify(diagnostics)).not.toContain('authorization');
  });

  it('throttles long failure streaks, reports the final retry failure, and resets after a connect', () => {
    connectSocket();
    const fake = socketModule.__getSocket();
    const error = Object.assign(new Error('websocket error'), { type: 'TransportError' });

    for (let attempt = 0; attempt < 5; attempt += 1) {
      fake.__trigger('connect_error', error);
    }
    expect(logger.warn).toHaveBeenCalledTimes(2);
    expect((logger.warn as jest.Mock).mock.calls[1]?.[1]).toMatchObject({ attempt: 5 });

    fake.__trigger('reconnect_failed');
    expect(logger.warn).toHaveBeenLastCalledWith(
      'Socket real-time updates unavailable',
      expect.objectContaining({ url: SOCKET_URL, attempts: 5 }),
    );

    fake.__trigger('connect');
    expect(logger.debug).toHaveBeenCalledWith(
      'Socket connected',
      expect.objectContaining({ url: SOCKET_URL, recovered: true }),
    );

    (logger.warn as jest.Mock).mockClear();
    fake.__trigger('connect_error', error);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect((logger.warn as jest.Mock).mock.calls[0]?.[1]).toMatchObject({ attempt: 1 });
  });

  it('stops tracking rooms after disconnect and never throws on a failed handshake', () => {
    connectSocket();
    const first = socketModule.__getSocket();
    joinUserRoom('user-1');
    joinRestaurantRoom('rest-1');

    expect(() => first.__trigger('connect_error', new Error('websocket error'))).not.toThrow();

    disconnectSocket();
    socketModule.__reset();
    socketModule.io.mockClear();
    connectSocket();
    const second = socketModule.__getSocket();
    second.__trigger('connect');

    expect(second.emit).not.toHaveBeenCalledWith('join_user', 'user-1');
    expect(second.emit).not.toHaveBeenCalledWith('join_restaurant', 'rest-1');
  });
});
