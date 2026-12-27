import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CircleCheck, Mail } from 'lucide-react-native';
import { spacing, useTheme } from '@/theme';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import type { RootStackParamList } from '@/navigation/types';
import { getErrorMessage } from '@/utils/errors';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormErrorBanner } from '@/components/ui/FormErrorBanner';
import { TextField } from '@/components/ui/TextField';
import { AuthScaffold } from '../components/AuthScaffold';
import {
  AUTH_FIELD_MAP,
  extractFieldErrors,
  useForgotPasswordMutation,
} from '../hooks';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../schemas';

type Props = NativeStackScreenProps<RootStackParamList, 'ForgotPassword'>;

export function ForgotPasswordScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const forgotMutation = useForgotPasswordMutation();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const { control, handleSubmit, setError } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
    mode: 'onTouched',
  });

  const submitting = forgotMutation.isPending;

  const onSubmit = handleSubmit(async values => {
    if (submitting) {
      return;
    }
    setServerError(null);
    const email = values.email.trim().toLowerCase();
    try {
      await forgotMutation.mutateAsync(email);
      setSentTo(email);
    } catch (error) {
      const fieldErrors = extractFieldErrors(error, AUTH_FIELD_MAP);
      const entries = Object.entries(fieldErrors);
      if (entries.length) {
        entries.forEach(([field, message]) => {
          setError(field as keyof ForgotPasswordFormValues, { type: 'server', message });
        });
        return;
      }
      setServerError(getErrorMessage(error));
    }
  });

  const goBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace('Login', { origin: useAuthFlowStore.getState().origin });
    }
  };

  if (sentTo) {
    return (
      <AuthScaffold
        testID="forgot-password-sent"
        title="Check your email"
        onBack={goBack}>
        <View style={[styles.successIcon, { backgroundColor: colors.successBg }]}>
          <CircleCheck size={34} color={colors.successText} strokeWidth={2} />
        </View>
        <AppText variant="body" color={colors.mutedForeground}>
          If an account exists for{' '}
          <AppText variant="bodyMedium" color={colors.foreground}>
            {sentTo}
          </AppText>
          , we&apos;ve sent a password reset link.
        </AppText>
        <View style={[styles.note, { backgroundColor: colors.infoBg }]}>
          <AppText variant="caption" color={colors.infoText}>
            The link in the email opens the BookMyTable website in your browser. To reset your
            password inside the app instead, open the link, copy the token after{' '}
            <AppText variant="caption" weight="700" color={colors.infoText}>
              token=
            </AppText>{' '}
            and paste it on the next screen.
          </AppText>
        </View>
        <Button
          testID="forgot-have-token"
          title="I have a reset token"
          onPress={() => navigation.navigate('ResetPassword')}
          size="lg"
        />
        <Button title="Back to sign in" onPress={goBack} variant="outline" size="lg" />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold
      testID="forgot-password-screen"
      title="Forgot your password?"
      subtitle="Enter the email linked to your account and we'll send you a reset link."
      onBack={goBack}>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            testID="forgot-email"
            label="Email"
            placeholder="you@example.com"
            leftIcon={Mail}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="send"
            onSubmitEditing={() => {
              void onSubmit();
            }}
          />
        )}
      />
      <FormErrorBanner message={serverError} />
      <Button
        testID="forgot-submit"
        title="Send reset link"
        onPress={onSubmit}
        loading={submitting}
        disabled={submitting}
        size="lg"
      />
      <AppText variant="caption" color={colors.mutedForeground} align="center">
        For your security we always show the same confirmation, whether or not an account exists
        for that email.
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
  note: {
    borderRadius: 12,
    padding: spacing[3],
  },
});
