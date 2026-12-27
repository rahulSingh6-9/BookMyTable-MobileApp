import React from 'react';
import { Alert, Linking, Share } from 'react-native';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/services/http/apiClient';
import { sessionEvents } from '@/services/http/sessionEvents';
import { queryClient } from '@/app/queryClient';
import { qk } from '@/api/queryKeys';
import { useAuthStore } from '@/stores/authStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { useLocationStore } from '@/stores/locationStore';
import { RestaurantDetailScreen } from '@/features/restaurant/screens/RestaurantDetailScreen';
import { RestaurantMenuScreen } from '@/features/restaurant/screens/RestaurantMenuScreen';
import { RestaurantReviewsScreen } from '@/features/restaurant/screens/RestaurantReviewsScreen';
import { RestaurantInfoScreen } from '@/features/restaurant/screens/RestaurantInfoScreen';
import { GalleryScreen } from '@/features/restaurant/screens/GalleryScreen';
import { makeDetail, makeMenu, makeReview, makeReviews } from '@/utils/test-utils/fixtures';
import {
  createMockNavigation,
  createMockRoute,
  type MockNavigation,
} from '@/utils/test-utils/navigation';
import { createTestQueryClient, renderWithProviders } from '@/utils/test-utils/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: jest.fn(),
}));

const mock = new MockAdapter(apiClient);
let nav: MockNavigation;

const USER = {
  id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  roles: ['customer'],
};

beforeEach(() => {
  mock.reset();
  sessionEvents.resetForTests();
  queryClient.clear();
  useAuthStore.getState().reset();
  useFavoritesStore.getState().reset();
  useLocationStore.getState().resetForTests();
  nav = createMockNavigation();
  (useNavigation as jest.Mock).mockReturnValue(nav);
});

afterAll(() => {
  mock.restore();
});

const detailRoute = () =>
  createMockRoute('RestaurantDetail', { slug: 'spice-garden', discoveryId: 'disc-1' });

function mockDetailLoaded() {
  mock.onGet('/discovery/spice-garden').reply(200, { success: true, data: makeDetail() });
  mock.onGet('/discovery/spice-garden/menu').reply(200, { success: true, data: makeMenu() });
  mock.onGet('/reviews/restaurant/branch-1').reply(200, {
    success: true,
    data: makeReviews({ pagination: { total: 128, page: 1, limit: 3, totalPages: 43, hasMore: true } }),
  });
}

