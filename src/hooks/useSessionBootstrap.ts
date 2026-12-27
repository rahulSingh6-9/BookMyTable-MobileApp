import { useCallback, useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { bootstrapSession } from '@/app/bootstrap';
import { refreshProfile } from '@/app/session';
import { useAuthStore } from '@/stores/authStore';

/** Runs the cold-start session bootstrap once and exposes `retry`. */
export function useSessionBootstrap(): { retry: () => void; retrying: boolean } {
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    void bootstrapSession();
  }, []);

  const retry = useCallback(() => {
    setRetrying(true);
    void bootstrapSession().finally(() => setRetrying(false));
  }, []);

  return { retry, retrying };
}

/** Refreshes the profile when the app returns to the foreground. */
export function useAppStateRefresh(): void {
  useEffect(() => {
    let previous: AppStateStatus =
      (AppState.currentState as AppStateStatus | null | undefined) ?? 'active';
    const subscription = AppState.addEventListener('change', next => {
      const cameToForeground = previous !== 'active' && next === 'active';
      previous = next;
      if (cameToForeground && useAuthStore.getState().status === 'signedIn') {
        void refreshProfile().catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, []);
}
