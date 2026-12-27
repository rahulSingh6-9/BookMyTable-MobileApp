import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';
import { useNavigation } from '@react-navigation/native';
import MockAdapter from 'axios-mock-adapter';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Keychain from 'react-native-keychain';
import { apiClient } from '@/services/http/apiClient';
import { tokenStore } from '@/services/http/tokenStore';
import { sessionEvents } from '@/services/http/sessionEvents';
import { queryClient } from '@/app/queryClient';
import { useAuthStore } from '@/stores/authStore';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import { useFavoritesStore } from '@/stores/favoritesStore';
import { LoginScreen } from '@/features/auth/screens/LoginScreen';
import { SignupScreen } from '@/features/auth/screens/SignupScreen';
import { ForgotPasswordScreen } from '@/features/auth/screens/ForgotPasswordScreen';
import { ResetPasswordScreen } from '@/features/auth/screens/ResetPasswordScreen';
import { WelcomeScreen } from '@/features/auth/screens/WelcomeScreen';
import { loginSchema, resetPasswordSchema, signupSchema } from '@/features/auth/schemas';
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
const storage = AsyncStorage as unknown as { __reset: () => void; __dump: () => Record<string, string> };
const keychain = Keychain as unknown as { __resetStore: () => void };

const AUTH_RESPONSE = {
  success: true,
  message: 'Login successful',
  data: {
    token: 'login-jwt',
    scope: 'web',
    user: { id: 'user-1', name: 'Asha Rao', email: 'asha@example.com', roles: ['customer'] },
  },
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
  nav = createMockNavigation();
  (useNavigation as jest.Mock).mockReturnValue(nav);
});

afterAll(() => {
  mock.restore();
});

describe('auth schemas', () => {
  it('normalizes email and validates login fields', () => {
    expect(loginSchema.parse({ email: '  Asha@Example.com ', password: 'secret1' })).toEqual({
      email: 'asha@example.com',
      password: 'secret1',
    });
    const invalid = loginSchema.safeParse({ email: 'bad', password: '123' });
    expect(invalid.success).toBe(false);
    if (!invalid.success) {
      expect(invalid.error.issues.map(issue => issue.message)).toEqual(
        expect.arrayContaining(['Enter a valid email address', 'Password must be at least 6 characters']),
      );
    }
  });

  it('validates signup including 10-digit Indian mobile numbers', () => {
    const ok = signupSchema.safeParse({
      name: ' Asha Rao ',
      email: 'ASHA@example.com',
      phoneLocal: '9876543210',
      password: 'secret1',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', phoneLocal: '9876543210' });
    }
    const badPhone = signupSchema.safeParse({
      name: 'Asha Rao',
      email: 'asha@example.com',
      phoneLocal: '5876543210',
      password: 'secret1',
    });
    expect(badPhone.success).toBe(false);
  });

  it('requires matching passwords on reset', () => {
    const mismatch = resetPasswordSchema.safeParse({
      token: 'tok',
      newPassword: 'secret1',
      confirmPassword: 'secret2',
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.path).toEqual(['confirmPassword']);
    }
  });
});

describe('WelcomeScreen', () => {
  it('navigates to login, signup, and guest browsing', () => {
    const { getByTestId } = renderWithProviders(
      <WelcomeScreen navigation={nav as never} route={createMockRoute('Welcome') as never} />,
    );
    fireEvent.press(getByTestId('welcome-signin'));
    expect(nav.navigate).toHaveBeenCalledWith('Login', { origin: 'welcome' });
    expect(useAuthFlowStore.getState().origin).toBe('welcome');

    fireEvent.press(getByTestId('welcome-signup'));
    expect(nav.navigate).toHaveBeenCalledWith('Signup', { origin: 'welcome' });

    fireEvent.press(getByTestId('welcome-guest'));
    expect(nav.reset).toHaveBeenCalledWith({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'HomeTab', params: { screen: 'Home' } } }],
    });
  });
});

