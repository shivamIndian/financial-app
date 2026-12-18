import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import type { NemoState } from '@nemo/shared';
import { colors, radii, typography } from '../../theme/tokens';
import { LottieAura } from './LottieAura';

interface NemoMascotProps {
  state?: NemoState;
  size?: number;
  statusLabel?: string;
  showAura?: boolean;
}

const STATE_CONFIG: Record<
  NemoState,
  {
    auraColor: string;
    gradientTop: string;
    gradientBottom: string;
    finColor: string;
    badgeBg: string;
    badgeText: string;
    defaultLabel: string;
  }
> = {
  welcome: {
    auraColor: 'rgba(20, 184, 166, 0.20)',
    gradientTop: '#14B8A6',
    gradientBottom: '#0F1D3A',
    finColor: '#2DD4BF',
    badgeBg: colors.tealSoft,
    badgeText: colors.teal,
    defaultLabel: 'Hey there! Ready to plan?',
  },
  idle: {
    auraColor: 'rgba(20, 184, 166, 0.14)',
    gradientTop: '#0D9488',
    gradientBottom: '#0F1D3A',
    finColor: '#14B8A6',
    badgeBg: colors.surfaceSubtle,
    badgeText: colors.navy,
    defaultLabel: 'Watching your cash flow',
  },
  listening: {
    auraColor: 'rgba(59, 130, 246, 0.24)',
    gradientTop: '#3B82F6',
    gradientBottom: '#1E3A8A',
    finColor: '#60A5FA',
    badgeBg: colors.indigoSoft,
    badgeText: colors.indigo,
    defaultLabel: 'Listening closely...',
  },
  thinking: {
    auraColor: 'rgba(99, 102, 241, 0.22)',
    gradientTop: '#6366F1',
    gradientBottom: '#1E1B4B',
    finColor: '#818CF8',
    badgeBg: colors.indigoSoft,
    badgeText: colors.indigo,
    defaultLabel: 'Crunching your real numbers...',
  },
  talking: {
    auraColor: 'rgba(13, 148, 136, 0.24)',
    gradientTop: '#14B8A6',
    gradientBottom: '#0F1D3A',
    finColor: '#5EEAD4',
    badgeBg: colors.tealSoft,
    badgeText: colors.teal,
    defaultLabel: 'Nemo is explaining',
  },
  happy: {
    auraColor: 'rgba(16, 185, 129, 0.24)',
    gradientTop: '#10B981',
    gradientBottom: '#065F46',
    finColor: '#34D399',
    badgeBg: colors.mintSoft,
    badgeText: colors.teal,
    defaultLabel: 'Looking healthy!',
  },
  celebration: {
    auraColor: 'rgba(245, 158, 11, 0.26)',
    gradientTop: '#10B981',
    gradientBottom: '#0F1D3A',
    finColor: '#FBBF24',
    badgeBg: colors.amberSoft,
    badgeText: '#B45309',
    defaultLabel: 'Milestone unlocked!',
  },
  warning: {
    auraColor: 'rgba(249, 112, 102, 0.24)',
    gradientTop: '#FB923C',
    gradientBottom: '#F97066',
    finColor: '#FDBA74',
    badgeBg: colors.coralSoft,
    badgeText: colors.coralDark,
    defaultLabel: 'Heads up on spending',
  },
};

