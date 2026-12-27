import React from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { act, fireEvent } from '@testing-library/react-native';
import { MainTabs } from '@/navigation/MainTabs';
import type { MainTabParamList } from '@/navigation/types';
import { renderWithProviders } from '@/utils/test-utils/render';

jest.mock('@/features/home/HomeScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { HomeScreen: () => mockReact.createElement(Text, null, 'Home stub') };
});

jest.mock('@/features/explore/ExploreScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { ExploreScreen: () => mockReact.createElement(Text, null, 'Explore stub') };
});

jest.mock('@/features/bookings/BookingsScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { BookingsScreen: () => mockReact.createElement(Text, null, 'Bookings stub') };
});

jest.mock('@/features/profile/ProfileScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { ProfileScreen: () => mockReact.createElement(Text, null, 'Profile stub') };
});

jest.mock('@/features/restaurant/screens/RestaurantDetailScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { RestaurantDetailScreen: () => mockReact.createElement(Text, null, 'RestaurantDetail stub') };
});

jest.mock('@/features/restaurant/screens/RestaurantMenuScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { RestaurantMenuScreen: () => mockReact.createElement(Text, null, 'RestaurantMenu stub') };
});

jest.mock('@/features/restaurant/screens/RestaurantReviewsScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { RestaurantReviewsScreen: () => mockReact.createElement(Text, null, 'RestaurantReviews stub') };
});

jest.mock('@/features/restaurant/screens/RestaurantInfoScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { RestaurantInfoScreen: () => mockReact.createElement(Text, null, 'RestaurantInfo stub') };
});

jest.mock('@/features/restaurant/screens/GalleryScreen', () => {
  const mockReact = require('react');
  const { Text } = require('react-native');
  return { GalleryScreen: () => mockReact.createElement(Text, null, 'Gallery stub') };
});

const navRef = createNavigationContainerRef<MainTabParamList>();

function renderMainTabs() {
  return renderWithProviders(
    <NavigationContainer ref={navRef}>
      <MainTabs />
    </NavigationContainer>,
  );
}

describe('MainTabs navigator registration', () => {
  it('mounts the Home stack without invalid navigator children', async () => {
    const screen = renderMainTabs();
    expect(await screen.findByText('Home stub')).toBeTruthy();
    expect(screen.getByTestId('tab-home')).toBeTruthy();
    expect(screen.getByTestId('tab-explore')).toBeTruthy();
    expect(screen.getByTestId('tab-bookings')).toBeTruthy();
    expect(screen.getByTestId('tab-profile')).toBeTruthy();
  });

  it('keeps restaurant screens reachable from Home and Explore stacks', async () => {
    const screen = renderMainTabs();
    await screen.findByText('Home stub');

    act(() => {
      navRef.navigate('HomeTab', {
        screen: 'RestaurantDetail',
        params: { slug: 'royal-spice-hub-delhi' },
      });
    });
    expect(await screen.findByText('RestaurantDetail stub')).toBeTruthy();

    fireEvent.press(screen.getByTestId('tab-explore'));
    expect(await screen.findByText('Explore stub')).toBeTruthy();

    act(() => {
      navRef.navigate('ExploreTab', {
        screen: 'Gallery',
        params: { images: ['https://example.com/a.jpg'], index: 0 },
      });
    });
    expect(await screen.findByText('Gallery stub')).toBeTruthy();
  });

  it('switches between all bottom tabs', async () => {
    const screen = renderMainTabs();
    await screen.findByText('Home stub');

    fireEvent.press(screen.getByTestId('tab-bookings'));
    expect(await screen.findByText('Bookings stub')).toBeTruthy();

    fireEvent.press(screen.getByTestId('tab-profile'));
    expect(await screen.findByText('Profile stub')).toBeTruthy();

    fireEvent.press(screen.getByTestId('tab-explore'));
    expect(await screen.findByText('Explore stub')).toBeTruthy();

    fireEvent.press(screen.getByTestId('tab-home'));
    expect(await screen.findByText('Home stub')).toBeTruthy();
  });
});
