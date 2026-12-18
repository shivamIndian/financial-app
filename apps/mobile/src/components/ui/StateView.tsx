import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { NemoMascot } from '../nemo/NemoMascot';
import { NemoButton } from './NemoButton';

interface StateViewProps {
  mode: 'loading' | 'empty' | 'error';
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function StateView({
  mode,
  title,
  message,
  actionLabel,
  onAction,
}: StateViewProps) {
  return (
    <View style={styles.container}>
      {mode === 'loading' ? (
        <ActivityIndicator size="large" color={colors.teal} style={styles.spinner} />
      ) : (
        <NemoMascot
          state={mode === 'error' ? 'warning' : 'idle'}
          size={84}
        />
      )}
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <NemoButton
          title={actionLabel}
          variant={mode === 'error' ? 'primary' : 'secondary'}
          onPress={onAction}
          style={styles.button}
        />
      ) : null}
    </View>
  );
}

interface DataBadgeProps {
  label: string;
  tone?: 'verified' | 'estimate' | 'warning' | 'demo';
}

export function DataBadge({ label, tone = 'verified' }: DataBadgeProps) {
  const toneStyle =
    tone === 'verified'
      ? { bg: colors.mintSoft, fg: colors.teal }
      : tone === 'estimate'
        ? { bg: colors.indigoSoft, fg: colors.indigo }
        : tone === 'demo'
          ? { bg: colors.amberSoft, fg: '#B45309' }
          : { bg: colors.coralSoft, fg: colors.coralDark };

  return (
    <View style={[styles.badge, { backgroundColor: toneStyle.bg }]}>
      <Text style={[styles.badgeText, { color: toneStyle.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  spinner: {
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h3,
    color: colors.textPrimary,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  button: {
    marginTop: spacing.lg,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  badgeText: {
    ...typography.micro,
  },
});
