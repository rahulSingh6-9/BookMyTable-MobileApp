import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Info, Lock, Mail, Phone, UserRound } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { useAuthFlowStore } from '@/stores/authFlowStore';
import type { AuthOrigin, RootStackParamList } from '@/navigation/types';
import { getErrorMessage } from '@/utils/errors';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { FormErrorBanner } from '@/components/ui/FormErrorBanner';
import { TextField } from '@/components/ui/TextField';
import { AuthScaffold } from '../components/AuthScaffold';
import {
  AUTH_FIELD_MAP,
  extractFieldErrors,
  useFinishAuth,
  useSignupMutation,
} from '../hooks';
import { signupSchema, type SignupFormValues } from '../schemas';

type Props = NativeStackScreenProps<RootStackParamList, 'Signup'>;

export function SignupScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const origin: AuthOrigin = route.params?.origin ?? 'welcome';
  const setOrigin = useAuthFlowStore(state => state.setOrigin);
  const signupMutation = useSignupMutation();
  const finishAuth = useFinishAuth(origin);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(origin);
  }, [origin, setOrigin]);

  const { control, handleSubmit, setError } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: '', email: '', phoneLocal: '', password: '' },
    mode: 'onTouched',
  });

  const submitting = signupMutation.isPending;

  const onSubmit = handleSubmit(async values => {
    if (submitting) {
      return;
    }
    setServerError(null);
    try {
      await signupMutation.mutateAsync(values);
      finishAuth();
    } catch (error) {
      const fieldErrors = extractFieldErrors(error, AUTH_FIELD_MAP);
      const entries = Object.entries(fieldErrors);
      if (entries.length) {
        entries.forEach(([field, message]) => {
          setError(field as keyof SignupFormValues, { type: 'server', message });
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
      navigation.replace('Welcome');
    }
  };

  return (
    <AuthScaffold
      testID="signup-screen"
      title="Create your account"
      subtitle="Save favourites and keep your details in one place."
      onBack={goBack}>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            testID="signup-name"
            label="Full name"
            placeholder="Your name"
            leftIcon={UserRound}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            testID="signup-email"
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
            returnKeyType="next"
          />
        )}
      />
      <Controller
        control={control}
        name="phoneLocal"
        render={({ field, fieldState }) => (
          <TextField
            testID="signup-phone"
            label="Mobile number"
            placeholder="9876543210"
            helper="10-digit Indian mobile number. We add +91 automatically."
            leftIcon={Phone}
            value={field.value}
            onChangeText={text => field.onChange(text.replace(/\D+/g, '').slice(0, 10))}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            maxLength={10}
            returnKeyType="next"
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            testID="signup-password"
            label="Password"
            placeholder="At least 6 characters"
            leftIcon={Lock}
            secureToggle
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            helper="Use 6 to 50 characters."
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

      <View style={[styles.notice, { backgroundColor: colors.infoBg }]}>
        <Info size={17} color={colors.infoText} strokeWidth={2.2} />
        <AppText variant="caption" color={colors.infoText} style={styles.noticeText}>
          SMS verification isn&apos;t available in the app yet. Your mobile number is saved as
          unverified — you can still browse and save favourites.
        </AppText>
      </View>

      <FormErrorBanner message={serverError} />

      <Button
        testID="signup-submit"
        title="Create account"
        onPress={onSubmit}
        loading={submitting}
        disabled={submitting}
        size="lg"
      />

      <View style={styles.footerRow}>
        <AppText variant="body" color={colors.mutedForeground}>
          Already have an account?
        </AppText>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => navigation.replace('Login', { origin })}
          testID="signup-go-login">
          <AppText variant="label" color={colors.link} weight="600">
            Sign in
          </AppText>
        </Pressable>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing[2],
    borderRadius: radius.md,
    padding: spacing[3],
  },
  noticeText: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing[1] + 2,
    marginTop: spacing[2],
  },
});
