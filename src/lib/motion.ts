import { Easing, ReduceMotion, type WithSpringConfig, type WithTimingConfig } from 'react-native-reanimated';

/**
 * The app's motion vocabulary (after Netli.fyi's). Two rules: no overshoot (springs are
 * critically damped), and reduced motion means gentler, not absent: movement is dropped under
 * the OS setting, fades stay, because they tell you something arrived.
 */
export const DURATION = { press: 140, fast: 160, base: 220, slow: 300 } as const;

export const EASE = {
  /** Entrances: starts fast, lands softly. */
  out: Easing.bezier(0.23, 1, 0.32, 1),
  /** Exits only. */
  in: Easing.bezier(0.7, 0, 0.84, 0),
  /** Moving between two places. */
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
} as const;

export const SPRING: WithSpringConfig = { damping: 30, stiffness: 220, mass: 1, reduceMotion: ReduceMotion.System };

export const fade = (duration: number = DURATION.slow): WithTimingConfig => ({ duration, easing: EASE.out, reduceMotion: ReduceMotion.Never });
export const move = (duration: number = DURATION.slow): WithTimingConfig => ({ duration, easing: EASE.out, reduceMotion: ReduceMotion.System });

/** The pause between one section landing and the next, so each reads as its own thing. */
export const BEAT = 180;