describe('LoginScreen', () => {
  it('shows validation errors for an empty submit', async () => {
    const { getByTestId, findByText } = renderWithProviders(
      <LoginScreen
        navigation={nav as never}
        route={createMockRoute('Login', { origin: 'welcome' }) as never}
      />,
    );
    expect(getByTestId('login-screen')).toBeTruthy();
    expect(useAuthFlowStore.getState().origin).toBe('welcome');
    fireEvent.press(getByTestId('login-submit'));
    expect(await findByText('Email is required')).toBeTruthy();
    expect(await findByText('Password is required')).toBeTruthy();
    expect(mock.history.post).toHaveLength(0);
  });

  it('signs in, stores the session, and resets to MainTabs for welcome-origin logins', async () => {
    mock.onPost('/auth/login/web').reply(200, AUTH_RESPONSE);
    const { getByTestId } = renderWithProviders(
      <LoginScreen
        navigation={nav as never}
        route={createMockRoute('Login', { origin: 'welcome' }) as never}
      />,
    );
    fireEvent.changeText(getByTestId('login-email'), '  Asha@Example.com ');
    fireEvent.changeText(getByTestId('login-password'), 'secret1');
    fireEvent.press(getByTestId('login-submit'));

    await waitFor(() => {
      expect(nav.reset).toHaveBeenCalledWith({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'HomeTab', params: { screen: 'Home' } } }],
      });
    });
    expect(JSON.parse(mock.history.post[0]?.data as string)).toEqual({
      email: 'asha@example.com',
      password: 'secret1',
    });
    expect(useAuthStore.getState().status).toBe('signedIn');
    expect(tokenStore.getCachedToken()).toBe('login-jwt');
    expect(JSON.stringify(storage.__dump())).not.toContain('login-jwt');
  });

  it('pops back to the previous screen when login started from a protected action', async () => {
    mock.onPost('/auth/login/web').reply(200, AUTH_RESPONSE);
    const { getByTestId } = renderWithProviders(
      <LoginScreen
        navigation={nav as never}
        route={createMockRoute('Login', { origin: 'browse' }) as never}
      />,
    );
    fireEvent.changeText(getByTestId('login-email'), 'asha@example.com');
    fireEvent.changeText(getByTestId('login-password'), 'secret1');
    fireEvent.press(getByTestId('login-submit'));

    await waitFor(() => {
      expect(nav.goBack).toHaveBeenCalledTimes(1);
    });
    expect(nav.reset).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('signedIn');
  });

  it('shows the friendly error for wrong credentials and stays on the form', async () => {
    mock.onPost('/auth/login/web').reply(401, { success: false, message: 'Invalid credentials' });
    const { getByTestId, findByText } = renderWithProviders(
      <LoginScreen
        navigation={nav as never}
        route={createMockRoute('Login', { origin: 'welcome' }) as never}
      />,
    );
    fireEvent.changeText(getByTestId('login-email'), 'asha@example.com');
    fireEvent.changeText(getByTestId('login-password'), 'wrongpass');
    fireEvent.press(getByTestId('login-submit'));

    expect(await findByText('Incorrect email or password.')).toBeTruthy();
    expect(nav.reset).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('bootstrapping');
  });

  it('explains when the session cannot be saved securely', async () => {
    mock.onPost('/auth/login/web').reply(200, AUTH_RESPONSE);
    const spy = jest
      .spyOn(Keychain, 'setGenericPassword')
      .mockRejectedValueOnce(new Error('keystore unavailable'));
    const { getByTestId, findByText } = renderWithProviders(
      <LoginScreen
        navigation={nav as never}
        route={createMockRoute('Login', { origin: 'welcome' }) as never}
      />,
    );
    fireEvent.changeText(getByTestId('login-email'), 'asha@example.com');
    fireEvent.changeText(getByTestId('login-password'), 'secret1');
    fireEvent.press(getByTestId('login-submit'));

    expect(
      await findByText("Couldn't save your session securely on this device. Please try again."),
    ).toBeTruthy();
    expect(nav.reset).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('bootstrapping');
    spy.mockRestore();
  });

  it('links to signup and forgot password', () => {
    const { getByTestId } = renderWithProviders(
      <LoginScreen
        navigation={nav as never}
        route={createMockRoute('Login', { origin: 'browse' }) as never}
      />,
    );
    fireEvent.press(getByTestId('login-forgot'));
    expect(nav.navigate).toHaveBeenCalledWith('ForgotPassword');
    fireEvent.press(getByTestId('login-go-signup'));
    expect(nav.replace).toHaveBeenCalledWith('Signup', { origin: 'browse' });
  });
});

