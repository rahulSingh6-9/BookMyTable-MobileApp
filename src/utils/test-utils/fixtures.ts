import type {
  DiscoveryRestaurant,
  HomeSection,
  NearbyRestaurant,
  RestaurantDetail,
  RestaurantMenu,
  RestaurantReviewsData,
  Review,
  UserProfile,
} from '@/api/types';

export function makeRestaurant(
  overrides: Partial<DiscoveryRestaurant> = {},
): DiscoveryRestaurant {
  const id = overrides._id ?? 'disc-1';
  return {
    _id: id,
    restaurantId: overrides.restaurantId ?? 'branch-1',
    name: 'Spice Garden',
    slug: 'spice-garden',
    city: 'Bengaluru',
    area: 'Indiranagar',
    addressLine1: '12 MG Road',
    pincode: '560038',
    cuisines: ['North Indian', 'Chinese'],
    averageRating: 4.3,
    totalReviews: 128,
    costForTwo: 1200,
    coverImage: 'https://example.com/cover.jpg',
    images: ['https://example.com/1.jpg', 'https://example.com/2.jpg'],
    phone: '+919876543210',
    hasMenu: true,
    hasTables: true,
    location: { type: 'Point', coordinates: [77.6408, 12.9784] },
    ...overrides,
  };
}

export function makeNearby(
  overrides: Partial<NearbyRestaurant> = {},
): NearbyRestaurant {
  return {
    ...makeRestaurant({ _id: 'nearby-1', restaurantId: 'branch-nearby', name: 'Nearby Cafe', slug: 'nearby-cafe' }),
    distanceMeters: 1250,
    ...overrides,
  };
}

export function makeHomeSections(): HomeSection[] {
  return [
    {
      id: 'trending',
      title: 'Trending this week',
      description: 'Popular around you',
      items: [makeRestaurant()],
    },
    {
      id: 'empty-section',
      title: 'Hidden empty section',
      items: [],
    },
  ];
}

export function makeDetail(overrides: Partial<RestaurantDetail> = {}): RestaurantDetail {
  return {
    ...makeRestaurant(),
    description:
      'A warm neighbourhood kitchen serving North Indian classics and Indo-Chinese favourites.',
    settings: {
      timezone: 'Asia/Kolkata',
      openingHours: {
        mon: { open: 600, close: 1380 },
        tue: { open: 600, close: 1380 },
        wed: { open: 600, close: 1380 },
        thu: { open: 600, close: 1380 },
        fri: { open: 600, close: 1380 },
        sat: { open: 600, close: 1440 },
        sun: { isClosed: true },
      },
      bookingSettings: {
        minGuestsPerBooking: 2,
        maxGuestsPerBooking: 10,
        advanceBookingDays: 14,
      },
      cancellationAllowedBeforeMinutes: 120,
    },
    tables: [],
    ...overrides,
  };
}

export function makeMenu(overrides: Partial<RestaurantMenu> = {}): RestaurantMenu {
  return {
    categories: [
      { _id: 'cat-starters', name: 'Starters', order: 1 },
      { _id: 'cat-mains', name: 'Main course', order: 2, description: 'Slow-cooked curries' },
    ],
    items: [
      {
        _id: 'item-1',
        name: 'Paneer Tikka',
        description: 'Char-grilled cottage cheese with mint chutney',
        price: 320,
        foodType: 'Vegetarian',
        isChefSpecial: true,
        isAvailable: true,
        category: { _id: 'cat-starters', name: 'Starters' },
      },
      {
        _id: 'item-2',
        name: 'Butter Chicken',
        description: 'Creamy tomato gravy with tandoori chicken',
        price: 420,
        discountedPrice: 380,
        foodType: 'Non-Vegetarian',
        isRecommended: true,
        isAvailable: true,
        category: 'Main course',
      },
      {
        _id: 'item-3',
        name: 'Seasonal Thali',
        description: 'Chef’s seasonal platter',
        price: 550,
        foodType: 'Vegetarian',
        isAvailable: false,
        variants: [
          { name: 'Regular', price: 550 },
          { name: 'Large', price: 700 },
        ],
        category: 'Chef Specials',
      },
    ],
    ...overrides,
  };
}

export function makeReview(overrides: Partial<Review> = {}): Review {
  return {
    _id: 'review-1',
    userDisplayName: 'Rohan Mehta',
    overallRating: 4,
    ratings: { food: 4.5, ambience: 4, service: 3.5 },
    review: 'Great food and quick service. The paneer tikka is a must-try.',
    createdAt: '2026-06-01T10:00:00.000Z',
    verifiedDiner: true,
    ...overrides,
  };
}

export function makeReviews(
  overrides: Partial<RestaurantReviewsData> = {},
): RestaurantReviewsData {
  return {
    restaurantId: 'branch-1',
    restaurantName: 'Spice Garden',
    averageRating: 4.3,
    totalReviews: 128,
    ratingBreakdown: { food: 4.4, ambience: 4.1, service: 4.0 },
    reviews: [makeReview()],
    pagination: { total: 128, page: 1, limit: 10, totalPages: 13, hasMore: true },
    ...overrides,
  };
}

export function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    _id: 'user-1',
    name: 'Asha Rao',
    email: 'asha@example.com',
    roles: ['customer'],
    phone: { number: '9876543210', e164: '+919876543210', isVerified: false },
    ...overrides,
  };
}
