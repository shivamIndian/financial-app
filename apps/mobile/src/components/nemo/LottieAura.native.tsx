import React from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import LottieView from 'lottie-react-native';
import type { NemoState } from '@nemo/shared';
import { NEMO_LOTTIE_BY_STATE } from './nemoLottie';

interface LottieAuraProps {
  state: NemoState;
  style?: StyleProp<ViewStyle>;
}

export function LottieAura({ state, style }: LottieAuraProps) {
  return (
    <LottieView
      source={NEMO_LOTTIE_BY_STATE[state]}
      autoPlay
      loop
      style={style}
    />
  );
}
