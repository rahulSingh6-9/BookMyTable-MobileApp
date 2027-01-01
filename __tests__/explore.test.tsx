import React from 'react';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import Geolocation from '@react-native-community/geolocation';
import { useNavigation } from '@react-navigation/native';
import MockAdapter from 'axios-mock-adapter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '@/services/http/apiClient';
import { sessionEvents } from '@/services/http/sessionEvents';
import * as locationService from '@/services/location/locationService';
import { LocationError } from '@/services/location/locationService';
import { queryClient } from '@/app/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { useLocationStore } from '@/stores/locationStore';
import { ExploreScreen } from '@/features/explore/ExploreScreen';
import { makeNearby, makeRestaurant } from '@/utils/test-utils/fixtures';
import {
  createMockNavigation,
  createMockRoute,
  type MockNavigation,
} from '@/utils/test-utils/navigation';
import { renderWithProviders } from '@/utils/test-utils/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: jest.fn(),
}));

const mock = new MockAdapter(apiClient);
const geoMock = Geolocation.getCurrentPosition as jest.Mock;
const storage = AsyncStorage as unknown as { __reset: () => void; __seed: (key: string, value: string) => void };
let nav: MockNavigation;

function searchBody(items = [makeRestaurant()], pagination = { total: items.length, page: 1, pages: 1 }) {
  return { success: true, data: items, pagination };
}

beforeEach(() => {
  mock.reset();
  sessionEvents.resetForTests();
  queryClient.clear();
  storage.__reset();
  useAuthStore.getState().reset();
  useAuthFlowStore.getState().reset();
  useFavoritesStore.getState().reset();
  useLocationStore.getState().resetForTests();
  nav = createMockNavigation();
  (useNavigation as jest.Mock).mockReturnValue(nav);
  // Give every test a clean geolocation mock whose default reports that
  // location services are off (matching the native GPS-disabled path).
  geoMock.mockReset();
  geoMock.mockImplementation(
    (_success: (position: unknown) => void, error: (err: unknown) => void) => {
      if (typeof error === 'function') {
        error({ code: 2, message: 'Location services are disabled' });
      }
    },
  );
});

afterEach(() => {
  jest.restoreAllMocks();
});

afterAll(() => {
  mock.restore();
});

function renderExplore(params?: Record<string, unknown>) {
  return renderWithProviders(
    <ExploreScreen
      navigation={nav as never}
      route={createMockRoute('Explore', params) as never}
    />,
  );
}