export function NemoMascot({
  state = 'idle',
  size = 112,
  statusLabel,
  showAura = true,
}: NemoMascotProps) {
  const floatY = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  const tiltDeg = useSharedValue(0);

  const cfg = STATE_CONFIG[state];

  useEffect(() => {
    const floatRange = state === 'celebration' ? -9 : state === 'thinking' ? -4 : -6;
    const duration = state === 'talking' || state === 'celebration' ? 900 : 1800;

    floatY.value = withRepeat(
      withSequence(
        withTiming(floatRange, { duration, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );

    pulseScale.value = withRepeat(
      withSequence(
        withTiming(state === 'listening' || state === 'celebration' ? 1.12 : 1.05, {
          duration: duration * 0.85,
        }),
        withTiming(0.96, { duration: duration * 0.85 }),
      ),
      -1,
      true,
    );

    tiltDeg.value =
      state === 'welcome' || state === 'happy' || state === 'celebration'
        ? withRepeat(
            withSequence(
              withTiming(-4, { duration: 700 }),
              withTiming(4, { duration: 700 }),
            ),
            -1,
            true,
          )
        : withTiming(state === 'thinking' ? -6 : 0, { duration: 300 });
  }, [state, floatY, pulseScale, tiltDeg]);

  const bodyAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: floatY.value },
      { rotate: `${tiltDeg.value}deg` },
    ],
  }));

  const auraAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  const mouthPath =
    state === 'happy' || state === 'celebration' || state === 'welcome'
      ? 'M 46 68 Q 60 80 74 68'
      : state === 'talking'
        ? 'M 49 69 Q 60 77 71 69 Q 60 63 49 69 Z'
        : state === 'warning'
          ? 'M 48 74 Q 60 66 72 74'
          : state === 'thinking'
            ? 'M 52 70 Q 60 70 67 68'
            : 'M 49 69 Q 60 75 71 69';

  return (
    <View style={styles.wrapper}>
      <View style={[styles.stage, { width: size * 1.28, height: size * 1.28 }]}>
        {showAura && (
          <Animated.View
            style={[
              styles.aura,
              auraAnimatedStyle,
              {
                width: size * 1.22,
                height: size * 1.22,
                borderRadius: (size * 1.22) / 2,
                backgroundColor: cfg.auraColor,
              },
            ]}
          />
        )}

        {showAura && (
          <LottieAura
            state={state}
            style={[
              styles.lottieOverlay,
              { width: size * 1.25, height: size * 1.25 },
            ]}
          />
        )}

        <Animated.View style={[bodyAnimatedStyle, { width: size, height: size }]}>
          <Svg width={size} height={size} viewBox="0 0 120 120">
            <Defs>
              <LinearGradient id="nemoBodyGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={cfg.gradientTop} />
                <Stop offset="100%" stopColor={cfg.gradientBottom} />
              </LinearGradient>
            </Defs>

            {/* Left & Right Expressive Fins */}
            <Ellipse
              cx="19"
              cy="64"
              rx="11"
              ry="17"
              transform="rotate(-18 19 64)"
              fill={cfg.finColor}
              opacity={0.92}
            />
            <Ellipse
              cx="101"
              cy="64"
              rx="11"
              ry="17"
              transform="rotate(18 101 64)"
              fill={cfg.finColor}
              opacity={0.92}
            />

            {/* Top Crest Fin */}
            <Path
              d="M 48 22 Q 60 6 72 22 Z"
              fill={cfg.finColor}
            />

            {/* Main Rounded Body */}
            <Circle cx="60" cy="62" r="40" fill="url(#nemoBodyGrad)" />

            {/* Soft Belly Highlight */}
            <Ellipse cx="60" cy="74" rx="25" ry="18" fill="#FFFFFF" opacity={0.16} />

            {/* Expressive Eyes */}
            {state === 'happy' || state === 'celebration' ? (
              <>
                <Path
                  d="M 40 53 Q 46 46 52 53"
                  stroke="#FFFFFF"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
                <Path
                  d="M 68 53 Q 74 46 80 53"
                  stroke="#FFFFFF"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            ) : (
              <>
                <Circle cx="46" cy="52" r="7.5" fill="#FFFFFF" />
                <Circle cx="74" cy="52" r="7.5" fill="#FFFFFF" />
                <Circle
                  cx={state === 'thinking' ? 48 : 47}
                  cy={state === 'thinking' ? 50 : 52}
                  r="4"
                  fill="#0F1D3A"
                />
                <Circle
                  cx={state === 'thinking' ? 76 : 75}
                  cy={state === 'thinking' ? 50 : 52}
                  r="4"
                  fill="#0F1D3A"
                />
                <Circle cx="48.5" cy="49.5" r="1.4" fill="#FFFFFF" />
                <Circle cx="76.5" cy="49.5" r="1.4" fill="#FFFFFF" />
              </>
            )}

            {/* Rosy Cheeks */}
            <Ellipse cx="36" cy="63" rx="5" ry="3" fill="#FDA4AF" opacity={0.45} />
            <Ellipse cx="84" cy="63" rx="5" ry="3" fill="#FDA4AF" opacity={0.45} />

            {/* Mouth */}
            <Path
              d={mouthPath}
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill={state === 'talking' ? '#FFFFFF' : 'none'}
            />

            {/* Celebration Sparkles */}
            {state === 'celebration' && (
              <>
                <Circle cx="20" cy="24" r="3" fill="#FBBF24" />
                <Circle cx="100" cy="26" r="3.5" fill="#34D399" />
                <Circle cx="94" cy="14" r="2" fill="#F97066" />
              </>
            )}
          </Svg>
        </Animated.View>
      </View>

      {statusLabel !== undefined && statusLabel !== '' && (
        <View style={[styles.badge, { backgroundColor: cfg.badgeBg }]}>
          <Text style={[styles.badgeText, { color: cfg.badgeText }]}>
            {statusLabel || cfg.defaultLabel}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  aura: {
    position: 'absolute',
  },
  lottieOverlay: {
    position: 'absolute',
  },
  badge: {
    marginTop: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  badgeText: {
    ...typography.caption,
    fontWeight: '600',
  },
});
