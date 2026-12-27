import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Lock, Mail } from 'lucide-react-native';
import { spacing, useTheme } from '@/theme';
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
  useLoginMutation,
} from '../hooks';
import { loginSchema, type LoginFormValues } from '../schemas';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export function LoginScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const origin: AuthOrigin = route.params?.origin ?? 'welcome';
  const setOrigin = useAuthFlowStore(state => state.setOrigin);
  const login = useLoginMutation();
  const finishAuth = useFinishAuth(origin);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(origin);
  }, [origin, setOrigin]);

  const {
    control,
    handleSubmit,
    setError,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });

  const submitting = login.isPending;

  const onSubmit = handleSubmit(async values => {
    if (submitting) {
      return;
    }
    setServerError(null);
    try {
      await login.mutateAsync({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      finishAuth();
    } catch (error) {
      const fieldErrors = extractFieldErrors(error, AUTH_FIELD_MAP);
      const entries = Object.entries(fieldErrors);
      if (entries.length) {
        entries.forEach(([field, message]) => {
          setError(field as keyof LoginFormValues, { type: 'server', message });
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
      testID="login-screen"
      title="Welcome back"
      subtitle="Sign in to save favourites and manage your account."
      onBack={goBack}>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            testID="login-email"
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
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            testID="login-password"
            label="Password"
            placeholder="Enter your password"
            leftIcon={Lock}
            secureToggle
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => {
              void onSubmit();
            }}
          />
        )}
      />

      <View style={styles.forgotRow}>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => navigation.navigate('ForgotPassword')}
          testID="login-forgot">
          <AppText variant="label" color={colors.link}>
            Forgot password?
          </AppText>
        </Pressable>
      </View>

      <FormErrorBanner message={serverError} />

      <Button
        testID="login-submit"
        title="Sign in"
        onPress={onSubmit}
        loading={submitting}
        disabled={submitting}
        size="lg"
      />

      <View style={styles.footerRow}>
        <AppText variant="body" color={colors.mutedForeground}>
          New to BookMyTable?
        </AppText>
        <Pressable
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => navigation.replace('Signup', { origin })}
          testID="login-go-signup">
          <AppText variant="label" color={colors.link} weight="600">
            Create an account
          </AppText>
        </Pressable>
      </View>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  forgotRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: -spacing[1],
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
