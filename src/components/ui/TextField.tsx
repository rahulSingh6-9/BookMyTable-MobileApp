import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { radius, spacing, useTheme } from '@/theme';
import { AppText } from './AppText';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string | null;
  helper?: string;
  leftIcon?: LucideIcon;
  /** Renders a show/hide toggle and starts in masked mode. */
  secureToggle?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Labelled text input with focus, error and helper states. Works with
 * React Hook Form via `value`, `onChangeText` and `onBlur`.
 */
export function TextField({
  label,
  error,
  helper,
  leftIcon: LeftIcon,
  secureToggle = false,
  containerStyle,
  editable = true,
  secureTextEntry,
  onFocus,
  onBlur,
  testID,
  ...rest
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [masked, setMasked] = useState(true);

  const hasError = Boolean(error);
  const borderColor = hasError ? colors.destructive : focused ? colors.ring : colors.input;
  const isSecure = secureToggle ? masked : secureTextEntry;

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? (
        <AppText variant="label" color={colors.foreground} style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View
        style={[
          styles.inputRow,
          {
            borderColor,
            backgroundColor: editable ? colors.card : colors.disabledBg,
            borderWidth: focused || hasError ? 1.5 : StyleSheet.hairlineWidth * 2,
          },
        ]}>
        {LeftIcon ? (
          <LeftIcon size={19} color={colors.mutedForeground} strokeWidth={2} />
        ) : null}
        <TextInput
          {...rest}
          testID={testID}
          editable={editable}
          secureTextEntry={isSecure}
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.primary}
          onFocus={event => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={event => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, { color: colors.foreground }]}
          accessibilityLabel={label ?? rest.placeholder}
        />
        {secureToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={masked ? 'Show password' : 'Hide password'}
            onPress={() => setMasked(value => !value)}
            hitSlop={10}
            style={styles.toggle}>
            {masked ? (
              <Eye size={19} color={colors.mutedForeground} />
            ) : (
              <EyeOff size={19} color={colors.mutedForeground} />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <AppText variant="caption" color={colors.destructiveText} style={styles.message}>
          {error}
        </AppText>
      ) : helper ? (
        <AppText variant="caption" color={colors.mutedForeground} style={styles.message}>
          {helper}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing[2],
  },
  label: {
    marginLeft: 2,
  },
  inputRow: {
    minHeight: 52,
    borderRadius: radius.lg,
    paddingHorizontal: spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: spacing[3],
  },
  toggle: {
    padding: spacing[1],
  },
  message: {
    marginLeft: 2,
  },
});
