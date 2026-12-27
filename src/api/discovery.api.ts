import { get, getRaw } from '@/services/http/apiClient';
import type {
  DiscoveryRestaurant,
  HomeSection,
  NearbyRestaurant,
  RestaurantDetail,
  RestaurantMenu,
  SearchPagination,
  SearchResult,
} from './types';

export interface HomeSectionsParams {
  city?: string;
  area?: string;
  lat?: number;
  lng?: number;
}

export interface SearchRestaurantsParams {
  q?: string;
  city?: string;
  area?: string;
  cuisine?: string;
  lat?: number;
  lng?: number;
  page?: number;
  limit?: number;
}

export interface NearbyRestaurantsParams {
  lat: number;
  lng: number;
  /** Metres; backend accepts 500–50000 (default 10000). */
  radius?: number;
  /** 1–50 (default 20). */
  limit?: number;
  cuisine?: string;
  minRating?: number;
  sort?: 'nearest' | 'rating';
}

function compactParams(params: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  Object.keys(params).forEach(key => {
    const value = params[key];
    if (value !== undefined && value !== null && value !== '') {
      result[key] = value;
    }
  });
  return result;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function isValidCoordinate(latitude: unknown, longitude: unknown): boolean {
  return (
    isFiniteNumber(latitude) &&
    isFiniteNumber(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * GET /discovery/homepage-sections
 * With lat/lng the backend geo-weights the trending section only; city/area
 * filter every section.
 */
export async function getHomepageSections(
  params: HomeSectionsParams = {},
): Promise<HomeSection[]> {
  const query: Record<string, unknown> = compactParams({
    city: params.city?.trim(),
    area: params.area?.trim(),
  });
  if (isValidCoordinate(params.lat, params.lng)) {
    query.lat = params.lat;
    query.lng = params.lng;
  }
  const sections = await get<HomeSection[]>('/discovery/homepage-sections', { params: query });
  return Array.isArray(sections) ? sections : [];
}

/**
 * GET /discovery/search — server-side paginated search.
 * Supported filters: q, city, area, cuisine, lat/lng. Sorting/min rating are
 * not supported by this endpoint (audit Q-12); page/limit are clamped here
 * because the backend does not validate them.
 */
export async function searchRestaurants(
  params: SearchRestaurantsParams = {},
): Promise<SearchResult> {
  const page = Math.max(1, Math.floor(Number(params.page) || 1));
  const limit = Math.min(50, Math.max(1, Math.floor(Number(params.limit) || 20)));
  const query = compactParams({
    q: params.q?.trim(),
    city: params.city?.trim(),
    area: params.area?.trim(),
    cuisine: params.cuisine?.trim(),
    lat: isFiniteNumber(params.lat) ? params.lat : undefined,
    lng: isFiniteNumber(params.lng) ? params.lng : undefined,
    page,
    limit,
  });
  const body = await getRaw<{
    success?: boolean;
    data?: DiscoveryRestaurant[];
    pagination?: Partial<SearchPagination>;
  }>('/discovery/search', { params: query });
  const total = Number(body?.pagination?.total ?? 0);
  const responsePage = Number(body?.pagination?.page ?? page);
  const pages = Number(body?.pagination?.pages ?? 0);
  return {
    items: Array.isArray(body?.data) ? body.data : [],
    pagination: {
      total: Number.isFinite(total) ? total : 0,
      page: Number.isFinite(responsePage) && responsePage > 0 ? responsePage : page,
      pages: Number.isFinite(pages) ? pages : 0,
    },
  };
}

/**
 * GET /discovery/nearby — requires lat/lng; supports radius, cuisine,
 * minRating and sort (nearest | rating).
 */
export async function getNearbyRestaurants(
  params: NearbyRestaurantsParams,
): Promise<NearbyRestaurant[]> {
  if (!isValidCoordinate(params.lat, params.lng)) {
    throw new Error('Valid latitude and longitude are required for nearby search.');
  }
  const radius = Math.min(50000, Math.max(500, Math.floor(Number(params.radius) || 10000)));
  const limit = Math.min(50, Math.max(1, Math.floor(Number(params.limit) || 20)));
  const query = compactParams({
    lat: params.lat,
    lng: params.lng,
    radius,
    limit,
    cuisine: params.cuisine?.trim(),
    minRating:
      isFiniteNumber(params.minRating) && params.minRating > 0 ? params.minRating : undefined,
    sort: params.sort === 'rating' ? 'rating' : 'nearest',
  });
  const body = await getRaw<{ success?: boolean; data?: NearbyRestaurant[] }>(
    '/discovery/nearby',
    { params: query },
  );
  return Array.isArray(body?.data) ? body.data : [];
}

/** GET /discovery/cities */
export async function getCities(): Promise<string[]> {
  const cities = await get<string[]>('/discovery/cities');
  return Array.isArray(cities) ? cities.filter(c => typeof c === 'string' && c.trim()) : [];
}

/** GET /discovery/areas?city=... */
export async function getAreas(city: string): Promise<string[]> {
  const trimmed = city.trim();
  if (!trimmed) {
    return [];
  }
  const areas = await get<string[]>('/discovery/areas', { params: { city: trimmed } });
  return Array.isArray(areas) ? areas.filter(a => typeof a === 'string' && a.trim()) : [];
}

/** GET /discovery/:idOrSlug — accepts discovery id, branch id or slug. */
export function getRestaurant(idOrSlug: string): Promise<RestaurantDetail> {
  return get<RestaurantDetail>(`/discovery/${encodeURIComponent(idOrSlug)}`);
}

/** GET /discovery/:idOrSlug/menu */
export async function getRestaurantMenu(idOrSlug: string): Promise<RestaurantMenu> {
  const menu = await get<RestaurantMenu>(`/discovery/${encodeURIComponent(idOrSlug)}/menu`);
  return {
    categories: Array.isArray(menu?.categories) ? menu.categories : [],
    items: Array.isArray(menu?.items) ? menu.items : [],
  };
}
