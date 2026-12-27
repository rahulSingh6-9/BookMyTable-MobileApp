import { deleteRaw, get, patch, postRaw } from '@/services/http/apiClient';
import type { FavoriteCard, UserProfile } from './types';

/** GET /users/me — full profile plus computed loyalty summary. */
export function getMe(): Promise<UserProfile> {
  return get<UserProfile>('/users/me');
}

/** PATCH /users/me — partial profile update. */
export function updateProfile(payload: { name?: string }): Promise<UserProfile> {
  return patch<UserProfile>('/users/me', payload);
}

/** GET /users/favorites — cards for the signed-in user's saved restaurants. */
export async function getFavorites(): Promise<FavoriteCard[]> {
  const result = await get<FavoriteCard[]>('/users/favorites');
  return Array.isArray(result) ? result : [];
}

/** POST /users/favorites/:restaurantId — accepts branch id, discovery id or slug. */
export async function addFavorite(
  restaurantId: string,
): Promise<{ restaurantId?: string }> {
  const body = await postRaw<{ success?: boolean; restaurantId?: string }>(
    `/users/favorites/${encodeURIComponent(restaurantId)}`,
  );
  return { restaurantId: typeof body?.restaurantId === 'string' ? body.restaurantId : undefined };
}

/** DELETE /users/favorites/:restaurantId */
export async function removeFavorite(restaurantId: string): Promise<void> {
  await deleteRaw<{ success?: boolean }>(`/users/favorites/${encodeURIComponent(restaurantId)}`);
}
