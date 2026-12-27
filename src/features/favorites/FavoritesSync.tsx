import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getFavorites } from '@/api/users.api';
import { qk } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/authStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { logger } from '@/utils/logger';
import { addFavoriteOptimistic } from './favoriteActions';

/**
 * Loads `GET /users/favorites` whenever a user is signed in and mirrors the
 * canonical branch ids into the favorites store. Also applies a favorite the
 * user tapped while signed out once both the session and the list are ready.
 * Renders nothing.
 */
export function FavoritesSync(): null {
  const status = useAuthStore(state => state.status);
  const userId = useAuthStore(state => state.user?.id ?? null);
  const signedIn = status === 'signedIn';
  const hydrated = useFavoritesStore(state => state.hydrated);
  const pendingFavoriteId = useFavoritesStore(state => state.pendingFavoriteId);

  const previousStatus = useRef(status);
  useEffect(() => {
    if (previousStatus.current === 'signedIn' && status !== 'signedIn') {
      useFavoritesStore.getState().reset();
    }
    previousStatus.current = status;
  }, [status]);

  const query = useQuery({
    queryKey: [...qk.favorites(), userId],
    queryFn: getFavorites,
    enabled: signedIn,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!signedIn || !query.isSuccess || query.dataUpdatedAt === 0) {
      return;
    }
    const ids = query.data
      .map(card => card.restaurantId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0);
    useFavoritesStore.getState().setIds(ids);
  }, [signedIn, query.isSuccess, query.dataUpdatedAt, query.data]);

  useEffect(() => {
    if (signedIn && query.isError && !query.isFetching) {
      logger.warn('Favorites could not be loaded; continuing with local state');
      useFavoritesStore.getState().markHydrated();
    }
  }, [signedIn, query.isError, query.isFetching]);

  useEffect(() => {
    if (!signedIn || !hydrated || !pendingFavoriteId) {
      return;
    }
    const targetId = pendingFavoriteId;
    useFavoritesStore.getState().setPendingFavoriteId(null);
    if (useFavoritesStore.getState().ids.includes(targetId)) {
      return;
    }
    void addFavoriteOptimistic(targetId);
  }, [signedIn, hydrated, pendingFavoriteId]);

  return null;
}
