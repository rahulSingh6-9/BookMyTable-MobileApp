type SessionExpiredListener = () => void;

const listeners = new Set<SessionExpiredListener>();
const DEDUPE_WINDOW_MS = 1500;
let lastEmittedAt = 0;

/**
 * Single-flight session-expiry signal. Multiple concurrent 401 responses
 * produce at most one expiry event within the dedupe window so background
 * queries cannot trigger a navigation storm.
 */
export const sessionEvents = {
  onSessionExpired(listener: SessionExpiredListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  emitSessionExpired(): void {
    const now = Date.now();
    if (now - lastEmittedAt < DEDUPE_WINDOW_MS) {
      return;
    }
    lastEmittedAt = now;
    listeners.forEach(listener => {
      try {
        listener();
      } catch {
        // Listener failures must never break API error propagation.
      }
    });
  },

  resetForTests(): void {
    listeners.clear();
    lastEmittedAt = 0;
  },
};
