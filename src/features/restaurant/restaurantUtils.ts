import type {
  DiscoveryRestaurant,
  MenuCategory,
  MenuItem,
  RestaurantDetail,
  RestaurantMenu,
  RestaurantSettings,
} from '@/api/types';

/** Ordered, de-duplicated hero images (cover first, then gallery, then logo). */
export function getRestaurantImages(
  restaurant: Pick<DiscoveryRestaurant, 'coverImage' | 'images' | 'logo'> | null | undefined,
): string[] {
  if (!restaurant) {
    return [];
  }
  const candidates = [
    restaurant.coverImage,
    ...(Array.isArray(restaurant.images) ? restaurant.images : []),
    restaurant.logo,
  ];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim() && !seen.has(candidate)) {
      seen.add(candidate);
      result.push(candidate);
    }
  }
  return result;
}

export function getAddressLines(
  restaurant:
    | Pick<
        DiscoveryRestaurant,
        'addressLine1' | 'addressLine2' | 'landmark' | 'area' | 'city' | 'pincode'
      >
    | null
    | undefined,
): string[] {
  if (!restaurant) {
    return [];
  }
  const lines: string[] = [];
  const line1 = [restaurant.addressLine1, restaurant.addressLine2].filter(Boolean).join(', ');
  if (line1) {
    lines.push(line1);
  }
  if (restaurant.landmark) {
    lines.push(`Landmark: ${restaurant.landmark}`);
  }
  const locality = [restaurant.area, restaurant.city].filter(Boolean).join(', ');
  const withPincode = [locality, restaurant.pincode].filter(Boolean).join(' – ');
  if (withPincode) {
    lines.push(withPincode);
  }
  return lines;
}

/** Canonical branch id used for favorites, settings and reviews. */
export function getBranchId(
  restaurant: Pick<DiscoveryRestaurant, 'restaurantId' | '_id'> | null | undefined,
  fallback?: string,
): string {
  return restaurant?.restaurantId || restaurant?._id || fallback || '';
}

/** Picks up to `limit` menu items to tease on the detail screen. */
export function getMenuPreviewItems(menu: RestaurantMenu | null | undefined, limit = 3): MenuItem[] {
  if (!menu || !menu.items.length) {
    return [];
  }
  const available = menu.items.filter(item => item.isAvailable !== false);
  const featured = available.filter(
    item => item.isFeatured || item.isRecommended || item.isChefSpecial,
  );
  const source = featured.length >= limit ? featured : [...featured, ...available.filter(item => !featured.includes(item))];
  const seen = new Set<string>();
  const result: MenuItem[] = [];
  for (const item of source) {
    if (!seen.has(item._id)) {
      seen.add(item._id);
      result.push(item);
      if (result.length >= limit) {
        break;
      }
    }
  }
  return result;
}

export type FoodKind = 'veg' | 'nonveg' | 'unknown';

/** Interprets common backend foodType strings conservatively. */
export function getFoodKind(foodType: string | null | undefined): FoodKind {
  if (!foodType) {
    return 'unknown';
  }
  const normalized = foodType.toLowerCase();
  if (normalized.includes('non') || normalized === 'egg' || normalized === 'meat' || normalized === 'seafood') {
    return 'nonveg';
  }
  if (normalized.includes('veg') || normalized === 'jain' || normalized === 'vegan') {
    return 'veg';
  }
  return 'unknown';
}

/** Cheapest displayable price for a menu item (variants are considered). */
export function getMenuItemPrice(item: MenuItem): number | null {
  if (typeof item.discountedPrice === 'number' && item.discountedPrice > 0) {
    return item.discountedPrice;
  }
  if (typeof item.price === 'number' && item.price > 0) {
    return item.price;
  }
  const variantPrices = (item.variants ?? [])
    .map(variant => variant.price)
    .filter((price): price is number => typeof price === 'number' && price > 0);
  return variantPrices.length ? Math.min(...variantPrices) : null;
}

export interface MenuSection {
  key: string;
  title: string;
  description?: string;
  data: MenuItem[];
}

/**
 * Groups menu items by their category. Explicit categories keep their
 * backend `order`; items whose category string is unknown (or missing) get
 * their own group and the uncategorised bucket is listed last.
 */
