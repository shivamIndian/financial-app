import React, { useState } from 'react';
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { NemoMascot } from '../../src/components/nemo/NemoMascot';
import { NemoButton } from '../../src/components/ui/NemoButton';
import { NemoCard } from '../../src/components/ui/NemoCard';
import { colors, radii, spacing, typography } from '../../src/theme/tokens';

const { width } = Dimensions.get('window');

const HIGHLIGHTS = [
  {
    icon: 'pie-chart-outline' as const,
    title: 'Understand Spending',
    description:
      'Upload bank statement PDFs or log daily expenses to see exactly where every dollar goes.',
    color: colors.teal,
    bg: colors.tealSoft,
  },
  {
    icon: 'wallet-outline' as const,
    title: 'Manage Monthly Budgets',
    description:
      'Set category limits, track real-time utilization, and receive proactive heads-up alerts.',
    color: colors.navy,
    bg: colors.indigoSoft,
  },
  {
    icon: 'sparkles-outline' as const,
    title: 'Build Savings with Nemo',
    description:
      'Ask Nemo questions grounded in your verified numbers and celebrate every milestone.',
    color: colors.mint,
    bg: colors.mintSoft,
  },
];

export default function IntroScreen() {
  const router = useRouter();
  const [activeSlide, setActiveSlide] = useState(0);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroHeader}>
          <NemoMascot
            state={activeSlide === 2 ? 'celebration' : activeSlide === 1 ? 'happy' : 'welcome'}
            size={124}
            statusLabel="Meet Nemo, your AI companion"
          />
          <Text style={styles.title}>Calm, clear control over your money</Text>
          <Text style={styles.subtitle}>
            Personal finance management paired with a friendly AI assistant that speaks from your verified records.
          </Text>
        </View>

        <View style={styles.cardsColumn}>
          {HIGHLIGHTS.map((item, idx) => {
            const isSelected = activeSlide === idx;
            return (
              <Pressable key={item.title} onPress={() => setActiveSlide(idx)}>
                <NemoCard
                  style={[
                    styles.featureCard,
                    isSelected && styles.featureCardActive,
                  ]}
                >
                  <View style={[styles.iconCircle, { backgroundColor: item.bg }]}>
                    <Ionicons name={item.icon} size={22} color={item.color} />
                  </View>
                  <View style={styles.featureCopy}>
                    <Text style={styles.featureTitle}>{item.title}</Text>
                    <Text style={styles.featureDesc}>{item.description}</Text>
                  </View>
                </NemoCard>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.actions}>
          <NemoButton
            title="Get Started"
            variant="primary"
            onPress={() => router.push('/(auth)/register')}
          />
          <NemoButton
            title="I already have an account (Login)"
            variant="outline"
            onPress={() => router.push('/(auth)/login')}
          />
          <Text style={styles.disclaimer}>
            Informational financial companion. Uploaded statements stay private to your account.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    maxWidth: Math.min(width, 520),
    width: '100%',
    alignSelf: 'center',
  },
  heroHeader: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h1,
    color: colors.navy,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  cardsColumn: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  featureCardActive: {
    borderColor: colors.teal,
    borderWidth: 1.5,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureCopy: {
    flex: 1,
  },
  featureTitle: {
    ...typography.h3,
    color: colors.navy,
  },
  featureDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 4,
  },
  actions: {
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  disclaimer: {
    ...typography.micro,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});
