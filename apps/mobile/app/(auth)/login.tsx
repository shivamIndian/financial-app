import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { loginSchema } from '@nemo/shared';
import type { z } from 'zod';
import { NemoMascot } from '../../src/components/nemo/NemoMascot';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { NemoInput } from '../../src/components/ui/NemoInput';
import { ApiClientError } from '../../src/services/api';
import { authService } from '../../src/services/authService';
import { useKeyboardInset } from '../../src/hooks/useKeyboardInset';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const router = useRouter();
  const keyboardInset = useKeyboardInset();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      const res = await authService.login(values);
      if (res.user.onboardingCompleted) {
        router.replace('/(tabs)');
      } else {
        router.replace('/(onboarding)');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to reach Nemo backend. Ensure the API server is running.');
      }
    }
  };

  const fillDemoAccount = () => {
    setValue('email', 'demo@nemo.app', { shouldValidate: true });
    setValue('password', 'DemoNemo123', { shouldValidate: true });
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: spacing.xl + keyboardInset }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          <Pressable onPress={() => router.back()} style={styles.backLink}>
            <Text style={styles.backText}>← Back</Text>
          </Pressable>

          <View style={styles.header}>
            <NemoMascot
              state={serverError ? 'warning' : isSubmitting ? 'thinking' : 'happy'}
              size={98}
            />
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in to view your personal financial dashboard</Text>
          </View>

          <NemoCard style={styles.card}>
            {serverError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{serverError}</Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <NemoInput
                  label="Email"
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.email?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <NemoInput
                  label="Password"
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.password?.message}
                />
              )}
            />

            <Pressable onPress={() => setShowPassword((prev) => !prev)} style={styles.toggleRow}>
              <Text style={styles.toggleText}>
                {showPassword ? 'Hide password' : 'Show password'}
              </Text>
            </Pressable>

            <NemoButton
              title="Login"
              loading={isSubmitting}
              onPress={() => handleSubmit(onSubmit)()}
            />

            <View style={styles.dividerRow}>
              <View style={styles.divider} />
              <Text style={styles.dividerText}>DEMO ACCESS</Text>
              <View style={styles.divider} />
            </View>

            <NemoButton
              title="Fill Seeded Demo Account"
              variant="outline"
              onPress={fillDemoAccount}
            />
            <Text style={styles.demoHint}>
              Uses seeded demo account (demo@nemo.app) with realistic sample transactions.
            </Text>
          </NemoCard>

          <Pressable
            onPress={() => router.replace('/(auth)/register')}
            style={styles.switchLink}
          >
            <Text style={styles.switchText}>
              New to Nemo? <Text style={styles.switchBold}>Create an account</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scrollContent: {
    padding: spacing.xl,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  backLink: { marginBottom: spacing.sm },
  backText: { ...typography.bodyMedium, color: colors.navy },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  title: { ...typography.h1, color: colors.navy, marginTop: spacing.md },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
  card: { gap: spacing.xs },
  errorBanner: {
    backgroundColor: colors.coralSoft,
    padding: spacing.md,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  errorBannerText: { ...typography.caption, color: colors.coralDark },
  toggleRow: { alignSelf: 'flex-end', marginBottom: spacing.md },
  toggleText: { ...typography.caption, color: colors.teal },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.lg,
    gap: spacing.sm,
  },
  divider: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { ...typography.micro, color: colors.textMuted },
  demoHint: {
    ...typography.micro,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  switchLink: { marginTop: spacing.xl, alignItems: 'center' },
  switchText: { ...typography.body, color: colors.textSecondary },
  switchBold: { color: colors.teal, fontWeight: '700' },
});
