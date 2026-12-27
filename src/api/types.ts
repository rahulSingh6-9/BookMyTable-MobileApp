/**
 * DTOs for the verified BookMyTable backend contracts
 * (docs/BACKEND_API_AUDIT.md). Fields not guaranteed by the backend are
 * optional and rendered defensively.
 */

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

// ---------------------------------------------------------------------------
// Auth & users
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roles: string[];
  avatar?: string | null;
}

export interface AuthResult {
  token: string;
  user: AuthUser;
  scope: string;
  isNewUser?: boolean;
}

export interface PhoneInfo {
  number?: string;
  e164?: string;
  countryCode?: string;
  isVerified?: boolean;
  verifiedAt?: string;
}

export interface LoyaltyInfo {
  tier: string;
  rewardPoints: number;
  totalBookings: number;
  nextTierPoints: number;
}

export interface UserProfile {
  _id: string;
  name: string;
  username?: string;
  email: string;
  emailVerified?: boolean;
  isEmailVerified?: boolean;
  phone?: PhoneInfo | null;
  phoneVerified?: boolean;
  isPhoneVerified?: boolean;
  verification?: {
    emailVerified?: boolean;
    phoneVerified?: boolean;
  };
  avatar?: string | null;
  profile?: {
    fullName?: string;
    avatar?: string;
  };
  roles?: string[];
  accountStatus?: string;
  loyalty?: LoyaltyInfo;
  createdAt?: string;
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// Discovery
// ---------------------------------------------------------------------------

export interface GeoPoint {
  type: 'Point';
  coordinates: [number, number]; // [lng, lat]
}

export interface RatingBreakdown {
  food?: number;
  ambience?: number;
  service?: number;
}

export interface DiscoveryRestaurant {
  _id: string;
  /** Canonical branch id. */
  restaurantId: string;
  brandId?: string;
  name: string;
  /** Populated branch name when the API includes it. */
  branchName?: string;
  slug: string;
  description?: string;
  city?: string;
  area?: string;
  addressLine1?: string;
  addressLine2?: string;
  landmark?: string;
  pincode?: string;
  location?: GeoPoint;
  cuisines?: string[];
  tags?: string[];
  averageRating?: number;
  totalReviews?: number;
  ratingBreakdown?: RatingBreakdown;
  logo?: string | null;
  coverImage?: string | null;
  images?: string[];
  phone?: string;
  costForTwo?: number;
  hasMenu?: boolean;
  popularCategories?: string[];
  hasTables?: boolean;
  reservationEnabled?: boolean;
  isFeatured?: boolean;
  status?: string;
}

export interface DayBreak {
  start?: number;
  end?: number;
}

export interface DaySchedule {
  open?: number;
  close?: number;
  isClosed?: boolean;
  breaks?: DayBreak[];
}

export interface OpeningHours {
  mon?: DaySchedule;
  tue?: DaySchedule;
  wed?: DaySchedule;
  thu?: DaySchedule;
  fri?: DaySchedule;
  sat?: DaySchedule;
  sun?: DaySchedule;
}

export interface BookingSettings {
  minGuestsPerBooking?: number;
  maxGuestsPerBooking?: number;
  advanceBookingDays?: number;
  slotDuration?: number;
  timeSlotInterval?: number;
  cancellationAllowedBeforeMinutes?: number;
  [key: string]: unknown;
}

export interface RestaurantSettings {
  openingHours?: OpeningHours;
  bookingSettings?: BookingSettings;
  cancellationAllowedBeforeMinutes?: number;
  timezone?: string;
  [key: string]: unknown;
}

export interface RestaurantTable {
  _id: string;
  tableCode?: string;
  name?: string;
  capacity?: number;
  type?: string;
  price?: number;
  resolvedPrice?: number;
  status?: string;
  floorLabel?: string;
  sectionLabel?: string;
}

export interface RestaurantDetail extends DiscoveryRestaurant {
  settings?: RestaurantSettings | null;
  tables?: RestaurantTable[];
}

export interface HomeSection {
  id: string;
  title: string;
  description?: string;
  items: DiscoveryRestaurant[];
}

export interface NearbyRestaurant extends DiscoveryRestaurant {
  distanceMeters?: number;
  distance?: number;
}

export interface SearchPagination {
  total: number;
  page: number;
  pages: number;
}

export interface SearchResult {
  items: DiscoveryRestaurant[];
  pagination: SearchPagination;
}

export interface MenuCategory {
  _id: string;
  name: string;
  description?: string;
  image?: string | null;
  order?: number;
  branch?: string;
  isActive?: boolean;
}

export interface MenuVariant {
  name?: string;
  price?: number;
  isDefault?: boolean;
}

export interface MenuAddon {
  name?: string;
  price?: number;
}

export interface MenuItem {
  _id: string;
  name: string;
  description?: string;
  shortDescription?: string;
  price?: number;
  discountedPrice?: number | null;
  foodType?: string;
  image?: string | null;
  imageUrl?: string | null;
  isFeatured?: boolean;
  isRecommended?: boolean;
  isChefSpecial?: boolean;
  tags?: string[];
  variants?: MenuVariant[];
  addons?: MenuAddon[];
  order?: number;
  isAvailable?: boolean;
  category?: { _id?: string; name?: string; order?: number } | string | null;
}

export interface RestaurantMenu {
  categories: MenuCategory[];
  items: MenuItem[];
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export interface Review {
  _id: string;
  userDisplayName?: string;
  overallRating: number;
  ratings?: RatingBreakdown;
  review?: string;
  createdAt?: string;
  verifiedDiner?: boolean;
}

export interface ReviewsPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore: boolean;
}

export interface RestaurantReviewsData {
  restaurantId?: string;
  restaurantName?: string;
  averageRating?: number;
  totalReviews?: number;
  ratingBreakdown?: RatingBreakdown;
  reviews: Review[];
  pagination: ReviewsPagination;
}

export type ReviewSort = 'newest' | 'highest' | 'lowest';

// ---------------------------------------------------------------------------
// Favorites
// ---------------------------------------------------------------------------

export interface FavoriteCard {
  _id?: string;
  id?: string;
  /** Canonical branch id. */
  restaurantId: string;
  discoveryId?: string;
  name: string;
  branchName?: string;
  slug?: string;
  coverImage?: string | null;
  cuisines?: string[];
  averageRating?: number;
  totalReviews?: number;
  costForTwo?: number;
  city?: string;
  area?: string;
  address?: string;
  location?: GeoPoint;
}
