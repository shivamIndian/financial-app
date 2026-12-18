import type { AnimationObject } from 'lottie-react-native';
import type { NemoState } from '@nemo/shared';

/**
 * Generates lightweight valid Lottie JSON accent animations tailored to each Nemo state.
 * Designers can drop in full custom .json / .riv files in assets/animations/ without changing component APIs.
 */
function buildAuraLottie(hexColor: [number, number, number], speedMultiplier = 1): AnimationObject {
  const [r, g, b] = hexColor;
  const maxFrames = Math.round(60 / speedMultiplier);
  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: maxFrames,
    w: 200,
    h: 200,
    nm: 'nemo-aura',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'PulseRing',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [45], e: [10] },
              { t: maxFrames / 2, s: [15], e: [45] },
              { t: maxFrames, s: [45] },
            ],
          },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [100, 100, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [86, 86, 100], e: [105, 105, 100] },
              { t: maxFrames / 2, s: [105, 105, 100], e: [86, 86, 100] },
              { t: maxFrames, s: [86, 86, 100] },
            ],
          },
        },
        shapes: [
          {
            ty: 'el',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [160, 160] },
            nm: 'Ellipse',
          },
          {
            ty: 'fl',
            c: { a: 0, k: [r / 255, g / 255, b / 255, 1] },
            o: { a: 0, k: 100 },
            nm: 'Fill',
          },
        ],
        ip: 0,
        op: maxFrames,
        st: 0,
      },
    ],
  } as unknown as AnimationObject;
}

export const NEMO_LOTTIE_BY_STATE: Record<NemoState, AnimationObject> = {
  welcome: buildAuraLottie([20, 184, 166], 1.1),
  idle: buildAuraLottie([20, 184, 166], 0.7),
  listening: buildAuraLottie([59, 130, 246], 1.4),
  thinking: buildAuraLottie([99, 102, 241], 1.2),
  talking: buildAuraLottie([13, 148, 136], 1.6),
  happy: buildAuraLottie([16, 185, 129], 1.2),
  celebration: buildAuraLottie([245, 158, 11], 1.8),
  warning: buildAuraLottie([249, 112, 102], 1.3),
};
