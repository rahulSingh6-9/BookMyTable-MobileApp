import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  forgotPassword,
  loginWeb,
  resetPassword,
  signup,
  type LoginPayload,
  type ResetPasswordPayload,
} from '@/api/auth.api';
import { establishSession } from '@/app/session';
import { isApiError } from '@/services/http/ApiError';
import type { AuthOrigin, RootStackParamList } from '@/navigation/types';
import { toE164India } from '@/utils/phone';
import type { SignupFormValues } from './schemas';

/** Maps backend Joi field paths onto React Hook Form field names. */
export const AUTH_FIELD_MAP: Record<string, string> = {
  email: 'email',
  password: 'password',
  name: 'name',
  phone: 'phoneLocal',
  newPassword: 'newPassword',
  confirmPassword: 'confirmPassword',
  token: 'token',
};

/** Extracts backend validation errors into `{ formField: message }`. */
export function extractFieldErrors(
  error: unknown,
  fieldMap: Record<string, string>,
): Record<string, string> {
  if (!isApiError(error) || !error.fieldErrors) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const fieldError of error.fieldErrors) {
    const root = fieldError.field.split('.')[0] ?? '';
    const mapped = fieldMap[root];
    if (mapped && !result[mapped]) {
      result[mapped] = fieldError.message || 'Please check this field.';
    }
  }
  return result;
}

export function useLoginMutation() {
  return useMutation({
    mutationFn: (payload: LoginPayload) => loginWeb(payload),
    onSuccess: async result => {
      await establishSession(result);
    },
  });
}

export function useSignupMutation() {
  return useMutation({
    mutationFn: (values: SignupFormValues) =>
      signup({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        phone: toE164India(values.phoneLocal),
      }),
    onSuccess: async result => {
      await establishSession(result);
    },
  });
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (email: string) => forgotPassword(email.trim().toLowerCase()),
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: (payload: ResetPasswordPayload) => resetPassword(payload),
  });
}

/**
 * Called after a successful login/signup. When the flow was started from a
 * protected action while browsing, we simply pop back to the screen that
 * asked for authentication (tabs and detail screens stay mounted). Otherwise
 * the welcome/auth screens are replaced by MainTabs.
 */
export function useFinishAuth(origin: AuthOrigin): () => void {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return useCallback(() => {
    // Read the origin passed by the screen: `establishSession` resets the
    // flow store, so the store value can no longer be trusted here.
    if (origin === 'browse' && navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    navigation.reset({
      index: 0,
      routes: [{ name: 'MainTabs', params: { screen: 'HomeTab', params: { screen: 'Home' } } }],
    });
  }, [navigation, origin]);
}