describe('SignupScreen', () => {
  it('sends E.164 phone and signs the new user in', async () => {
    mock.onPost('/auth/signup').reply(201, {
      ...AUTH_RESPONSE,
      data: { ...AUTH_RESPONSE.data, token: 'signup-jwt', isNewUser: true },
    });
    const { getByTestId, findByText } = renderWithProviders(
      <SignupScreen
        navigation={nav as never}
        route={createMockRoute('Signup', { origin: 'welcome' }) as never}
      />,
    );
    expect(await findByText(/SMS verification isn't available in the app yet/)).toBeTruthy();
    fireEvent.changeText(getByTestId('signup-name'), 'Asha Rao');
    fireEvent.changeText(getByTestId('signup-email'), 'asha@example.com');
    fireEvent.changeText(getByTestId('signup-phone'), '98765 43210');
    fireEvent.changeText(getByTestId('signup-password'), 'secret1');
    fireEvent.press(getByTestId('signup-submit'));

    await waitFor(() => {
      expect(nav.reset).toHaveBeenCalled();
    });
    expect(JSON.parse(mock.history.post[0]?.data as string)).toEqual({
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'secret1',
      phone: '+919876543210',
    });
    expect(useAuthStore.getState().status).toBe('signedIn');
  });

  it('shows the duplicate-account message', async () => {
    mock.onPost('/auth/signup').reply(500, { success: false, message: 'User already exists' });
    const { getByTestId, findByText } = renderWithProviders(
      <SignupScreen
        navigation={nav as never}
        route={createMockRoute('Signup', { origin: 'welcome' }) as never}
      />,
    );
    fireEvent.changeText(getByTestId('signup-name'), 'Asha Rao');
    fireEvent.changeText(getByTestId('signup-email'), 'asha@example.com');
    fireEvent.changeText(getByTestId('signup-phone'), '9876543210');
    fireEvent.changeText(getByTestId('signup-password'), 'secret1');
    fireEvent.press(getByTestId('signup-submit'));

    expect(
      await findByText('An account with this email already exists. Try signing in instead.'),
    ).toBeTruthy();
  });
});

describe('ForgotPasswordScreen', () => {
  it('confirms with honest web-link copy after a 202', async () => {
    mock.onPost('/auth/forgot-password').reply(202, {
      success: true,
      message: 'If that email exists, a reset link has been sent',
      data: {},
    });
    const { getByTestId, findByTestId, findByText } = renderWithProviders(
      <ForgotPasswordScreen navigation={nav as never} route={createMockRoute('ForgotPassword') as never} />,
    );
    fireEvent.changeText(getByTestId('forgot-email'), 'asha@example.com');
    fireEvent.press(getByTestId('forgot-submit'));

    expect(await findByTestId('forgot-password-sent')).toBeTruthy();
    expect(
      await findByText(/opens the BookMyTable website in your browser/i),
    ).toBeTruthy();
    expect(JSON.parse(mock.history.post[0]?.data as string)).toEqual({ email: 'asha@example.com' });
  });
});

describe('ResetPasswordScreen', () => {
  it('prefills a deep-link token and completes the reset', async () => {
    mock.onPost('/auth/reset-password').reply(200, {
      success: true,
      message: 'Password reset successful',
      data: {},
    });
    const { getByTestId, findByTestId } = renderWithProviders(
      <ResetPasswordScreen
        navigation={nav as never}
        route={createMockRoute('ResetPassword', { token: 'deep-token' }) as never}
      />,
    );
    expect(getByTestId('reset-token').props.value).toBe('deep-token');
    fireEvent.changeText(getByTestId('reset-new-password'), 'newsecret');
    fireEvent.changeText(getByTestId('reset-confirm-password'), 'newsecret');
    fireEvent.press(getByTestId('reset-submit'));

    expect(await findByTestId('reset-password-success')).toBeTruthy();
    expect(JSON.parse(mock.history.post[0]?.data as string)).toEqual({
      token: 'deep-token',
      newPassword: 'newsecret',
    });

    fireEvent.press(getByTestId('reset-go-login'));
    expect(nav.popTo).toHaveBeenCalledWith('Login', { origin: 'welcome' });
  });

  it('maps an invalid or expired token onto the token field', async () => {
    mock.onPost('/auth/reset-password').reply(500, {
      success: false,
      message: 'Invalid or expired reset token',
    });
    const { getByTestId, findByText } = renderWithProviders(
      <ResetPasswordScreen
        navigation={nav as never}
        route={createMockRoute('ResetPassword') as never}
      />,
    );
    fireEvent.changeText(getByTestId('reset-token'), 'stale-token');
    fireEvent.changeText(getByTestId('reset-new-password'), 'newsecret');
    fireEvent.changeText(getByTestId('reset-confirm-password'), 'newsecret');
    fireEvent.press(getByTestId('reset-submit'));

    expect(
      await findByText('This reset link is invalid or has expired. Please request a new one.'),
    ).toBeTruthy();
    expect(getByTestId('reset-password-screen')).toBeTruthy();
  });

  it('falls back to a fresh Welcome → Login stack when there is nothing to pop to', async () => {
    nav = createMockNavigation(false);
    (useNavigation as jest.Mock).mockReturnValue(nav);
    mock.onPost('/auth/reset-password').reply(200, { success: true, data: {} });
    const { getByTestId, findByTestId } = renderWithProviders(
      <ResetPasswordScreen
        navigation={nav as never}
        route={createMockRoute('ResetPassword', { token: 'deep-token' }) as never}
      />,
    );
    fireEvent.changeText(getByTestId('reset-new-password'), 'newsecret');
    fireEvent.changeText(getByTestId('reset-confirm-password'), 'newsecret');
    fireEvent.press(getByTestId('reset-submit'));
    await findByTestId('reset-password-success');
    fireEvent.press(getByTestId('reset-go-login'));
    expect(nav.popTo).not.toHaveBeenCalled();
    expect(nav.reset).toHaveBeenCalledWith({
      index: 1,
      routes: [{ name: 'Welcome' }, { name: 'Login', params: { origin: 'welcome' } }],
    });
  });
});