export function groupMenuItems(menu: RestaurantMenu | null | undefined): MenuSection[] {
  if (!menu || !Array.isArray(menu.items) || menu.items.length === 0) {
    return [];
  }
  const categories: MenuCategory[] = Array.isArray(menu.categories) ? menu.categories : [];
  const orderedCategories = [...categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const orderIndex = new Map<string, number>();
  orderedCategories.forEach((category, index) => {
    orderIndex.set(category._id, index);
    orderIndex.set(category.name, index);
  });

  const sections = new Map<string, MenuSection>();
  for (const item of menu.items) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    let key = '__uncategorized';
    let title = 'Menu';
    let description: string | undefined;
    const category = item.category;
    if (category && typeof category === 'object') {
      const id = typeof category._id === 'string' && category._id ? category._id : undefined;
      const name =
        typeof category.name === 'string' && category.name.trim() ? category.name.trim() : undefined;
      if (id) {
        key = id;
        const meta = categories.find(entry => entry._id === id);
        title = name ?? meta?.name ?? 'Menu';
        description = meta?.description;
      } else if (name) {
        key = `name:${name.toLowerCase()}`;
        title = name;
      }
    } else if (typeof category === 'string' && category.trim()) {
      const raw = category.trim();
      const meta = categories.find(
        entry => entry._id === raw || entry.name.toLowerCase() === raw.toLowerCase(),
      );
      if (meta) {
        key = meta._id;
        title = meta.name;
        description = meta.description;
      } else {
        key = `name:${raw.toLowerCase()}`;
        title = raw;
      }
    }

    let section = sections.get(key);
    if (!section) {
      section = { key, title, description, data: [] };
      sections.set(key, section);
    }
    section.data.push(item);
  }

  return Array.from(sections.values()).sort((a, b) => {
    const aIndex = orderIndex.get(a.key) ?? orderIndex.get(a.title) ?? Number.MAX_SAFE_INTEGER;
    const bIndex = orderIndex.get(b.key) ?? orderIndex.get(b.title) ?? Number.MAX_SAFE_INTEGER;
    if (aIndex !== bIndex) {
      return aIndex - bIndex;
    }
    return a.title.localeCompare(b.title);
  });
}

/** e.g. 120 -> "Up to 2 hours before your visit"; null when unspecified. */
export function formatCancellationWindow(minutes: number | null | undefined): string | null {
  if (minutes == null || !Number.isFinite(minutes)) {
    return null;
  }
  if (minutes <= 0) {
    return 'Not available';
  }
  if (minutes >= 60 && minutes % 60 === 0) {
    const hours = minutes / 60;
    return `Up to ${hours} ${hours === 1 ? 'hour' : 'hours'} before your visit`;
  }
  return `Up to ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} before your visit`;
}

export interface BookingPolicyRow {
  key: 'guests' | 'advance' | 'cancellation';
  label: string;
  value: string;
}

/**
 * Human-readable booking policies derived from the restaurant settings the
 * backend attaches to `GET /discovery/:idOrSlug`. Only rows the backend
 * actually provides are returned (callers decide how to render missing ones).
 */
export function getBookingPolicies(
  settings: RestaurantSettings | null | undefined,
): BookingPolicyRow[] {
  const rows: BookingPolicyRow[] = [];
  const booking = settings?.bookingSettings;
  const minGuests = booking?.minGuestsPerBooking;
  const maxGuests = booking?.maxGuestsPerBooking;
  if (minGuests != null && maxGuests != null) {
    rows.push({ key: 'guests', label: 'Guests per booking', value: `${minGuests}–${maxGuests} guests` });
  } else if (maxGuests != null) {
    rows.push({ key: 'guests', label: 'Guests per booking', value: `Up to ${maxGuests} guests` });
  } else if (minGuests != null) {
    rows.push({ key: 'guests', label: 'Guests per booking', value: `From ${minGuests} guests` });
  }

  const advanceDays = booking?.advanceBookingDays;
  if (advanceDays != null && advanceDays > 0) {
    rows.push({
      key: 'advance',
      label: 'Advance booking',
      value: `Up to ${advanceDays} ${advanceDays === 1 ? 'day' : 'days'} ahead`,
    });
  }

  const cancellation = formatCancellationWindow(
    booking?.cancellationAllowedBeforeMinutes ?? settings?.cancellationAllowedBeforeMinutes,
  );
  if (cancellation) {
    rows.push({ key: 'cancellation', label: 'Cancellation', value: cancellation });
  }
  return rows;
}

/** Full displayable address for maps search fallback / share text. */
export function formatShortAddress(restaurant: RestaurantDetail | null | undefined): string {
  if (!restaurant) {
    return '';
  }
  return [restaurant.area, restaurant.city].filter(Boolean).join(', ');
}
