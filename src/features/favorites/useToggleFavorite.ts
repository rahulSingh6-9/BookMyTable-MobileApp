import { useCallback } from 'react';
import { useRootNavigation } from '@/navigation/helpers';
import { useAuthStore } from '@/stores/authStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { addFavoriteOptimistic, removeFavoriteOptimistic } from './favoriteActions';

/**
 * Favorite toggle shared by restaurant cards and the detail header.
 *
 * Signed out: remembers the intended favorite and pushes Login (origin
 * "browse"); FavoritesSync applies it once the user is signed in and the
 * favorites list is hydrated.
 */
export function useToggleFavorite() {
  const navigation = useRootNavigation();
  const ids = useFavoritesStore(state => state.ids);

  const toggleFavorite = useCallback(
    async (restaurantId: string | null | undefined) => {
      if (!restaurantId) {
        return;
      }
      if (useAuthStore.getState().status !== 'signedIn') {
        useFavoritesStore.getState().setPendingFavoriteId(restaurantId);
        navigation.navigate('Login', { origin: 'browse' });
        return;
      }
      const isFavorite = useFavoritesStore.getState().ids.includes(restaurantId);
      if (isFavorite) {
        await removeFavoriteOptimistic(restaurantId);
      } else {
        await addFavoriteOptimistic(restaurantId);
      }
    },
    [navigation],
  );

  const isFavorite = useCallback(
    (restaurantId: string | null | undefined) =>
      Boolean(restaurantId) && ids.includes(restaurantId as string),
    [ids],
  );

  return { toggleFavorite, isFavorite };
}