describe('ExploreScreen — list search', () => {
  it('loads results, shows the count, and opens a restaurant', async () => {
    mock.onGet('/discovery/search').reply(200, searchBody());

    const { findByTestId, getByText } = renderExplore();
    const card = await findByTestId('explore-card-spice-garden');
    expect(getByText('1 restaurant')).toBeTruthy();
    expect(mock.history.get[0]?.params).toMatchObject({ page: 1, limit: 20 });

    fireEvent.press(card);
    expect(nav.navigate).toHaveBeenCalledWith('RestaurantDetail', {
      slug: 'spice-garden',
      discoveryId: 'disc-1',
    });
  });

  it('shows an empty state when nothing matches', async () => {
    mock.onGet('/discovery/search').reply(200, searchBody([], { total: 0, page: 1, pages: 0 }));
    const { findByText } = renderExplore();
    expect(await findByText('No restaurants found')).toBeTruthy();
  });

  it('shows an error state and retries', async () => {
    mock.onGet('/discovery/search').replyOnce(500, { success: false, message: 'Internal Server Error' });
    mock.onGet('/discovery/search').reply(200, searchBody());

    const { findByText, findByTestId } = renderExplore();
    expect(await findByText("Couldn't load restaurants")).toBeTruthy();
    fireEvent.press(await findByText('Try again'));
    expect(await findByTestId('explore-card-spice-garden')).toBeTruthy();
  });

  it('debounces typed queries and sends them to the search endpoint', async () => {
    mock.onGet('/discovery/search').reply(200, searchBody());

    const { findByTestId, getByTestId } = renderExplore();
    await findByTestId('explore-card-spice-garden');
    expect(mock.history.get.some(request => request.params?.q === 'paneer')).toBe(false);

    fireEvent.changeText(getByTestId('explore-search-input'), 'paneer');
    await waitFor(
      () => {
        expect(mock.history.get.some(request => request.params?.q === 'paneer')).toBe(true);
      },
      { timeout: 2500 },
    );
  });

  it('applies initial route params (search + cuisine from Home)', async () => {
    mock.onGet('/discovery/search').reply(200, searchBody());
    const { findByTestId } = renderExplore({
      initialQuery: 'biryani',
      initialCuisine: 'Biryani',
      requestId: 101,
    });
    await findByTestId('explore-card-spice-garden');
    await waitFor(
      () => {
        expect(mock.history.get.some(request => request.params?.q === 'biryani')).toBe(true);
      },
      { timeout: 2500 },
    );
    const last = mock.history.get[mock.history.get.length - 1];
    expect(last?.params).toMatchObject({ q: 'biryani', cuisine: 'Biryani' });
  });

  it('applies filters from the filter sheet and shows the cuisine note in list mode', async () => {
    mock.onGet('/discovery/search').reply(200, searchBody());
    const { findByTestId, getByTestId, getByText, queryByTestId } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    expect(queryByTestId('filter-sheet')).toBeNull();

    fireEvent.press(getByTestId('explore-filter-button'));
    expect(await findByTestId('filter-sheet')).toBeTruthy();
    expect(
      getByText(/Minimum rating, distance and sorting are available in Nearby mode only/),
    ).toBeTruthy();

    fireEvent.press(getByText('Italian'));
    fireEvent.press(getByTestId('filter-apply'));

    await waitFor(() => {
      expect(mock.history.get.some(request => request.params?.cuisine === 'Italian')).toBe(true);
    });
    expect(queryByTestId('filter-sheet')).toBeNull();
    expect(getByTestId('explore-filter-button')).toBeTruthy();
  });

  it('does not apply draft filter changes when dismissed without applying, and reset restores default', async () => {
    mock.onGet('/discovery/search').reply(200, searchBody());
    const { findByTestId, getByTestId, getByText, getByLabelText, queryByTestId } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByTestId('explore-filter-button'));
    await findByTestId('filter-sheet');
    fireEvent.press(getByText('Italian'));
    // Dismiss without applying.
    fireEvent.press(getByLabelText('Close'));
    expect(queryByTestId('filter-sheet')).toBeNull();
    expect(mock.history.get.some(request => request.params?.cuisine === 'Italian')).toBe(false);

    // Apply Italian, then reopen and reset + apply.
    fireEvent.press(getByTestId('explore-filter-button'));
    await findByTestId('filter-sheet');
    fireEvent.press(getByText('Italian'));
    fireEvent.press(getByTestId('filter-apply'));
    await waitFor(() => {
      expect(mock.history.get.some(request => request.params?.cuisine === 'Italian')).toBe(true);
    });

    fireEvent.press(getByTestId('explore-filter-button'));
    await findByTestId('filter-sheet');
    fireEvent.press(getByTestId('filter-reset'));
    fireEvent.press(getByTestId('filter-apply'));
    await waitFor(() => {
      // Unfiltered query key is served from React Query cache (staleTime 60s),
      // so verify active-filter UI resets immediately.
      expect(getByTestId('explore-filter-button').props.accessibilityLabel).toBe('Filters');
    });
  });

  it('opens the shared location sheet from Change and updates Explore listing', async () => {
    mock.onGet('/discovery/search').reply(200, searchBody());
    mock.onGet('/discovery/cities').reply(200, { success: true, data: ['Bengaluru', 'Mumbai'] });
    mock.onGet('/discovery/areas').reply(200, { success: true, data: ['Bandra'] });

    const { findByTestId, getByTestId, queryByTestId } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    expect(queryByTestId('location-sheet')).toBeNull();
    fireEvent.press(getByTestId('explore-change-location'));
    expect(await findByTestId('location-sheet')).toBeTruthy();

    fireEvent.press(await findByTestId('city-Mumbai'));
    fireEvent.press(await findByTestId('area-Bandra'));
    fireEvent.press(getByTestId('location-apply'));

    await waitFor(() => {
      expect(useLocationStore.getState()).toMatchObject({
        city: 'Mumbai',
        area: 'Bandra',
        source: 'manual',
      });
    });
    await waitFor(() => {
      expect(
        mock.history.get.some(
          request => request.url === '/discovery/search' && request.params?.city === 'Mumbai' && request.params?.area === 'Bandra',
        ),
      ).toBe(true);
    });
    expect(queryByTestId('location-sheet')).toBeNull();
  });

  it('shows and reuses recent searches from storage', async () => {
    storage.__seed('bmt.recentSearches.v1', JSON.stringify(['paneer', 'biryani']));
    mock.onGet('/discovery/search').reply(200, searchBody());

    const { findByText, getByTestId } = renderExplore();
    expect(await findByText('Recent searches')).toBeTruthy();
    fireEvent.press(await findByText('biryani'));
    expect(getByTestId('explore-search-input').props.value).toBe('biryani');
    await waitFor(
      () => {
        expect(mock.history.get.some(request => request.params?.q === 'biryani')).toBe(true);
      },
      { timeout: 2500 },
    );
  });
});

