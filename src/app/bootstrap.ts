import { getMe } from '@/api/users.api';
import { tokenStore } from '@/services/http/tokenStore';
import { clearProfileSnapshot, loadProfileSnapshot } from '@/services/storage/storage';
import { useAuthStore } from '@/stores/authStore';
import { toAuthUser } from '@/stores/authFlowStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { logger } from '@/utils/logger';
import { queryClient } from './queryClient';
import { applyProfile, clearLocalSession, isSessionRejectedError } from './session';

/**
 * Cold-start session resolution:
 *
 * - No token → signed out.
 * - Token + cached profile → signed in immediately (optimistic) and refresh
 *   `/users/me` in the background. Rejected credentials sign out; network
 *   failures keep the cached session usable offline.
 * - Token without cached profile → must confirm with `/users/me` first. On a
 *   network failure the splash stays up with a retry issue instead of
 *   guessing.
 */
export async function bootstrapSession(): Promise<void> {
  useAuthStore.getState().setBootstrapping();

  let token: string | null = null;
  try {
    token = await tokenStore.getToken();
  } catch {
    token = null;
  }

  if (!token) {
    useAuthStore.getState().setSignedOut();
    return;
  }

  const snapshot = await loadProfileSnapshot();

  if (snapshot) {
    useAuthStore
      .getState()
      .setSignedIn(
        toAuthUser({
          _id: snapshot._id,
          name: snapshot.name,
          email: snapshot.email,
          roles: snapshot.roles,
          avatar: snapshot.avatar ?? null,
        }),
      );

    try {
      const profile = await getMe();
      await applyProfile(profile);
    } catch (error) {
      if (isSessionRejectedError(error)) {
        // A 401 already triggered the global session-expiry listener; for
        // other 4xx responses (or if the listener is not mounted yet) tear
        // down locally without showing the expiry toast.
        if (useAuthStore.getState().status === 'signedIn') {
          await clearLocalSession();
        }
      } else {
        logger.warn('Profile refresh failed during bootstrap; using cached session');
      }
    }
    return;
  }

  try {
    const profile = await getMe();
    useAuthStore.getState().setSignedIn(
      toAuthUser({
        _id: profile._id,
        name: profile.name,
        email: profile.email,
        roles: profile.roles,
        avatar: profile.avatar ?? profile.profile?.avatar ?? null,
      }),
    );
    await applyProfile(profile);
  } catch (error) {
    if (isSessionRejectedError(error)) {
      queryClient.clear();
      useFavoritesStore.getState().reset();
      await Promise.all([tokenStore.clearToken(), clearProfileSnapshot()]).catch(() => undefined);
      useAuthStore.getState().setSignedOut();
    } else {
      useAuthStore.getState().setBootstrapIssue('network');
    }
  }
}
