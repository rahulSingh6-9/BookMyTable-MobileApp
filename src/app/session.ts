import { isApiError } from '@/services/http/ApiError';
import { tokenStore } from '@/services/http/tokenStore';
import { clearProfileSnapshot, saveProfileSnapshot } from '@/services/storage/storage';
import { joinUserRoom, disconnectSocket } from '@/services/socket/socketClient';
import { getMe } from '@/api/users.api';
import type { AuthResult, UserProfile } from '@/api/types';
import { qk } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore, toAuthUser } from '@/stores/authFlowStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { queryClient } from './queryClient';

/** True for 4xx responses that mean "this session/credential is no longer valid". */
export function isSessionRejectedError(error: unknown): boolean {
  return (
    isApiError(error) &&
    error.status >= 400 &&
    error.status < 500 &&
    error.status !== 408 &&
    error.status !== 429
  );
}

/**
 * Records the authenticated user everywhere: auth store, cached profile
 * snapshot, and the Query cache.
 */
export async function applyProfile(profile: UserProfile): Promise<void> {
  const authUser = toAuthUser({
    _id: profile._id,
    name: profile.name,
    email: profile.email,
    roles: profile.roles,
    avatar: profile.avatar ?? profile.profile?.avatar ?? null,
  });
  useAuthStore.getState().setUser(authUser);
  queryClient.setQueryData(qk.me(), profile);
  await saveProfileSnapshot({
    _id: authUser.id,
    name: authUser.name,
    email: authUser.email,
    roles: authUser.roles,
    avatar: authUser.avatar ?? null,
  });
}

/**
 * Persists a freshly issued token and switches the app to signed-in state.
 * Throws SessionStorageError if the token cannot be stored securely — in that
 * case nothing is changed and the caller shows an error instead.
 */
export async function establishSession(result: AuthResult): Promise<void> {
  await tokenStore.saveToken(result.token);

  const auth = useAuthStore.getState();
  const authUser = toAuthUser(result.user);
  auth.setSignedIn(authUser);
  useAuthFlowStore.getState().reset();

  // New account or new session: favorites must be re-fetched for this user.
  useFavoritesStore.getState().reset();
  queryClient.removeQueries({ queryKey: qk.me() });
  queryClient.removeQueries({ queryKey: qk.favorites() });

  await saveProfileSnapshot({
    _id: authUser.id,
    name: authUser.name,
    email: authUser.email,
    roles: authUser.roles,
    avatar: authUser.avatar ?? null,
  });

  joinUserRoom(authUser.id);
}

/**
 * Full local teardown used by logout, session expiry and rejected
 * bootstraps: in-memory query cache, favorites, socket, secure token and
 * cached profile are all cleared, then the app is signed out.
 */
export async function clearLocalSession(): Promise<void> {
  disconnectSocket();
  queryClient.clear();
  useFavoritesStore.getState().reset();
  useAuthFlowStore.getState().reset();
  useAuthStore.getState().setSignedOut();
  await Promise.all([tokenStore.clearToken(), clearProfileSnapshot()]);
}

/** Fetches `/users/me`, applies it to store/cache, and returns the profile. */
export async function refreshProfile(): Promise<UserProfile> {
  const profile = await queryClient.fetchQuery({
    queryKey: qk.me(),
    queryFn: getMe,
    staleTime: 0,
  });
  if (useAuthStore.getState().status === 'signedIn') {
    await applyProfile(profile);
  }
  return profile;
}
