import React from 'react';
import { act, waitFor } from '@testing-library/react-native';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/services/http/apiClient';
import { sessionEvents } from '@/services/http/sessionEvents';
import { resetSocketForTests } from '@/services/socket/socketClient';
import { queryClient } from '@/app/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { useToastStore } from '@/stores/toastStore';
import {
  addFavoriteOptimistic,
  removeFavoriteOptimistic,
} from '@/features/favorites/favoriteActions';
import { FavoritesSync } from '@/features/favorites/FavoritesSync';
import { renderWithProviders } from '@/utils/test-utils/render';

const mock = new MockAdapter(apiClient);

const USER = { id: 'user-1', name: 'Asha Rao', email: 'asha@example.com', roles: ['customer'] };

beforeEach(() => {
  mock.reset();
  sessionEvents.resetForTests();
  resetSocketForTests();
  queryClient.clear();
  useAuthStore.getState().reset();
  useFavoritesStore.getState().reset();
  useToastStore.getState().clear();
});

afterAll(() => {
  mock.restore();
});

describe('favoriteActions', () => {
  it('adds optimistically and keeps the id on success', async () => {
    mock.onPost('/users/favorites/branch-1').reply(200, { success: true, restaurantId: 'branch-1' });
    await expect(addFavoriteOptimistic('branch-1')).resolves.toBe(true);
    expect(useFavoritesStore.getState().ids).toEqual(['branch-1']);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it('treats "already in your favorites" as success', async () => {
    mock.onPost('/users/favorites/branch-1').reply(500, {
      success: false,
      message: 'Restaurant is already in your favorites',
    });
    await expect(addFavoriteOptimistic('branch-1')).resolves.toBe(true);
    expect(useFavoritesStore.getState().ids).toEqual(['branch-1']);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it('rolls back and shows a toast when adding fails', async () => {
    mock.onPost('/users/favorites/branch-1').networkError();
    await expect(addFavoriteOptimistic('branch-1')).resolves.toBe(false);
    expect(useFavoritesStore.getState().ids).toEqual([]);
    expect(useToastStore.getState().toasts[0]).toMatchObject({
      type: 'error',
      message: "Can't reach BookMyTable. Check your internet connection and try again.",
    });
  });

  it('removes optimistically and treats 404 as already removed', async () => {
    useFavoritesStore.getState().setIds(['branch-1', 'branch-2']);
    mock.onDelete('/users/favorites/branch-1').reply(404, { success: false, message: 'Favorite not found' });
    await expect(removeFavoriteOptimistic('branch-1')).resolves.toBe(true);
    expect(useFavoritesStore.getState().ids).toEqual(['branch-2']);
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it('restores the id when removing fails', async () => {
    useFavoritesStore.getState().setIds(['branch-1']);
    mock.onDelete('/users/favorites/branch-1').reply(500, { success: false, message: 'Internal Server Error' });
    await expect(removeFavoriteOptimistic('branch-1')).resolves.toBe(false);
    expect(useFavoritesStore.getState().ids).toEqual(['branch-1']);
    expect(useToastStore.getState().toasts[0]?.type).toBe('error');
  });
});

describe('FavoritesSync', () => {
  it('hydrates favorites from GET /users/favorites when signed in', async () => {
    useAuthStore.getState().setSignedOut();
    mock.onGet('/users/favorites').reply(200, {
      success: true,
      data: [
        { restaurantId: 'branch-a', name: 'A' },
        { restaurantId: 'branch-b', name: 'B' },
        { restaurantId: 'branch-a', name: 'A duplicate' },
      ],
    });

    renderWithProviders(<FavoritesSync />);
    expect(mock.history.get).toHaveLength(0);

    act(() => {
      useAuthStore.getState().setSignedIn(USER);
    });

    await waitFor(() => {
      expect(useFavoritesStore.getState().ids).toEqual(['branch-a', 'branch-b']);
    });
    expect(useFavoritesStore.getState().hydrated).toBe(true);
  });

  it('applies a favorite tapped while signed out once the list is ready', async () => {
    useAuthStore.getState().setSignedOut();
    mock.onGet('/users/favorites').reply(200, { success: true, data: [] });
    mock.onPost('/users/favorites/branch-z').reply(200, { success: true, restaurantId: 'branch-z' });

    renderWithProviders(<FavoritesSync />);

    act(() => {
      useFavoritesStore.getState().setPendingFavoriteId('branch-z');
      useAuthStore.getState().setSignedIn(USER);
    });

    await waitFor(() => {
      expect(useFavoritesStore.getState().ids).toContain('branch-z');
    });
    expect(useFavoritesStore.getState().pendingFavoriteId).toBeNull();
    expect(mock.history.post.filter(request => request.url === '/users/favorites/branch-z')).toHaveLength(1);
  });

  it('marks the list hydrated when the request fails and resets on sign out', async () => {
    useAuthStore.getState().setSignedOut();
    mock.onGet('/users/favorites').reply(500, { success: false, message: 'Internal Server Error' });

    renderWithProviders(<FavoritesSync />);
    act(() => {
      useAuthStore.getState().setSignedIn(USER);
    });

    await waitFor(() => {
      expect(useFavoritesStore.getState().hydrated).toBe(true);
    });

    useFavoritesStore.getState().setIds(['branch-a']);
    act(() => {
      useAuthStore.getState().setSignedOut();
    });
    await waitFor(() => {
      expect(useFavoritesStore.getState().ids).toEqual([]);
      expect(useFavoritesStore.getState().hydrated).toBe(false);
    });
  });
});
