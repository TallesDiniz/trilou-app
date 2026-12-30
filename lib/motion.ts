import { useReducedMotion } from 'react-native-reanimated';

export const MOTION_DURATION = {
  fast: 140,
  normal: 220,
  progress: 320,
  shimmer: 1100,
} as const;

export const MOTION_SPRING = {
  press: { damping: 18, stiffness: 320, mass: 0.6 },
  reaction: { damping: 12, stiffness: 260, mass: 0.5 },
} as const;

export const MOTION_SCALE = {
  cardPress: 0.985,
  buttonPress: 0.96,
  reactionPeak: 1.18,
} as const;

/**
 * Normaliza uma porcentagem de progresso para o intervalo [0, 100],
 * tratando valores não finitos (NaN, Infinity) como 0.
 */
export function clampProgressPercent(percent: number): number {
  if (!Number.isFinite(percent)) {
    return 0;
  }
  return Math.min(100, Math.max(0, percent));
}

/**
 * Indica se o usuário prefere movimento reduzido no sistema/navegador
 * (prefers-reduced-motion).
 */
export function useAppReducedMotion(): boolean {
  return Boolean(useReducedMotion());
}