describe('RestaurantDetailScreen', () => {
  it('shows a loading state, then renders the restaurant, menu and review previews', async () => {
    let releaseDetail: (() => void) | undefined;
    const detailGate = new Promise<void>(resolve => {
      releaseDetail = resolve;
    });
    mock.onGet('/discovery/spice-garden').reply(async () => {
      await detailGate;
      return [200, { success: true, data: makeDetail() }];
    });
    mock.onGet('/discovery/spice-garden/menu').reply(200, { success: true, data: makeMenu() });
    mock.onGet('/reviews/restaurant/branch-1').reply(200, {
      success: true,
      data: makeReviews(),
    });

    const { getByTestId, findByText, findByTestId, getByText, queryByText } = renderWithProviders(
      <RestaurantDetailScreen navigation={nav as never} route={detailRoute() as never} />,
    );
    expect(getByTestId('restaurant-detail-loading')).toBeTruthy();

    await act(async () => {
      releaseDetail?.();
    });

    expect(await findByText('Spice Garden')).toBeTruthy();
    expect(await findByText('About')).toBeTruthy();
    expect(await findByText('Location')).toBeTruthy();
    expect(await findByText('Menu highlights')).toBeTruthy();
    expect(await findByText('Paneer Tikka')).toBeTruthy();
    expect(await findByText('Butter Chicken')).toBeTruthy();
    // Unavailable items are left out of the menu preview.
    expect(queryByText('Seasonal Thali')).toBeNull();
    expect(await findByText('Rohan Mehta')).toBeTruthy();
    expect(await findByText('Great food and quick service. The paneer tikka is a must-try.')).toBeTruthy();
    expect(getByText('Good to know')).toBeTruthy();
    expect(getByText('2–10 guests')).toBeTruthy();
    expect(getByText('Up to 14 days ahead')).toBeTruthy();
    expect(getByText('Up to 2 hours before your visit')).toBeTruthy();
    expect(await findByTestId('restaurant-detail')).toBeTruthy();

    // Review preview requests the branch id with the 3-review preview params.
    const reviewsRequest = mock.history.get.find(
      request => request.url === '/reviews/restaurant/branch-1',
    );
    expect(reviewsRequest?.params).toEqual({ page: 1, limit: 3, sort: 'newest' });
  });

  it('opens the booking-coming-soon alert, Google Maps, and the share sheet', async () => {
    mockDetailLoaded();
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction } as never);

    const { findByText, getByTestId } = renderWithProviders(
      <RestaurantDetailScreen navigation={nav as never} route={detailRoute() as never} />,
    );
    await findByText('Menu highlights');

    fireEvent.press(getByTestId('detail-book'));
    expect(alertSpy).toHaveBeenCalledWith(
      'Table booking is coming next',
      expect.stringContaining("aren't available yet"),
      [{ text: 'Got it' }],
    );

    fireEvent.press(getByTestId('detail-open-maps'));
    await waitFor(() => {
      expect(openUrlSpy).toHaveBeenCalledWith(
        'https://www.google.com/maps/search/?api=1&query=12.9784,77.6408',
      );
    });

    fireEvent.press(getByTestId('detail-share'));
    await waitFor(() => {
      expect(shareSpy).toHaveBeenCalledTimes(1);
    });
    const message = (shareSpy.mock.calls[0]?.[0] as { message?: string } | undefined)?.message ?? '';
    expect(message).toContain('Spice Garden');
    expect(message).toContain('Indiranagar');
    expect(message).toContain('Shared from BookMyTable');

    alertSpy.mockRestore();
    openUrlSpy.mockRestore();
    shareSpy.mockRestore();
  });

  it('navigates to menu, reviews, info and gallery from the detail screen', async () => {
    mockDetailLoaded();
    const { findByText, getByTestId, getByLabelText } = renderWithProviders(
      <RestaurantDetailScreen navigation={nav as never} route={detailRoute() as never} />,
    );
    await findByText('Menu highlights');

    fireEvent.press(getByTestId('detail-quick-menu'));
    expect(nav.navigate).toHaveBeenCalledWith('RestaurantMenu', {
      slug: 'spice-garden',
      name: 'Spice Garden',
    });

    fireEvent.press(getByTestId('detail-quick-reviews'));
    expect(nav.navigate).toHaveBeenCalledWith('RestaurantReviews', {
      restaurantId: 'branch-1',
      name: 'Spice Garden',
    });

    fireEvent.press(getByTestId('detail-quick-info'));
    expect(nav.navigate).toHaveBeenCalledWith('RestaurantInfo', {
      slug: 'spice-garden',
      branchId: 'branch-1',
      name: 'Spice Garden',
    });

    fireEvent.press(getByTestId('detail-menu-link'));
    fireEvent.press(getByTestId('detail-reviews-link'));
    fireEvent.press(getByTestId('detail-good-to-know'));
    expect(nav.navigate).toHaveBeenCalledWith('RestaurantInfo', {
      slug: 'spice-garden',
      branchId: 'branch-1',
      name: 'Spice Garden',
    });
    expect(nav.navigate).toHaveBeenCalledTimes(6);

    fireEvent.press(getByLabelText('Spice Garden photo 1 of 3'));
    expect(nav.navigate).toHaveBeenCalledWith('Gallery', {
      images: [
        'https://example.com/cover.jpg',
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
      ],
      index: 0,
    });
  });

  it('shows a not-found state for 404 responses', async () => {
    mock.onGet('/discovery/spice-garden').reply(404, {
      success: false,
      message: 'Restaurant not found',
    });

    const { findByText, getByTestId, queryByText } = renderWithProviders(
      <RestaurantDetailScreen navigation={nav as never} route={detailRoute() as never} />,
    );
    expect(await findByText('Restaurant not found')).toBeTruthy();
    expect(getByTestId('restaurant-detail-error')).toBeTruthy();
    expect(queryByText('Spice Garden')).toBeNull();
  });

  it('shows a retryable error state when the restaurant fails to load', async () => {
    mock.onGet('/discovery/spice-garden').replyOnce(500, {
      success: false,
      message: 'Internal Server Error',
    });
    mockDetailLoaded();

    const { findByText, getByText } = renderWithProviders(
      <RestaurantDetailScreen navigation={nav as never} route={detailRoute() as never} />,
    );
    expect(await findByText("Couldn't load this restaurant")).toBeTruthy();
    fireEvent.press(getByText('Try again'));
    expect(await findByText('Menu highlights')).toBeTruthy();
  });

  it('hides the menu section when the restaurant has no menu yet', async () => {
    mock.onGet('/discovery/spice-garden').reply(200, {
      success: true,
      data: makeDetail({ hasMenu: false }),
    });
    mock.onGet('/reviews/restaurant/branch-1').reply(200, {
      success: true,
      data: makeReviews(),
    });

    const { findByText, queryByText, getByTestId } = renderWithProviders(
      <RestaurantDetailScreen navigation={nav as never} route={detailRoute() as never} />,
    );
    await findByText('Good to know');

    expect(queryByText('Menu highlights')).toBeNull();
    expect(getByTestId('detail-quick-menu')).toBeTruthy();
    expect(await findByText('Not added yet')).toBeTruthy();
    expect(mock.history.get.some(request => request.url === '/discovery/spice-garden/menu')).toBe(
      false,
    );
  });

  it('prompts signed-out visitors to sign in before favoriting', async () => {
    useAuthStore.getState().setSignedOut();
    mockDetailLoaded();

    const { findByText, getByTestId } = renderWithProviders(
      <RestaurantDetailScreen navigation={nav as never} route={detailRoute() as never} />,
    );
    await findByText('Menu highlights');

    fireEvent.press(getByTestId('detail-favorite'));
    expect(nav.navigate).toHaveBeenCalledWith('Login', { origin: 'browse' });
    expect(useFavoritesStore.getState().pendingFavoriteId).toBe('branch-1');
  });

  it('adds a favorite for signed-in users', async () => {
    useAuthStore.getState().setSignedIn(USER);
    mockDetailLoaded();
    mock.onPost('/users/favorites/branch-1').reply(200, { success: true, restaurantId: 'branch-1' });

    const { findByText, getByTestId } = renderWithProviders(
      <RestaurantDetailScreen navigation={nav as never} route={detailRoute() as never} />,
    );
    await findByText('Menu highlights');

    fireEvent.press(getByTestId('detail-favorite'));
    await waitFor(() => {
      expect(useFavoritesStore.getState().ids).toContain('branch-1');
    });
    expect(
      mock.history.post.some(request => request.url === '/users/favorites/branch-1'),
    ).toBe(true);
  });
});

