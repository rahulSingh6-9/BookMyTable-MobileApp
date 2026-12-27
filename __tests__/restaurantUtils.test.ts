import {
  formatCancellationWindow,
  getAddressLines,
  getBookingPolicies,
  getBranchId,
  getFoodKind,
  getMenuItemPrice,
  getMenuPreviewItems,
  getRestaurantImages,
  groupMenuItems,
} from '@/features/restaurant/restaurantUtils';
import type { MenuItem, RestaurantMenu } from '@/api/types';

function menuItem(overrides: Partial<MenuItem> & { _id: string }): MenuItem {
  return {
    name: overrides._id,
    price: 200,
    ...overrides,
  } as MenuItem;
}

describe('restaurantUtils', () => {
  it('orders and de-duplicates images with cover first', () => {
    expect(
      getRestaurantImages({
        coverImage: 'cover.jpg',
        images: ['a.jpg', 'cover.jpg', '', 'b.jpg'],
        logo: 'logo.jpg',
      }),
    ).toEqual(['cover.jpg', 'a.jpg', 'b.jpg', 'logo.jpg']);
    expect(getRestaurantImages(null)).toEqual([]);
  });

  it('builds postal address lines', () => {
    const lines = getAddressLines({
      addressLine1: '12 MG Road',
      addressLine2: '2nd Floor',
      landmark: 'Near Metro',
      area: 'Indiranagar',
      city: 'Bengaluru',
      pincode: '560038',
    });
    expect(lines).toEqual(['12 MG Road, 2nd Floor', 'Landmark: Near Metro', 'Indiranagar, Bengaluru – 560038']);
    expect(getAddressLines(undefined)).toEqual([]);
  });

  it('resolves the canonical branch id', () => {
    expect(getBranchId({ restaurantId: 'branch-1', _id: 'disc-1' })).toBe('branch-1');
    expect(getBranchId({ restaurantId: '', _id: 'disc-1' })).toBe('disc-1');
    expect(getBranchId(null, 'fallback')).toBe('fallback');
  });

  it('interprets food kinds conservatively', () => {
    expect(getFoodKind('Non-Vegetarian')).toBe('nonveg');
    expect(getFoodKind('nonveg')).toBe('nonveg');
    expect(getFoodKind('Egg')).toBe('nonveg');
    expect(getFoodKind('Vegetarian')).toBe('veg');
    expect(getFoodKind('Vegan')).toBe('veg');
    expect(getFoodKind('Jain')).toBe('veg');
    expect(getFoodKind('')).toBe('unknown');
    expect(getFoodKind(undefined)).toBe('unknown');
    expect(getFoodKind('special')).toBe('unknown');
  });

  it('picks the cheapest displayable item price', () => {
    expect(getMenuItemPrice(menuItem({ _id: 'a', price: 300, discountedPrice: 250 }))).toBe(250);
    expect(getMenuItemPrice(menuItem({ _id: 'b', price: 300 }))).toBe(300);
    expect(
      getMenuItemPrice(menuItem({ _id: 'c', price: 0, variants: [{ name: 'Half', price: 150 }, { name: 'Full', price: 280 }] })),
    ).toBe(150);
    expect(getMenuItemPrice(menuItem({ _id: 'd', price: 0 }))).toBeNull();
  });

  it('previews featured, available items first', () => {
    const menu = {
      items: [
        menuItem({ _id: 'unavailable', isAvailable: false, isFeatured: true }),
        menuItem({ _id: 'plain' }),
        menuItem({ _id: 'special', isChefSpecial: true }),
        menuItem({ _id: 'recommended', isRecommended: true }),
      ],
    } as unknown as RestaurantMenu;
    expect(getMenuPreviewItems(menu, 3).map(item => item._id)).toEqual(['special', 'recommended', 'plain']);
    expect(getMenuPreviewItems(null)).toEqual([]);
  });

  it('groups menu items by category order with uncategorised last', () => {
    const menu = {
      categories: [
        { _id: 'cat-drinks', name: 'Drinks', order: 2, description: 'Cold & hot' },
        { _id: 'cat-starters', name: 'Starters', order: 1 },
      ],
      items: [
        menuItem({ _id: 'mystery', category: 'Chef Specials' }),
        menuItem({ _id: 'drink-1', category: { _id: 'cat-drinks', name: 'Drinks' } }),
        menuItem({ _id: 'starter-1', category: 'starters' }),
        menuItem({ _id: 'drink-2', category: 'Drinks' }),
        menuItem({ _id: 'no-category' }),
      ],
    } as unknown as RestaurantMenu;

    const sections = groupMenuItems(menu);
    expect(sections.map(section => section.title)).toEqual([
      'Starters',
      'Drinks',
      'Chef Specials',
      'Menu',
    ]);
    const drinks = sections.find(section => section.key === 'cat-drinks');
    expect(drinks?.description).toBe('Cold & hot');
    expect(drinks?.data.map(item => item._id)).toEqual(['drink-1', 'drink-2']);
    expect(sections[sections.length - 1]?.key).toBe('__uncategorized');
    expect(groupMenuItems(null)).toEqual([]);
    expect(groupMenuItems({ items: [] } as unknown as RestaurantMenu)).toEqual([]);
  });

  it('formats cancellation windows', () => {
    expect(formatCancellationWindow(0)).toBe('Not available');
    expect(formatCancellationWindow(30)).toBe('Up to 30 minutes before your visit');
    expect(formatCancellationWindow(1)).toBe('Up to 1 minute before your visit');
    expect(formatCancellationWindow(60)).toBe('Up to 1 hour before your visit');
    expect(formatCancellationWindow(120)).toBe('Up to 2 hours before your visit');
    expect(formatCancellationWindow(90)).toBe('Up to 90 minutes before your visit');
    expect(formatCancellationWindow(null)).toBeNull();
    expect(formatCancellationWindow(undefined)).toBeNull();
  });

  it('derives only backend-provided booking policies', () => {
    expect(getBookingPolicies(null)).toEqual([]);
    expect(
      getBookingPolicies({
        bookingSettings: {
          minGuestsPerBooking: 2,
          maxGuestsPerBooking: 10,
          advanceBookingDays: 14,
          cancellationAllowedBeforeMinutes: 120,
        },
        cancellationAllowedBeforeMinutes: 60,
      } as never),
    ).toEqual([
      { key: 'guests', label: 'Guests per booking', value: '2–10 guests' },
      { key: 'advance', label: 'Advance booking', value: 'Up to 14 days ahead' },
      { key: 'cancellation', label: 'Cancellation', value: 'Up to 2 hours before your visit' },
    ]);
    expect(
      getBookingPolicies({
        bookingSettings: { maxGuestsPerBooking: 8, advanceBookingDays: 1 },
        cancellationAllowedBeforeMinutes: 45,
      } as never),
    ).toEqual([
      { key: 'guests', label: 'Guests per booking', value: 'Up to 8 guests' },
      { key: 'advance', label: 'Advance booking', value: 'Up to 1 day ahead' },
      { key: 'cancellation', label: 'Cancellation', value: 'Up to 45 minutes before your visit' },
    ]);
    expect(
      getBookingPolicies({ bookingSettings: { minGuestsPerBooking: 4 } } as never),
    ).toEqual([{ key: 'guests', label: 'Guests per booking', value: 'From 4 guests' }]);
  });
});
