import { create } from 'zustand';

interface FavoritesState {
  /** Canonical branch ids (discovery.restaurantId) saved by the user. */
  ids: string[];
  /** True once the list has been fetched (or reset) for the current session. */
  hydrated: boolean;
  /** Branch id the user tried to favorite while signed out, applied after login. */
  pendingFavoriteId: string | null;
  setIds: (ids: string[]) => void;
  markHydrated: () => void;
  addOptimistic: (id: string) => void;
  removeOptimistic: (id: string) => void;
  rollback: (id: string, wasFavorite: boolean) => void;
  setPendingFavoriteId: (id: string | null) => void;
  reset: () => void;
}

export const useFavoritesStore = create<FavoritesState>(set => ({
  ids: [],
  hydrated: false,
  pendingFavoriteId: null,

  setIds: ids => set({ ids: Array.from(new Set(ids)), hydrated: true }),

  markHydrated: () => set({ hydrated: true }),

  addOptimistic: id =>
    set(state => (state.ids.includes(id) ? state : { ...state, ids: [...state.ids, id] })),

  removeOptimistic: id => set(state => ({ ...state, ids: state.ids.filter(item => item !== id) })),

  rollback: (id, wasFavorite) =>
    set(state => {
      if (wasFavorite) {
        return state.ids.includes(id) ? state : { ...state, ids: [...state.ids, id] };
      }
      return { ...state, ids: state.ids.filter(item => item !== id) };
    }),

  setPendingFavoriteId: pendingFavoriteId => set({ pendingFavoriteId }),

  reset: () => set({ ids: [], hydrated: false, pendingFavoriteId: null }),
}));

export function selectIsFavorite(id: string | null | undefined): (state: FavoritesState) => boolean {
  return state => (id ? state.ids.includes(id) : false);
}