describe('RestaurantMenuScreen', () => {
  const menuRoute = () =>
    createMockRoute('RestaurantMenu', { slug: 'spice-garden', name: 'Spice Garden' });

  it('shows a skeleton while loading, then sections, badges, prices and variants', async () => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>(resolve => {
      release = resolve;
    });
    mock.onGet('/discovery/spice-garden/menu').reply(async () => {
      await gate;
      return [200, { success: true, data: makeMenu() }];
    });

    const { getByTestId, findByTestId, getByText, getAllByText, findByText } = renderWithProviders(
      <RestaurantMenuScreen navigation={nav as never} route={menuRoute() as never} />,
    );
    expect(getByTestId('menu-loading')).toBeTruthy();

    await act(async () => {
      release?.();
    });

    expect(await findByTestId('menu-item-item-1')).toBeTruthy();
    expect(getByText('Starters')).toBeTruthy();
    expect(getByText('Main course')).toBeTruthy();
    expect(getByText('Slow-cooked curries')).toBeTruthy();
    expect(getByText("Chef's special")).toBeTruthy();
    expect(getByText('Recommended')).toBeTruthy();
    expect(getByText('Currently unavailable')).toBeTruthy();
    expect(getByText('₹320')).toBeTruthy();
    expect(getByText('₹380')).toBeTruthy();
    expect(getByText('₹420')).toBeTruthy();
    // 550 appears as the Seasonal Thali price and the Regular variant price.
    expect(getAllByText('₹550').length).toBeGreaterThanOrEqual(1);
    expect(await findByText('Regular: ₹550')).toBeTruthy();
    expect(getByText('Large: ₹700')).toBeTruthy();
    expect(getByText(/3 dishes across 3 sections/)).toBeTruthy();
  });

  it('shows "Price on request" when an item has no price', async () => {
    const menu = makeMenu();
    menu.items = [
      ...menu.items,
      {
        _id: 'item-4',
        name: 'Market Fish',
        price: 0,
        category: 'Main course',
      } as never,
    ];
    mock.onGet('/discovery/spice-garden/menu').reply(200, { success: true, data: menu });

    const { findByText, getByTestId } = renderWithProviders(
      <RestaurantMenuScreen navigation={nav as never} route={menuRoute() as never} />,
    );
    expect(await findByText('Market Fish')).toBeTruthy();
    expect(getByTestId('menu-item-item-4')).toBeTruthy();
    expect(await findByText('Price on request')).toBeTruthy();
  });

  it('shows an empty state when the menu has no items', async () => {
    mock.onGet('/discovery/spice-garden/menu').reply(200, {
      success: true,
      data: { categories: [], items: [] },
    });

    const { findByTestId, findByText } = renderWithProviders(
      <RestaurantMenuScreen navigation={nav as never} route={menuRoute() as never} />,
    );
    expect(await findByTestId('menu-empty')).toBeTruthy();
    expect(await findByText('No menu items yet')).toBeTruthy();
  });

  it('shows an error state and retries', async () => {
    mock.onGet('/discovery/spice-garden/menu').replyOnce(500, {
      success: false,
      message: 'Internal Server Error',
    });
    mock.onGet('/discovery/spice-garden/menu').reply(200, { success: true, data: makeMenu() });

    const { findByTestId, findByText } = renderWithProviders(
      <RestaurantMenuScreen navigation={nav as never} route={menuRoute() as never} />,
    );
    expect(await findByTestId('menu-error')).toBeTruthy();
    expect(await findByText("Couldn't load the menu")).toBeTruthy();
    fireEvent.press(await findByText('Try again'));
    expect(await findByTestId('menu-item-item-1')).toBeTruthy();
  });
});

