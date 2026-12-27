import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@/utils/logger';

export const STORAGE_KEYS = {
  location: 'bmt.location.v1',
  recentSearches: 'bmt.recentSearches.v1',
  profileSnapshot: 'bmt.profile.v1',
} as const;

export async function getJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  } catch (error) {
    logger.warn('Storage read failed', key, error instanceof Error ? error.message : 'unknown');
    return null;
  }
}

export async function setJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    logger.warn('Storage write failed', key, error instanceof Error ? error.message : 'unknown');
  }
}

export async function removeKey(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (error) {
    logger.warn('Storage remove failed', key, error instanceof Error ? error.message : 'unknown');
  }
}

/** Minimal non-sensitive profile snapshot so the app can open offline. */
export interface ProfileSnapshot {
  _id: string;
  name: string;
  email: string;
  roles: string[];
  avatar?: string | null;
}

export async function saveProfileSnapshot(snapshot: ProfileSnapshot): Promise<void> {
  await setJson(STORAGE_KEYS.profileSnapshot, snapshot);
}

export async function loadProfileSnapshot(): Promise<ProfileSnapshot | null> {
  const snapshot = await getJson<Partial<ProfileSnapshot>>(STORAGE_KEYS.profileSnapshot);
  if (
    !snapshot ||
    typeof snapshot._id !== 'string' ||
    typeof snapshot.name !== 'string' ||
    typeof snapshot.email !== 'string'
  ) {
    return null;
  }
  return {
    _id: snapshot._id,
    name: snapshot.name,
    email: snapshot.email,
    roles: Array.isArray(snapshot.roles)
      ? snapshot.roles.filter((role): role is string => typeof role === 'string')
      : [],
    avatar: typeof snapshot.avatar === 'string' ? snapshot.avatar : null,
  };
}

export async function clearProfileSnapshot(): Promise<void> {
  await removeKey(STORAGE_KEYS.profileSnapshot);
}

export const MAX_RECENT_SEARCHES = 8;

/** Adds a query to the front of the recent-search list, deduped and capped. */
export function mergeRecentSearch(
  existing: string[],
  query: string,
  max: number = MAX_RECENT_SEARCHES,
): string[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return existing;
  }
  const lower = trimmed.toLowerCase();
  const rest = existing.filter(item => item.toLowerCase() !== lower);
  return [trimmed, ...rest].slice(0, max);
}

export async function loadRecentSearches(): Promise<string[]> {
  const stored = await getJson<unknown>(STORAGE_KEYS.recentSearches);
  if (!Array.isArray(stored)) {
    return [];
  }
  return stored.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

export async function saveRecentSearch(query: string): Promise<string[]> {
  const existing = await loadRecentSearches();
  const merged = mergeRecentSearch(existing, query);
  await setJson(STORAGE_KEYS.recentSearches, merged);
  return merged;
}

export async function clearRecentSearches(): Promise<void> {
  await removeKey(STORAGE_KEYS.recentSearches);
}
