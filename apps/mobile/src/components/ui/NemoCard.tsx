import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import { colors, radii, shadows, spacing } from '../../theme/tokens';

interface NemoCardProps extends ViewProps {
  variant?: 'default' | 'subtle' | 'navy';
}

export function NemoCard({
  variant = 'default',
  style,
  children,
  ...rest
}: NemoCardProps) {
  return (
    <View
      style={[
        styles.base,
        variant === 'default' && styles.default,
        variant === 'subtle' && styles.subtle,
        variant === 'navy' && styles.navy,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  default: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  subtle: {
    backgroundColor: colors.surfaceSubtle,
  },
  navy: {
    backgroundColor: colors.navy,
    ...shadows.elevated,
  },
});
