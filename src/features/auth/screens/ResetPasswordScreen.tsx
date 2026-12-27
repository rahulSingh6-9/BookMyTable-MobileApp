import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CircleCheck, KeyRound, Lock } from 'lucide-react-native';
import { useTheme } from '@/theme';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import type { RootStackParamList } from '@/navigation/types';
import { getErrorMessage } from '@/utils/errors';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormErrorBanner } from '@/components/ui/FormErrorBanner';
import { TextField } from '@/components/ui/TextField';
import { AuthScaffold } from '../components/AuthScaffold';
import { AUTH_FIELD_MAP, extractFieldErrors, useResetPasswordMutation } from '../hooks';
import { resetPasswordSchema, type ResetPasswordFormValues } from '../schemas';

type Props = NativeStackScreenProps<RootStackParamList, 'ResetPassword'>;

export function ResetPasswordScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const resetMutation = useResetPasswordMutation();
  const [done, setDone] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const deepLinkToken = route.params?.token ?? '';

  const { control, handleSubmit, setError } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: deepLinkToken, newPassword: '', confirmPassword: '' },
    mode: 'onTouched',
  });

  const submitting = resetMutation.isPending;

  const onSubmit = handleSubmit(async values => {
    if (submitting) {
      return;
    }
    setServerError(null);
    try {
      await resetMutation.mutateAsync({
        token: values.token.trim(),
        newPassword: values.newPassword,
      });
      setDone(true);
    } catch (error) {
      const fieldErrors = extractFieldErrors(error, AUTH_FIELD_MAP);
      const entries = Object.entries(fieldErrors);
      if (entries.length) {
        entries.forEach(([field, message]) => {
          setError(field as keyof ResetPasswordFormValues, { type: 'server', message });
        });
        return;
      }
      const message = getErrorMessage(error);
      if (/reset link|reset token/i.test(message)) {
        setError('token', { type: 'server', message });
        return;
      }
      setServerError(message);
    }
  });

  const goToLogin = () => {
    const origin = useAuthFlowStore.getState().origin;
    if (navigation.canGoBack()) {
      navigation.popTo('Login', { origin });
      return;
    }
    navigation.reset({
      index: 1,
      routes: [{ name: 'Welcome' }, { name: 'Login', params: { origin: 'welcome' } }],
    });
  };

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      goToLogin();
    }
  };

  if (done) {
    return (
      <AuthScaffold testID="reset-password-success" title="Password updated">
        <View style={[styles.successIcon, { backgroundColor: colors.successBg }]}>
          <CircleCheck size={34} color={colors.successText} strokeWidth={2} />
        </View>
        <AppText variant="body" color={colors.mutedForeground}>
          Your password has been reset successfully. Sign in with your new password.
        </AppText>
        <Button
          testID="reset-go-login"
          title="Go to sign in"
          onPress={goToLogin}
          size="lg"
        />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      testID="reset-password-screen"
      title="Set a new password"
      subtitle="Paste the reset token from your email, then choose a new password."
      onBack={goBack}>
      <Controller
        control={control}
        name="token"
        render={({ field, fieldState }) => (
          <TextField
            testID="reset-token"
            label="Reset token"
            placeholder="Paste your reset token"
            helper="Find it in your reset email after token= in the link."
            leftIcon={KeyRound}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
          />
        )}
      />
      <Controller
        control={control}
        name="newPassword"
        render={({ field, fieldState }) => (
          <TextField
            testID="reset-new-password"
            label="New password"
            placeholder="At least 6 characters"
            helper="Use 6 to 50 characters."
            leftIcon={Lock}
            secureToggle
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
          />
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field, fieldState }) => (
          <TextField
            testID="reset-confirm-password"
            label="Confirm new password"
            placeholder="Re-enter your new password"
            leftIcon={Lock}
            secureToggle
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={() => {
              void onSubmit();
            }}
          />
        )}
      />
      <FormErrorBanner message={serverError} />
      <Button
        testID="reset-submit"
        title="Reset password"
        onPress={onSubmit}
        loading={submitting}
        disabled={submitting}
        size="lg"
      />
      <AppText variant="caption" color={colors.mutedForeground} align="center">
        Reset links expire after a short time. If yours has expired, request a new one from the
        sign-in screen.
      </AppText>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