describe('RestaurantReviewsScreen', () => {
  const reviewsRoute = () =>
    createMockRoute('RestaurantReviews', { restaurantId: 'branch-1', name: 'Spice Garden' });

  it('renders the rating summary, breakdown, sorts, and review cards', async () => {
    mock.onGet('/reviews/restaurant/branch-1').reply(200, {
      success: true,
      data: makeReviews({
        pagination: { total: 128, page: 1, limit: 10, totalPages: 1, hasMore: false },
      }),
    });

    const { findByTestId, getByText, getAllByText, queryByTestId } = renderWithProviders(
      <RestaurantReviewsScreen navigation={nav as never} route={reviewsRoute() as never} />,
    );
    expect(await findByTestId('reviews-list')).toBeTruthy();
    expect(getByText('4.3')).toBeTruthy();
    expect(getByText('128 reviews')).toBeTruthy();
    expect(getAllByText('Food').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('Ambience').length).toBeGreaterThanOrEqual(1);
    expect(getAllByText('Service').length).toBeGreaterThanOrEqual(1);
    expect(getByText('4.4')).toBeTruthy();
    expect(getByText('4.1')).toBeTruthy();
    // 4.0 is both the Service breakdown score and the review's overall rating.
    expect(getAllByText('4.0').length).toBeGreaterThanOrEqual(1);
    expect(getByText('Rohan Mehta')).toBeTruthy();
    expect(getByText('Verified diner')).toBeTruthy();
    expect(getByText("You've reached the end of the reviews.")).toBeTruthy();
    expect(queryByTestId('reviews-load-more')).toBeNull();
  });

  it('requests a new sort order when the sort control changes', async () => {
    mock.onGet('/reviews/restaurant/branch-1').reply(200, {
      success: true,
      data: makeReviews({
        pagination: { total: 128, page: 1, limit: 10, totalPages: 1, hasMore: false },
      }),
    });

    const { findByTestId, getByText } = renderWithProviders(
      <RestaurantReviewsScreen navigation={nav as never} route={reviewsRoute() as never} />,
    );
    await findByTestId('reviews-list');
    expect(mock.history.get[0]?.params).toMatchObject({ page: 1, limit: 10, sort: 'newest' });

    fireEvent.press(getByText('Highest'));
    await waitFor(() => {
      expect(
        mock.history.get.some(request => request.params?.sort === 'highest'),
      ).toBe(true);
    });

    fireEvent.press(getByText('Lowest'));
    await waitFor(() => {
      expect(mock.history.get.some(request => request.params?.sort === 'lowest')).toBe(true);
    });
  });

  it('loads the next page and appends reviews', async () => {
    mock.onGet('/reviews/restaurant/branch-1').reply(config => {
      const page = Number(config.params?.page ?? 1);
      if (page === 1) {
        return [
          200,
          {
            success: true,
            data: makeReviews({
              reviews: [makeReview()],
              pagination: { total: 12, page: 1, limit: 10, totalPages: 2, hasMore: true },
            }),
          },
        ];
      }
      return [
        200,
        {
          success: true,
          data: makeReviews({
            reviews: [
              makeReview({
                _id: 'review-2',
                userDisplayName: 'Neha Kapoor',
                review: 'Lovely ambience for a family dinner.',
              }),
            ],
            pagination: { total: 12, page: 2, limit: 10, totalPages: 2, hasMore: false },
          }),
        },
      ];
    });

    const { findByTestId, getByTestId, findByText, queryByTestId } = renderWithProviders(
      <RestaurantReviewsScreen navigation={nav as never} route={reviewsRoute() as never} />,
    );
    await findByTestId('reviews-list');
    expect(getByTestId('reviews-load-more')).toBeTruthy();

    fireEvent.press(getByTestId('reviews-load-more'));

    expect(await findByText('Neha Kapoor')).toBeTruthy();
    expect(mock.history.get.some(request => request.params?.page === 2)).toBe(true);
    expect(await findByText("You've reached the end of the reviews.")).toBeTruthy();
    expect(queryByTestId('reviews-load-more')).toBeNull();
  });

  it('shows an empty state when there are no reviews', async () => {
    mock.onGet('/reviews/restaurant/branch-1').reply(200, {
      success: true,
      data: makeReviews({
        averageRating: 0,
        totalReviews: 0,
        ratingBreakdown: {},
        reviews: [],
        pagination: { total: 0, page: 1, limit: 10, totalPages: 0, hasMore: false },
      }),
    });

    const { findByTestId, findByText } = renderWithProviders(
      <RestaurantReviewsScreen navigation={nav as never} route={reviewsRoute() as never} />,
    );
    expect(await findByTestId('reviews-empty')).toBeTruthy();
    expect(await findByText('No reviews yet')).toBeTruthy();
  });

  it('shows an error state and retries', async () => {
    mock.onGet('/reviews/restaurant/branch-1').replyOnce(500, {
      success: false,
      message: 'Internal Server Error',
    });
    mock.onGet('/reviews/restaurant/branch-1').reply(200, {
      success: true,
      data: makeReviews({
        pagination: { total: 128, page: 1, limit: 10, totalPages: 1, hasMore: false },
      }),
    });

    const { findByTestId, findByText } = renderWithProviders(
      <RestaurantReviewsScreen navigation={nav as never} route={reviewsRoute() as never} />,
    );
    expect(await findByTestId('reviews-error')).toBeTruthy();
    expect(await findByText("Couldn't load reviews")).toBeTruthy();
    fireEvent.press(await findByText('Try again'));
    expect(await findByTestId('reviews-list')).toBeTruthy();
  });
});

