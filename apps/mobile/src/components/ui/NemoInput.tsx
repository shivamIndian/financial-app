import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors, radii, spacing, typography } from '../../theme/tokens';

interface NemoInputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
}

export function NemoInput({ label, error, hint, style, ...rest }: NemoInputProps) {
  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          error ? styles.inputError : null,
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.md,
  },
  label: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    fontSize: 15,
    color: colors.textPrimary,
  },
  inputError: {
    borderColor: colors.coralDark,
  },
  error: {
    ...typography.caption,
    color: colors.coralDark,
    marginTop: 4,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 4,
  },
});
