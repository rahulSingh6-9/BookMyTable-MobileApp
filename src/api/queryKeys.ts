import type { HomeSectionsParams, NearbyRestaurantsParams, SearchRestaurantsParams } from './discovery.api';
import type { ReviewSort } from './types';

/**
 * Central TanStack Query keys. Prefixes are stable so mutations can
 * invalidate whole groups (e.g. ['favorites'], ['restaurant', slug]).
 */
export const qk = {
  me: () => ['me'] as const,
  favorites: () => ['favorites'] as const,
  homeSections: (params: HomeSectionsParams) => ['discovery', 'home', params] as const,
  search: (params: SearchRestaurantsParams) => ['discovery', 'search', params] as const,
  nearby: (params: NearbyRestaurantsParams) => ['discovery', 'nearby', params] as const,
  cities: () => ['discovery', 'cities'] as const,
  areas: (city: string) => ['discovery', 'areas', city] as const,
  restaurant: (idOrSlug: string) => ['restaurant', idOrSlug] as const,
  menu: (idOrSlug: string) => ['restaurant', idOrSlug, 'menu'] as const,
  restaurantReviews: (restaurantId: string, sort: ReviewSort, limit: number) =>
    ['reviews', restaurantId, sort, limit] as const,
  availability: (branchSlug: string, date: string, guests: number) =>
    ['availability', branchSlug, date, guests] as const,
  myBookings: () => ['bookings', 'my'] as const,
  bookingDetail: (bookingId: string) => ['bookings', 'detail', bookingId] as const,
  bookingQr: (bookingId: string) => ['bookings', 'qr', bookingId] as const,
} as const;