describe('RestaurantInfoScreen', () => {
  const infoRoute = () =>
    createMockRoute('RestaurantInfo', {
      slug: 'spice-garden',
      branchId: 'branch-1',
      name: 'Spice Garden',
    });

  it('renders address, contact, hours, policies and the honest booking note', async () => {
    mock.onGet('/discovery/spice-garden').reply(200, { success: true, data: makeDetail() });
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);

    const { findByText, getByTestId, getByText } = renderWithProviders(
      <RestaurantInfoScreen navigation={nav as never} route={infoRoute() as never} />,
    );
    expect(await findByText('Address')).toBeTruthy();
    expect(getByText('12 MG Road')).toBeTruthy();
    expect(getByText('Indiranagar, Bengaluru – 560038')).toBeTruthy();
    expect(getByText('+91 98765 43210')).toBeTruthy();
    expect(getByText('Opening hours')).toBeTruthy();
    expect(getByText('Today')).toBeTruthy();
    expect(getByText('Closed')).toBeTruthy();
    expect(getByText('Booking policies')).toBeTruthy();
    expect(getByText('2–10 guests')).toBeTruthy();
    expect(getByText('Up to 14 days ahead')).toBeTruthy();
    expect(getByText('Up to 2 hours before your visit')).toBeTruthy();
    expect(
      getByText(/Table reservations aren't available in the app yet/),
    ).toBeTruthy();

    fireEvent.press(getByTestId('info-open-maps'));
    await waitFor(() => {
      expect(openUrlSpy).toHaveBeenCalledWith(
        'https://www.google.com/maps/search/?api=1&query=12.9784,77.6408',
      );
    });

    fireEvent.press(getByTestId('info-call'));
    await waitFor(() => {
      expect(openUrlSpy).toHaveBeenCalledWith('tel:+919876543210');
    });

    openUrlSpy.mockRestore();
  });

  it('renders cached restaurant detail without issuing a request', async () => {
    const client = createTestQueryClient();
    client.setQueryData(qk.restaurant('spice-garden'), makeDetail());

    const { findByText, getByText } = renderWithProviders(
      <RestaurantInfoScreen navigation={nav as never} route={infoRoute() as never} />,
      { queryClient: client },
    );
    expect(await findByText('Address')).toBeTruthy();
    expect(getByText('12 MG Road')).toBeTruthy();
    expect(mock.history.get).toHaveLength(0);
  });

  it('hides the call button and shows fallbacks when phone and hours are missing', async () => {
    mock.onGet('/discovery/spice-garden').reply(200, {
      success: true,
      data: makeDetail({
        phone: undefined,
        settings: {
          timezone: 'Asia/Kolkata',
          openingHours: undefined,
          bookingSettings: undefined,
          cancellationAllowedBeforeMinutes: undefined,
        },
      }),
    });

    const { findByText, queryByTestId, getByText } = renderWithProviders(
      <RestaurantInfoScreen navigation={nav as never} route={infoRoute() as never} />,
    );
    expect(await findByText('Address')).toBeTruthy();
    expect(queryByTestId('info-call')).toBeNull();
    expect(getByText("Opening hours haven't been listed for this restaurant yet.")).toBeTruthy();
    expect(getByText("Booking policies haven't been listed for this restaurant yet.")).toBeTruthy();
  });

  it('shows a loading state, then an error state that can retry', async () => {
    mock.onGet('/discovery/spice-garden').replyOnce(500, {
      success: false,
      message: 'Internal Server Error',
    });
    mock.onGet('/discovery/spice-garden').reply(200, { success: true, data: makeDetail() });

    const { getByTestId, findByTestId, findByText } = renderWithProviders(
      <RestaurantInfoScreen navigation={nav as never} route={infoRoute() as never} />,
    );
    expect(getByTestId('info-loading')).toBeTruthy();
    expect(await findByTestId('info-error')).toBeTruthy();
    expect(await findByText("Couldn't load restaurant info")).toBeTruthy();
    fireEvent.press(await findByText('Try again'));
    expect(await findByText('Address')).toBeTruthy();
  });
});

