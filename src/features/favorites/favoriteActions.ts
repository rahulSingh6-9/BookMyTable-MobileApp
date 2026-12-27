import { addFavorite, removeFavorite } from '@/api/users.api';
import { qk } from '@/api/queryKeys';
import { queryClient } from '@/app/queryClient';
import { isApiError } from '@/services/http/ApiError';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { toast } from '@/stores/toastStore';
import { getErrorMessage } from '@/utils/errors';

/**
 * Optimistically adds a favorite (heart on → server). Rolls the store back and
 * shows a toast when the request fails, except for the "already a favorite"
 * case which is treated as success.
 */
export async function addFavoriteOptimistic(restaurantId: string): Promise<boolean> {
  const store = useFavoritesStore.getState();
  if (store.ids.includes(restaurantId)) {
    return true;
  }
  store.addOptimistic(restaurantId);
  try {
    await addFavorite(restaurantId);
    void queryClient.invalidateQueries({ queryKey: qk.favorites() });
    return true;
  } catch (error) {
    if (isApiError(error) && /already in your favorites/i.test(error.message)) {
      return true;
    }
    useFavoritesStore.getState().rollback(restaurantId, false);
    toast.error(getErrorMessage(error));
    return false;
  }
}

/**
 * Optimistically removes a favorite (heart off → server). Rolls back and shows
 * a toast on failure; "not found" is treated as already removed.
 */
export async function removeFavoriteOptimistic(restaurantId: string): Promise<boolean> {
  const store = useFavoritesStore.getState();
  store.removeOptimistic(restaurantId);
  try {
    await removeFavorite(restaurantId);
    void queryClient.invalidateQueries({ queryKey: qk.favorites() });
    return true;
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      return true;
    }
    useFavoritesStore.getState().rollback(restaurantId, true);
    toast.error(getErrorMessage(error));
    return false;
  }
}
