import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import MockAdapter from 'axios-mock-adapter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import { resetToWelcome } from '@/navigation/navigationRef';
import { apiClient } from '@/services/http/apiClient';
import { sessionEvents } from '@/services/http/sessionEvents';
import { tokenStore } from '@/services/http/tokenStore';
import { queryClient } from '@/app/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { useLocationStore } from '@/stores/locationStore';
import { useToastStore } from '@/stores/toastStore';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { BookingsScreen } from '@/features/bookings/BookingsScreen';
import { makeProfile } from '@/utils/test-utils/fixtures';
import {
  createMockNavigation,
  type MockNavigation,
} from '@/utils/test-utils/navigation';
import { renderWithProviders } from '@/utils/test-utils/render';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: jest.fn(),
}));

jest.mock('@/navigation/navigationRef', () => ({
  resetToWelcome: jest.fn(),
}));

const mock = new MockAdapter(apiClient);
const storage = AsyncStorage as unknown as { __reset: () => void; __dump: () => Record<string, string> };
const keychain = Keychain as unknown as { __resetStore: () => void };

const USER = {
  id: 'user-1',
  name: 'Asha Rao',
  email: 'asha@example.com',
  roles: ['customer'],
};

let nav: MockNavigation;

beforeEach(async () => {
  mock.reset();
  sessionEvents.resetForTests();
  queryClient.clear();
  storage.__reset();
  keychain.__resetStore();
  await tokenStore.clearToken();
  tokenStore.resetCacheForTests();
  useAuthStore.getState().reset();
  useAuthFlowStore.getState().reset();
  useFavoritesStore.getState().reset();
  useLocationStore.getState().resetForTests();
  useToastStore.getState().clear();
  (resetToWelcome as jest.Mock).mockClear();
  nav = createMockNavigation();
  (useNavigation as jest.Mock).mockReturnValue(nav);
});

afterAll(() => {
  mock.restore();
});

