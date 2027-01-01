import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/services/http/apiClient';
import { sessionEvents } from '@/services/http/sessionEvents';
import { queryClient } from '@/app/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { useLocationStore } from '@/stores/locationStore';
import { HomeScreen } from '@/features/home/HomeScreen';
import { POPULAR_CUISINES } from '@/features/home/cuisines';
import { makeHomeSections, makeRestaurant } from '@/utils/test-utils/fixtures';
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
let nav: MockNavigation;

beforeEach(() => {
  mock.reset();
  sessionEvents.resetForTests();
  queryClient.clear();
  useAuthStore.getState().reset();
  useAuthFlowStore.getState().reset();
  useFavoritesStore.getState().reset();
  useLocationStore.getState().resetForTests();
  nav = createMockNavigation();
  (useNavigation as jest.Mock).mockReturnValue(nav);
});

afterAll(() => {
  mock.restore();
});

function renderHome() {
  return renderWithProviders(
    <HomeScreen navigation={nav as never} route={createMockRoute('Home') as never} />,
  );
}

describe('HomeScreen', () => {
  it('shows a skeleton while loading and then renders sections', async () => {
    let resolveRequest: (() => void) | undefined;
    const gate = new Promise<void>(resolve => {
      resolveRequest = resolve;
    });
    mock.onGet('/discovery/homepage-sections').reply(async () => {
      await gate;
      return [200, { success: true, data: makeHomeSections() }];
    });

    const { getByTestId, findByText, queryByText } = renderHome();
    expect(getByTestId('home-loading')).toBeTruthy();

    resolveRequest?.();
    expect(await findByText('Trending this week')).toBeTruthy();
    expect(await findByText('Spice Garden')).toBeTruthy();
    expect(queryByText('Hidden empty section')).toBeNull();
    expect(getByTestId('home-card-spice-garden')).toBeTruthy();
  });

  it('sends the selected city/area and opens restaurants and Explore', async () => {
    useLocationStore.getState().setManual({ city: 'Bengaluru', area: 'Indiranagar' });
    mock.onGet('/discovery/homepage-sections').reply(200, {
      success: true,
      data: makeHomeSections(),
    });

    const { findByTestId, getByTestId, getByText } = renderHome();
    const card = await findByTestId('home-card-spice-garden');
    expect(mock.history.get[0]?.params).toMatchObject({ city: 'Bengaluru', area: 'Indiranagar' });

    fireEvent.press(card);
    expect(nav.navigate).toHaveBeenCalledWith('RestaurantDetail', {
      slug: 'spice-garden',
      discoveryId: 'disc-1',
    });

    fireEvent.press(getByTestId('home-search'));
    expect(nav.navigate).toHaveBeenCalledWith('MainTabs', {
      screen: 'ExploreTab',
      params: {
        screen: 'Explore',
        params: expect.objectContaining({ requestId: expect.any(Number) }),
      },
    });

    const cuisine = POPULAR_CUISINES[0] as string;
    fireEvent.press(getByText(cuisine));
    expect(nav.navigate).toHaveBeenLastCalledWith('MainTabs', {
      screen: 'ExploreTab',
      params: {
        screen: 'Explore',
        params: expect.objectContaining({ initialCuisine: cuisine, requestId: expect.any(Number) }),
      },
    });
  });

  it('sends GPS coordinates when location came from the device', async () => {
    useLocationStore.getState().setGps({ latitude: 12.97, longitude: 77.59 });
    mock.onGet('/discovery/homepage-sections').reply(200, { success: true, data: [] });

    const { findByText } = renderHome();
    expect(await findByText('No restaurants to show yet')).toBeTruthy();
    await waitFor(() => {
      expect(mock.history.get[0]?.params).toEqual({ lat: 12.97, lng: 77.59 });
    });
  });

  it('shows an error state with retry', async () => {
    mock.onGet('/discovery/homepage-sections').replyOnce(500, {
      success: false,
      message: 'Internal Server Error',
    });
    mock.onGet('/discovery/homepage-sections').reply(200, {
      success: true,
      data: makeHomeSections(),
    });

    const { findByText } = renderHome();
    expect(await findByText("Couldn't load restaurants")).toBeTruthy();
    fireEvent.press(await findByText('Try again'));
    expect(await findByText('Trending this week')).toBeTruthy();
  });

  it('shows the signed-out sign in prompt and navigates to Login', async () => {
    useAuthStore.getState().setSignedOut();
    mock.onGet('/discovery/homepage-sections').reply(200, { success: true, data: [] });

    const { findByTestId, getByTestId } = renderHome();
    expect(await findByTestId('home-signin')).toBeTruthy();
    fireEvent.press(getByTestId('home-signin'));
    expect(nav.navigate).toHaveBeenCalledWith('Login', { origin: 'browse' });
    expect(useAuthFlowStore.getState().origin).toBe('browse');
  });

  it('greets a signed-in user by first name', async () => {
    useAuthStore.getState().setSignedIn({
      id: 'user-1',
      name: 'Asha Rao',
      email: 'asha@example.com',
      roles: ['customer'],
    });
    mock.onGet('/discovery/homepage-sections').reply(200, {
      success: true,
      data: [{ id: 'all', title: 'All restaurants', items: [makeRestaurant()] }],
    });

    const { findByText, queryByTestId } = renderHome();
    expect(await findByText('Hungry, Asha?')).toBeTruthy();
    expect(queryByTestId('home-signin')).toBeNull();
  });

  it('toggles a favorite for signed-in users', async () => {
    useAuthStore.getState().setSignedIn({
      id: 'user-1',
      name: 'Asha Rao',
      email: 'asha@example.com',
      roles: ['customer'],
    });
    useFavoritesStore.getState().setIds([]);
    mock.onGet('/discovery/homepage-sections').reply(200, {
      success: true,
      data: makeHomeSections(),
    });
    mock.onPost('/users/favorites/branch-1').reply(200, { success: true, restaurantId: 'branch-1' });

    const { findByTestId, getByLabelText } = renderHome();
    await findByTestId('home-card-spice-garden');
    fireEvent.press(getByLabelText('Add Spice Garden to favorites'));
    await waitFor(() => {
      expect(useFavoritesStore.getState().ids).toContain('branch-1');
    });
  });

  it('opens the location picker from Choose location and updates location state', async () => {
    mock.onGet('/discovery/homepage-sections').reply(200, {
      success: true,
      data: makeHomeSections(),
    });
    mock.onGet('/discovery/cities').reply(200, { success: true, data: ['Bengaluru', 'Pune'] });
    mock.onGet('/discovery/areas').reply(200, { success: true, data: ['Indiranagar'] });

    const { findByTestId, getByTestId, queryByTestId } = renderHome();
    await findByTestId('home-card-spice-garden');

    expect(queryByTestId('location-sheet')).toBeNull();
    fireEvent.press(getByTestId('location-chip'));
    // Repeated taps should keep a single sheet open without crashing.
    fireEvent.press(getByTestId('location-chip'));
    expect(await findByTestId('location-sheet')).toBeTruthy();

    fireEvent.press(await findByTestId('city-Bengaluru'));
    fireEvent.press(await findByTestId('area-Indiranagar'));
    fireEvent.press(getByTestId('location-apply'));

    await waitFor(() => {
      expect(useLocationStore.getState()).toMatchObject({
        city: 'Bengaluru',
        area: 'Indiranagar',
        source: 'manual',
      });
    });
    expect(queryByTestId('location-sheet')).toBeNull();
  });
});