describe('GalleryScreen', () => {
  const galleryRoute = (images: string[], index = 0) =>
    createMockRoute('Gallery', { images, index });

  it('renders the tapped photo, a counter, and closes back', () => {
    const { getByTestId, getByText, getByLabelText } = renderWithProviders(
      <GalleryScreen
        navigation={nav as never}
        route={galleryRoute(['https://example.com/a.jpg', 'https://example.com/b.jpg'], 1) as never}
      />,
    );
    expect(getByTestId('gallery-screen')).toBeTruthy();
    expect(getByText('2 / 2')).toBeTruthy();
    expect(getByLabelText('Photo 2 of 2')).toBeTruthy();

    fireEvent.press(getByTestId('gallery-close'));
    expect(nav.goBack).toHaveBeenCalledTimes(1);
  });

  it('does not try to go back when there is nothing to pop to', () => {
    nav = createMockNavigation(false);
    const { getByTestId } = renderWithProviders(
      <GalleryScreen
        navigation={nav as never}
        route={galleryRoute(['https://example.com/a.jpg'], 0) as never}
      />,
    );
    fireEvent.press(getByTestId('gallery-close'));
    expect(nav.goBack).not.toHaveBeenCalled();
  });

  it('shows an empty fallback when there are no photos', () => {
    const { getByText } = renderWithProviders(
      <GalleryScreen navigation={nav as never} route={galleryRoute([], 0) as never} />,
    );
    expect(getByText('No photos to show.')).toBeTruthy();
    expect(getByText('0 / 0')).toBeTruthy();
  });
});
