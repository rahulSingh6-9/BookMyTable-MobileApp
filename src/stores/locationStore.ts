import { create } from 'zustand';
import { STORAGE_KEYS, getJson, removeKey, setJson } from '@/services/storage/storage';

export type LocationSource = 'manual' | 'gps';

interface PersistedLocation {
  city: string | null;
  area: string | null;
  latitude: number | null;
  longitude: number | null;
  source: LocationSource | null;
}

export interface LocationState extends PersistedLocation {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setManual: (params: { city: string; area?: string | null }) => void;
  setGps: (params: { latitude: number; longitude: number }) => void;
  clear: () => void;
  resetForTests: () => void;
}

const INITIAL: PersistedLocation & { hydrated: boolean } = {
  city: null,
  area: null,
  latitude: null,
  longitude: null,
  source: null,
  hydrated: false,
};

function persist(state: PersistedLocation): void {
  void setJson(STORAGE_KEYS.location, {
    city: state.city,
    area: state.area,
    latitude: state.latitude,
    longitude: state.longitude,
    source: state.source,
  });
}

function isFiniteOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

export const useLocationStore = create<LocationState>((set, get) => ({
  ...INITIAL,

  hydrate: async () => {
    const stored = await getJson<Partial<PersistedLocation>>(STORAGE_KEYS.location);
    if (get().hydrated) {
      return;
    }
    if (!stored || typeof stored !== 'object') {
      set({ hydrated: true });
      return;
    }
    const city = typeof stored.city === 'string' && stored.city.trim() ? stored.city : null;
    const area = typeof stored.area === 'string' && stored.area.trim() ? stored.area : null;
    const latitude = isFiniteOrNull(stored.latitude) ? stored.latitude : null;
    const longitude = isFiniteOrNull(stored.longitude) ? stored.longitude : null;
    const source: LocationSource | null =
      stored.source === 'gps' || stored.source === 'manual' ? stored.source : null;
    const hasGps = source === 'gps' && latitude != null && longitude != null;
    set({
      city: hasGps ? null : city,
      area: hasGps ? null : area,
      latitude: hasGps ? latitude : null,
      longitude: hasGps ? longitude : null,
      source: hasGps ? 'gps' : city ? 'manual' : null,
      hydrated: true,
    });
  },

  setManual: ({ city, area }) => {
    const cleanCity = city.trim() || null;
    const cleanArea = area?.trim() || null;
    const next: PersistedLocation = {
      city: cleanCity,
      area: cleanArea,
      latitude: null,
      longitude: null,
      source: cleanCity ? 'manual' : null,
    };
    set(next);
    persist(next);
  },

  setGps: ({ latitude, longitude }) => {
    // GPS replaces manual city/area: no reverse geocoding is available yet.
    const next: PersistedLocation = {
      city: null,
      area: null,
      latitude,
      longitude,
      source: 'gps',
    };
    set(next);
    persist(next);
  },

  clear: () => {
    set({ ...INITIAL, hydrated: true });
    void removeKey(STORAGE_KEYS.location);
  },

  resetForTests: () => {
    set({ ...INITIAL });
  },
}));

/** Human-readable location label for chips and headers. */
export function selectLocationLabel(state: LocationState): string {
  if (state.source === 'gps' && state.latitude != null && state.longitude != null) {
    return 'Near you';
  }
  if (state.area && state.city) {
    return `${state.area}, ${state.city}`;
  }
  return state.city ?? state.area ?? 'Choose location';
}

export function selectHasLocation(state: LocationState): boolean {
  return Boolean(state.city || state.area || (state.latitude != null && state.longitude != null));
}
