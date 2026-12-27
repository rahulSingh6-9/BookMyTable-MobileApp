/* eslint-env jest */
/**
 * Global Jest setup. Native modules are replaced with small in-memory fakes
 * that keep their default implementations unless a test overrides them with
 * `mock*Once`. Avoid `jest.resetAllMocks()` in tests — prefer `clearAllMocks()`
 * so these implementations survive.
 */

require('react-native-gesture-handler/jestSetup');

jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));

jest.mock('react-native-safe-area-context', () => {
  const mock = require('react-native-safe-area-context/jest/mock');
  return mock.default ?? mock;
});

jest.mock('@gorhom/bottom-sheet', () => require('@gorhom/bottom-sheet/mock'));

jest.mock('@react-native-async-storage/async-storage', () => {
  let store = {};
  const api = {
    getItem: jest.fn(async key => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null)),
    setItem: jest.fn(async (key, value) => {
      store[key] = String(value);
    }),
    removeItem: jest.fn(async key => {
      delete store[key];
    }),
    multiGet: jest.fn(async keys =>
      keys.map(key => [key, Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null]),
    ),
    multiSet: jest.fn(async pairs => {
      pairs.forEach(([key, value]) => {
        store[key] = String(value);
      });
    }),
    multiRemove: jest.fn(async keys => {
      keys.forEach(key => delete store[key]);
    }),
    getAllKeys: jest.fn(async () => Object.keys(store)),
    clear: jest.fn(async () => {
      store = {};
    }),
    __reset() {
      store = {};
    },
    __seed(key, value) {
      store[key] = String(value);
    },
    __dump() {
      return { ...store };
    },
  };
  return { __esModule: true, default: api, ...api };
});

jest.mock('react-native-keychain', () => {
  const store = new Map();
  const DEFAULT_SERVICE = 'default';
  const api = {
    ACCESSIBLE: {
      AFTER_FIRST_UNLOCK: 'AFTER_FIRST_UNLOCK',
      AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY',
      WHEN_UNLOCKED: 'WHEN_UNLOCKED',
    },
    ACCESS_CONTROL: {},
    SECURITY_LEVEL: {},
    STORAGE_TYPE: {},
    getGenericPassword: jest.fn(async (options = {}) => {
      const service = options.service ?? DEFAULT_SERVICE;
      if (!store.has(service)) {
        return false;
      }
      return {
        username: 'bmt_token',
        password: store.get(service),
        service,
        storage: 'mock',
      };
    }),
    setGenericPassword: jest.fn(async (username, password, options = {}) => {
      const service = options.service ?? DEFAULT_SERVICE;
      store.set(service, password);
      return { service, storage: 'mock' };
    }),
    resetGenericPassword: jest.fn(async (options = {}) => {
      const service = options.service ?? DEFAULT_SERVICE;
      return store.delete(service);
    }),
    __resetStore() {
      store.clear();
    },
    __setPassword(password, service = 'com.bookmytable.app.auth') {
      store.set(service, password);
    },
  };
  return { __esModule: true, default: api, ...api };
});

jest.mock('@react-native-community/netinfo', () => {
  const online = { isConnected: true, isInternetReachable: true, type: 'wifi', details: null };
  let state = { ...online };
  const listeners = new Set();
  const api = {
    addEventListener: jest.fn(listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    fetch: jest.fn(async () => ({ ...state })),
    useNetInfo: jest.fn(() => ({ ...state })),
    refresh: jest.fn(async () => ({ ...state })),
    configure: jest.fn(),
    __setState(next) {
      state = { ...state, ...next };
      listeners.forEach(listener => listener({ ...state }));
    },
    __reset() {
      state = { ...online };
      listeners.clear();
    },
  };
  return { __esModule: true, default: api, ...api };
});

jest.mock('@react-native-community/geolocation', () => {
  const listeners = new Set();
  const api = {
    getCurrentPosition: jest.fn((_success, error) => {
      if (typeof error === 'function') {
        error({ code: 2, message: 'Location services are disabled' });
      }
    }),
    watchPosition: jest.fn(() => 0),
    clearWatch: jest.fn(),
    setRNConfiguration: jest.fn(),
    requestAuthorization: jest.fn(),
    addListener: jest.fn(listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
    __emit(position) {
      listeners.forEach(listener => listener(position));
    },
    __clearListeners() {
      listeners.clear();
    },
  };
  return { __esModule: true, default: api, ...api };
});

jest.mock('@/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('socket.io-client', () => {
  const createFakeSocket = () => {
    const socket = {
      connected: false,
      listeners: new Map(),
      on: jest.fn((event, handler) => {
        if (!socket.listeners.has(event)) {
          socket.listeners.set(event, new Set());
        }
        socket.listeners.get(event).add(handler);
        return socket;
      }),
      off: jest.fn((event, handler) => {
        socket.listeners.get(event)?.delete(handler);
        return socket;
      }),
      removeAllListeners: jest.fn(() => {
        socket.listeners.clear();
        return socket;
      }),
      emit: jest.fn(),
      connect: jest.fn(() => {
        socket.connected = true;
        return socket;
      }),
      disconnect: jest.fn(() => {
        socket.connected = false;
        return socket;
      }),
      __trigger(event, payload) {
        socket.listeners.get(event)?.forEach(handler => handler(payload));
      },
    };
    return socket;
  };

  let currentSocket = createFakeSocket();
  const io = jest.fn(() => currentSocket);
  return {
    __esModule: true,
    io,
    Socket: jest.fn(),
    __getSocket: () => currentSocket,
    __reset() {
      currentSocket = createFakeSocket();
    },
  };
});
