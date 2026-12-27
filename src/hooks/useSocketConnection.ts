import { useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';
import {
  connectSocket,
  disconnectSocket,
  joinUserRoom,
} from '@/services/socket/socketClient';

/**
 * Keeps the Socket.IO connection aligned with auth state: connected and
 * joined to the user room while signed in, disconnected when signed out.
 */
export function useSocketConnection(): void {
  const status = useAuthStore(state => state.status);
  const userId = useAuthStore(state => state.user?.id ?? null);

  useEffect(() => {
    if (status === 'signedIn' && userId) {
      connectSocket();
      joinUserRoom(userId);
      return;
    }
    if (status === 'signedOut') {
      disconnectSocket();
    }
  }, [status, userId]);

  useEffect(() => {
    return () => {
      disconnectSocket();
    };
  }, []);
}