describe('ExploreScreen — nearby mode', () => {
  it('shows GPS-off guidance and opens location settings', async () => {
    const openSettings = jest
      .spyOn(locationService, 'openLocationSettings')
      .mockResolvedValue(undefined);
    mock.onGet('/discovery/search').reply(200, searchBody());
    const { findByTestId, findByText, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));

    expect(await findByText('Turn on location services')).toBeTruthy();
    expect(
      await findByText(
        'Location services are off. Turn on Location (GPS) in your device settings, then try again, or pick your city manually.',
      ),
    ).toBeTruthy();
    expect(await findByText('Pick a city and area instead')).toBeTruthy();
    expect(mock.history.get.some(request => request.url === '/discovery/nearby')).toBe(false);

    fireEvent.press(await findByText('Open location settings'));
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('shows an immediate locating state and prevents duplicate location requests', async () => {
    let pendingSuccess: ((position: unknown) => void) | undefined;
    geoMock.mockImplementationOnce((success: (position: unknown) => void) => {
      pendingSuccess = success;
    });
    mock.onGet('/discovery/search').reply(200, searchBody());
    mock.onGet('/discovery/nearby').reply(200, {
      success: true,
      data: [makeNearby()],
      count: 1,
      radiusMeters: 5000,
    });

    const { findByTestId, findByText, getByTestId, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));
    expect(await findByTestId('explore-locating')).toBeTruthy();
    expect(await findByText(/Finding your location/)).toBeTruthy();
    expect(getByTestId('explore-mode-nearby')).toBeTruthy();

    // A second tap while the fix is in flight must not start another request.
    fireEvent.press(getByText('Nearby'));
    expect(geoMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      pendingSuccess?.({ coords: { latitude: 25.2138, longitude: 75.8648 } });
      await Promise.resolve();
    });

    expect(await findByTestId('explore-card-nearby-cafe')).toBeTruthy();
    const nearbyRequest = mock.history.get.find(request => request.url === '/discovery/nearby');
    expect(nearbyRequest?.params).toEqual({
      lat: 25.2138,
      lng: 75.8648,
      radius: 5000,
      limit: 20,
      sort: 'nearest',
    });
    expect(await findByText(/Near you · within 5 km/)).toBeTruthy();
    expect(getByTestId('explore-exit-nearby')).toBeTruthy();
  });

  it('explains a denied permission and lets the user retry', async () => {
    geoMock
      .mockImplementationOnce((_success: (position: unknown) => void, error: (err: unknown) => void) => {
        error({ code: 1, message: 'Permission denied' });
      })
      .mockImplementationOnce((success: (position: unknown) => void) => {
        success({ coords: { latitude: 12.97, longitude: 77.59 } });
      });
    mock.onGet('/discovery/search').reply(200, searchBody());
    mock.onGet('/discovery/nearby').reply(200, { success: true, data: [makeNearby()], count: 1 });

    const { findByTestId, findByText, getByTestId, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));
    expect(await findByText('Allow location access')).toBeTruthy();
    expect(await findByText(/Location permission was not granted/)).toBeTruthy();
    expect(getByTestId('explore-nearby-action')).toBeTruthy();

    fireEvent.press(getByTestId('explore-nearby-action'));
    expect(await findByTestId('explore-card-nearby-cafe')).toBeTruthy();
    expect(geoMock).toHaveBeenCalledTimes(2);
  });

  it('handles permanently blocked permission with app settings guidance', async () => {
    jest
      .spyOn(locationService, 'getCurrentPosition')
      .mockRejectedValueOnce(
        new LocationError(
          'permission_blocked',
          'Location permission is blocked. Open Settings > Apps > BookMyTable > Permissions > Location, choose "Allow", then try again.',
        ),
      );
    const openSettings = jest.spyOn(locationService, 'openAppSettings').mockResolvedValue(undefined);
    mock.onGet('/discovery/search').reply(200, searchBody());

    const { findByTestId, findByText, getByTestId, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));
    expect(await findByText('Location permission is blocked')).toBeTruthy();
    expect(await findByText(/Open Settings > Apps > BookMyTable > Permissions > Location/)).toBeTruthy();

    fireEvent.press(await findByText('Open app settings'));
    expect(openSettings).toHaveBeenCalledTimes(1);

    // Retrying after returning from settings makes a fresh attempt and
    // surfaces the new failure reason instead of silently doing nothing.
    fireEvent.press(getByTestId('explore-nearby-retry'));
    expect(await findByText('Turn on location services')).toBeTruthy();
  });

  it('shows a timeout message with a retry action', async () => {
    jest
      .spyOn(locationService, 'getCurrentPosition')
      .mockRejectedValueOnce(
        new LocationError(
          'timeout',
          'Finding your location took too long. Make sure Location is on and try again.',
        ),
      );
    mock.onGet('/discovery/search').reply(200, searchBody());

    const { findAllByText, findByTestId, findByText, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));
    expect(await findByText('Location check timed out')).toBeTruthy();
    expect(await findByText(/Finding your location took too long/)).toBeTruthy();
    expect((await findAllByText('Use my current location')).length).toBeGreaterThan(0);
  });

  it('shows a clear empty state when no restaurants are within the radius', async () => {
    useLocationStore.getState().setGps({ latitude: 12.97, longitude: 77.59 });
    mock.onGet('/discovery/search').reply(200, searchBody());
    mock.onGet('/discovery/nearby').reply(200, { success: true, data: [], count: 0 });

    const { findByTestId, findByText, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));
    expect(await findByText('No restaurants found')).toBeTruthy();
    expect(await findByText(/No restaurants found within 5 km/)).toBeTruthy();
  });

  it('shows a network error for nearby results and retries on demand', async () => {
    useLocationStore.getState().setGps({ latitude: 12.97, longitude: 77.59 });
    mock.onGet('/discovery/search').reply(200, searchBody());
    mock.onGet('/discovery/nearby').networkErrorOnce();
    mock.onGet('/discovery/nearby').reply(200, { success: true, data: [makeNearby()], count: 1 });

    const { findByTestId, findByText, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));
    expect(await findByText("Couldn't load restaurants")).toBeTruthy();
    expect(await findByText(/Can't reach BookMyTable/)).toBeTruthy();

    fireEvent.press(getByText('Try again'));
    expect(await findByTestId('explore-card-nearby-cafe')).toBeTruthy();
  });

  it('lets the user exit nearby mode back to normal exploration', async () => {
    useLocationStore.getState().setGps({ latitude: 12.97, longitude: 77.59 });
    mock.onGet('/discovery/search').reply(200, searchBody());
    mock.onGet('/discovery/nearby').reply(200, { success: true, data: [makeNearby()], count: 1 });

    const { findByTestId, getByTestId, getByText, queryByTestId } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));
    expect(await findByTestId('explore-card-nearby-cafe')).toBeTruthy();

    fireEvent.press(getByTestId('explore-exit-nearby'));
    expect(await findByTestId('explore-card-spice-garden')).toBeTruthy();
    expect(queryByTestId('explore-exit-nearby')).toBeNull();
  });

  it('does not send coordinates to /discovery/search when GPS is active', async () => {
    useLocationStore.getState().setGps({ latitude: 12.97, longitude: 77.59 });
    mock.onGet('/discovery/search').reply(200, searchBody());

    const { findByTestId } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    const searchRequest = mock.history.get.find(request => request.url === '/discovery/search');
    expect(searchRequest?.params).toMatchObject({ page: 1, limit: 20 });
    expect(searchRequest?.params).not.toHaveProperty('lat');
    expect(searchRequest?.params).not.toHaveProperty('lng');
  });

  it('queries /discovery/nearby with GPS coordinates, radius and sort', async () => {
    useLocationStore.getState().setGps({ latitude: 12.97, longitude: 77.59 });
    mock.onGet('/discovery/search').reply(200, searchBody());
    mock.onGet('/discovery/nearby').reply(200, {
      success: true,
      data: [makeNearby()],
      count: 1,
      radiusMeters: 5000,
    });

    const { findByTestId, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');

    fireEvent.press(getByText('Nearby'));

    const nearbyCard = await findByTestId('explore-card-nearby-cafe');
    expect(nearbyCard).toBeTruthy();
    const nearbyRequest = mock.history.get.find(request => request.url === '/discovery/nearby');
    expect(nearbyRequest?.params).toEqual({
      lat: 12.97,
      lng: 77.59,
      radius: 5000,
      limit: 20,
      sort: 'nearest',
    });
    expect(await findByTestId('explore-screen')).toBeTruthy();
    expect(getByText(/1 restaurant near you/)).toBeTruthy();
  });

  it('applies nearby-only filters (distance, rating, sort) to the request', async () => {
    useLocationStore.getState().setGps({ latitude: 12.97, longitude: 77.59 });
    mock.onGet('/discovery/search').reply(200, searchBody());
    mock.onGet('/discovery/nearby').reply(200, { success: true, data: [makeNearby()], count: 1 });

    const { findByTestId, getByTestId, getByText } = renderExplore();
    await findByTestId('explore-card-spice-garden');
    fireEvent.press(getByText('Nearby'));
    await findByTestId('explore-card-nearby-cafe');

    fireEvent.press(getByTestId('explore-filter-button'));
    fireEvent.press(getByText('2 km'));
    fireEvent.press(getByText('4.0+'));
    fireEvent.press(getByText('Top rated'));
    fireEvent.press(getByTestId('filter-apply'));

    await waitFor(() => {
      const latest = mock.history.get.filter(request => request.url === '/discovery/nearby').pop();
      expect(latest?.params).toMatchObject({
        radius: 2000,
        minRating: 4,
        sort: 'rating',
      });
    });
  });
});