describe('ProfileScreen', () => {
  it('shows a sign-in prompt when signed out and routes to Login/Signup', () => {
    useAuthStore.getState().setSignedOut();
    const { getByTestId } = renderWithProviders(<ProfileScreen />);
    expect(getByTestId('profile-signed-out')).toBeTruthy();
    expect(getByTestId('profile-signin')).toBeTruthy();

    fireEvent.press(getByTestId('profile-signin'));
    expect(nav.navigate).toHaveBeenCalledWith('Login', { origin: 'browse' });
    expect(useAuthFlowStore.getState().origin).toBe('browse');

    fireEvent.press(getByTestId('profile-signup'));
    expect(nav.navigate).toHaveBeenCalledWith('Signup', { origin: 'browse' });
    expect(useAuthFlowStore.getState().origin).toBe('browse');
    expect(mock.history.get).toHaveLength(0);
  });

  it('renders the signed-in profile, unverified phone notice and loyalty card', async () => {
    useAuthStore.getState().setSignedIn(USER);
    mock.onGet('/users/me').reply(200, {
      success: true,
      data: makeProfile({
        loyalty: { tier: 'silver', rewardPoints: 40, totalBookings: 4, nextTierPoints: 1250 },
      }),
    });

    const { getByTestId, getByText, findByText } = renderWithProviders(<ProfileScreen />);
    expect(await findByText('Asha Rao')).toBeTruthy();
    expect(getByTestId('profile-name')).toBeTruthy();
    expect(getByText('asha@example.com')).toBeTruthy();
    expect(getByText('+91 98765 43210')).toBeTruthy();
    expect(getByText('Not verified')).toBeTruthy();
    expect(getByText(/SMS verification isn't available in the app yet/)).toBeTruthy();
    expect(getByTestId('profile-loyalty')).toBeTruthy();
    expect(getByText('Silver')).toBeTruthy();
    expect(getByText('1,250 points to your next tier')).toBeTruthy();
    expect(getByText(/Loyalty details are shown read-only/)).toBeTruthy();
    expect(getByText('More profile options are on the way')).toBeTruthy();
    // The signed-out state must not be rendered while signed in.
    expect(() => getByTestId('profile-signed-out')).toThrow();
  });

  it('hides the loyalty card when absent and shows Verified for verified phone numbers', async () => {
    useAuthStore.getState().setSignedIn(USER);
    mock.onGet('/users/me').reply(200, {
      success: true,
      data: makeProfile({
        phone: { e164: '+919876543210', isVerified: true },
      }),
    });

    const { queryByTestId, findByText, getByText, queryByText } = renderWithProviders(
      <ProfileScreen />,
    );
    expect(await findByText('Asha Rao')).toBeTruthy();
    expect(queryByTestId('profile-loyalty')).toBeNull();
    expect(getByText('Verified')).toBeTruthy();
    expect(queryByText('Not verified')).toBeNull();
    expect(queryByText(/SMS verification isn't available in the app yet/)).toBeNull();
  });

  it('shows loading then a retryable error state', async () => {
    useAuthStore.getState().setSignedIn(USER);
    mock.onGet('/users/me').replyOnce(500, {
      success: false,
      message: 'Internal Server Error',
    });
    mock.onGet('/users/me').reply(200, { success: true, data: makeProfile() });

    const { getByTestId, findByTestId, findByText } = renderWithProviders(<ProfileScreen />);
    expect(getByTestId('profile-loading')).toBeTruthy();
    expect(await findByTestId('profile-error')).toBeTruthy();
    expect(await findByText("Couldn't load your profile")).toBeTruthy();
    fireEvent.press(await findByText('Try again'));
    expect(await findByText('Asha Rao')).toBeTruthy();
  });

  it('confirms logout, clears the local session, and resets to Welcome', async () => {
    useAuthStore.getState().setSignedIn(USER);
    await tokenStore.saveToken('logout-jwt');
    mock.onGet('/users/me').reply(200, { success: true, data: makeProfile() });

    const { findByText, getByTestId, getByText, getAllByText, queryByText } = renderWithProviders(
      <ProfileScreen />,
    );
    await findByText('Asha Rao');

    // Cancel first: the dialog closes without logging out.
    fireEvent.press(getByTestId('profile-logout'));
    expect(await findByText('Log out?')).toBeTruthy();
    fireEvent.press(getByText('Cancel'));
    await waitFor(() => {
      expect(queryByText('Log out?')).toBeNull();
    });
    expect(resetToWelcome).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signedIn');

    // Confirm: local session is cleared and navigation resets to Welcome.
    fireEvent.press(getByTestId('profile-logout'));
    await findByText('Log out?');
    const logoutButtons = getAllByText('Log out');
    fireEvent.press(logoutButtons[logoutButtons.length - 1] as never);

    await waitFor(() => {
      expect(resetToWelcome).toHaveBeenCalledTimes(1);
    });
    expect(useAuthStore.getState().status).toBe('signedOut');
    expect(useAuthStore.getState().user).toBeNull();
    tokenStore.resetCacheForTests();
    await expect(tokenStore.getToken()).resolves.toBeNull();
    expect(storage.__dump()['bmt.profile.v1']).toBeUndefined();
    expect(useFavoritesStore.getState().ids).toEqual([]);
  });
});

describe('BookingsScreen', () => {
  it('asks signed-out visitors to sign in or create an account', () => {
    useAuthStore.getState().setSignedOut();
    const { getByTestId } = renderWithProviders(<BookingsScreen />);
    expect(getByTestId('bookings-signed-out')).toBeTruthy();

    fireEvent.press(getByTestId('bookings-signin'));
    expect(nav.navigate).toHaveBeenCalledWith('Login', { origin: 'browse' });
    expect(useAuthFlowStore.getState().origin).toBe('browse');

    fireEvent.press(getByTestId('bookings-signup'));
    expect(nav.navigate).toHaveBeenCalledWith('Signup', { origin: 'browse' });
    expect(nav.navigate).toHaveBeenCalledTimes(2);
  });

  it('shows an honest coming-soon state for signed-in users and links to Explore', () => {
    useAuthStore.getState().setSignedIn(USER);
    const { getByTestId, getByText, queryByTestId } = renderWithProviders(<BookingsScreen />);
    expect(getByTestId('bookings-coming-soon')).toBeTruthy();
    expect(queryByTestId('bookings-signed-out')).toBeNull();
    expect(getByText('Online table booking is coming next')).toBeTruthy();
    expect(getByText(/there are no bookings to show/)).toBeTruthy();

    fireEvent.press(getByTestId('bookings-explore'));
    expect(nav.navigate).toHaveBeenCalledWith('MainTabs', {
      screen: 'ExploreTab',
      params: { screen: 'Explore' },
    });
  });
});
