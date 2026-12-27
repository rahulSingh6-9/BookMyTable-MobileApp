import { getRaw } from '@/services/http/apiClient';
import type { RestaurantReviewsData, ReviewSort } from './types';

export type { ReviewSort };

export interface RestaurantReviewsParams {
  page?: number;
  limit?: number;
  sort?: ReviewSort;
}

export const REVIEWS_PAGE_SIZE = 10;

/**
 * GET /reviews/restaurant/:restaurantId
 * `restaurantId` must be the BRANCH id (discovery.restaurantId) or branch slug.
 */
export async function getRestaurantReviews(
  restaurantId: string,
  params: RestaurantReviewsParams = {},
): Promise<RestaurantReviewsData> {
  const page = Math.max(1, Math.floor(Number(params.page) || 1));
  const limit = Math.min(50, Math.max(1, Math.floor(Number(params.limit) || REVIEWS_PAGE_SIZE)));
  const sort: ReviewSort =
    params.sort === 'highest' || params.sort === 'lowest' ? params.sort : 'newest';
  const body = await getRaw<{ success?: boolean; data?: Partial<RestaurantReviewsData> }>(
    `/reviews/restaurant/${encodeURIComponent(restaurantId)}`,
    { params: { page, limit, sort } },
  );
  const data = body?.data ?? {};
  const reviews = Array.isArray(data.reviews) ? data.reviews : [];
  const rawPagination = data.pagination;
  const total = Number(rawPagination?.total ?? 0) || 0;
  const responsePage = Number(rawPagination?.page ?? page) || page;
  const responseLimit = Number(rawPagination?.limit ?? limit) || limit;
  const totalPages = Number(rawPagination?.totalPages ?? 0) || 0;
  return {
    restaurantId: data.restaurantId,
    restaurantName: data.restaurantName,
    averageRating: data.averageRating,
    totalReviews: data.totalReviews,
    ratingBreakdown: data.ratingBreakdown,
    reviews,
    pagination: {
      total,
      page: responsePage,
      limit: responseLimit,
      totalPages,
      hasMore: Boolean(rawPagination?.hasMore),
    },
  };
}
