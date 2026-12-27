export const logger = {
  debug(...args: unknown[]): void {
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log('[BMT]', ...args);
    }
  },
  warn(...args: unknown[]): void {
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.warn('[BMT]', ...args);
    }
  },
};
