import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { NemoMascot } from '../src/components/nemo/NemoMascot';
import { useAuthStore } from '../src/store/authStore';
import { colors, spacing, typography } from '../src/theme/tokens';

export default function SplashScreen() {
  const router = useRouter();
  const { isHydrated, isAuthenticated, user } = useAuthStore();

  useEffect(() => {
    if (!isHydrated) return;

    const timer = setTimeout(() => {
      if (!isAuthenticated || !user) {
        router.replace('/(auth)/intro');
      } else if (!user.onboardingCompleted) {
        router.replace('/(onboarding)');
      } else {
        router.replace('/(tabs)');
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [isHydrated, isAuthenticated, user, router]);

  return (
    <View style={styles.container}>
      <Animated.View entering={FadeIn.duration(600)} style={styles.mascotWrap}>
        <NemoMascot state="welcome" size={146} />
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(250).duration(550)} style={styles.brandBlock}>
        <Text style={styles.brandName}>NEMO</Text>
        <Text style={styles.tagline}>Your Money. Your Goals. Your Nemo.</Text>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(450).duration(500)} style={styles.footer}>
        <Text style={styles.footerText}>AI Financial Companion</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  mascotWrap: {
    marginBottom: spacing.xl,
  },
  brandBlock: {
    alignItems: 'center',
  },
  brandName: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: 6,
    color: colors.textInverse,
  },
  tagline: {
    ...typography.h3,
    color: colors.tealBright,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  footer: {
    position: 'absolute',
    bottom: spacing.xxxl,
  },
  footerText: {
    ...typography.caption,
    color: colors.textMuted,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
});
