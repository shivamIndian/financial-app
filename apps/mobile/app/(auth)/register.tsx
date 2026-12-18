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
import { registerSchema } from '@nemo/shared';
import type { z } from 'zod';
import { NemoMascot } from '../../src/components/nemo/NemoMascot';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { NemoInput } from '../../src/components/ui/NemoInput';
import { ApiClientError } from '../../src/services/api';
import { authService } from '../../src/services/authService';
import { useKeyboardInset } from '../../src/hooks/useKeyboardInset';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterScreen() {
  const router = useRouter();
  const keyboardInset = useKeyboardInset();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', password: '' },
  });

  const passwordVal = watch('password');
  const checks = [
    { label: '8+ characters', met: passwordVal.length >= 8 },
    { label: 'Uppercase letter', met: /[A-Z]/.test(passwordVal) },
    { label: 'Lowercase letter', met: /[a-z]/.test(passwordVal) },
    { label: 'Number', met: /[0-9]/.test(passwordVal) },
  ];

  const onSubmit = async (values: RegisterForm) => {
    setServerError(null);
    try {
      await authService.register(values);
      router.replace('/(onboarding)');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError(err.message);
      } else {
        setServerError('Unable to register right now. Check your backend connection.');
      }
    }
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
              state={serverError ? 'warning' : isSubmitting ? 'thinking' : 'welcome'}
              size={94}
            />
            <Text style={styles.title}>Create your Nemo account</Text>
            <Text style={styles.subtitle}>
              Start your personalized financial journey in under two minutes
            </Text>
          </View>

          <NemoCard>
            {serverError ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>{serverError}</Text>
              </View>
            ) : null}

            <Controller
              control={control}
              name="fullName"
              render={({ field: { onChange, onBlur, value } }) => (
                <NemoInput
                  label="Full Name"
                  placeholder="Alex Morgan"
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.fullName?.message}
                />
              )}
            />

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
                  placeholder="Create a strong password"
                  secureTextEntry
                  value={value}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  error={errors.password?.message}
                />
              )}
            />

            <View style={styles.rulesWrap}>
              {checks.map((c) => (
                <View
                  key={c.label}
                  style={[styles.rulePill, c.met && styles.rulePillMet]}
                >
                  <Text style={[styles.ruleText, c.met && styles.ruleTextMet]}>
                    {c.met ? '✓ ' : '• '}
                    {c.label}
                  </Text>
                </View>
              ))}
            </View>

            <NemoButton
              title="Create Account & Continue"
              variant="secondary"
              loading={isSubmitting}
              onPress={() => handleSubmit(onSubmit)()}
            />
          </NemoCard>

          <Pressable
            onPress={() => router.replace('/(auth)/login')}
            style={styles.switchLink}
          >
            <Text style={styles.switchText}>
              Already registered? <Text style={styles.switchBold}>Sign in</Text>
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
  header: { alignItems: 'center', marginBottom: spacing.lg },
  title: { ...typography.h1, color: colors.navy, marginTop: spacing.md, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
  errorBanner: {
    backgroundColor: colors.coralSoft,
    padding: spacing.md,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  errorBannerText: { ...typography.caption, color: colors.coralDark },
  rulesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  rulePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceSubtle,
  },
  rulePillMet: {
    backgroundColor: colors.mintSoft,
  },
  ruleText: {
    ...typography.micro,
    color: colors.textSecondary,
  },
  ruleTextMet: {
    color: colors.teal,
  },
  switchLink: { marginTop: spacing.xl, alignItems: 'center' },
  switchText: { ...typography.body, color: colors.textSecondary },
  switchBold: { color: colors.teal, fontWeight: '700' },
});
