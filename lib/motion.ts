import { useSyncExternalStore } from 'react';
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

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function getMediaQueryList(): MediaQueryList | null {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return null;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY);
}

function subscribeMediaReducedMotion(callback: () => void): () => void {
  const mql = getMediaQueryList();
  if (!mql) {
    return () => undefined;
  }

  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', callback);
    return () => {
      mql.removeEventListener('change', callback);
    };
  }

  if (typeof mql.addListener === 'function') {
    mql.addListener(callback);
    return () => {
      mql.removeListener(callback);
    };
  }

  return () => undefined;
}

function getMediaReducedMotionSnapshot(): boolean {
  return Boolean(getMediaQueryList()?.matches);
}

function getServerReducedMotionSnapshot(): boolean {
  return false;
}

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
 *
 * Na web, além de `useReducedMotion()` do Reanimated (avaliado na carga do
 * módulo), observa dinamicamente `window.matchMedia` via `useSyncExternalStore`
 * com snapshot de servidor `false` para evitar hydration mismatch no React 19.
 */
export function useAppReducedMotion(): boolean {
  const reanimatedReduced = Boolean(useReducedMotion());
  const mediaReduced = useSyncExternalStore(
    subscribeMediaReducedMotion,
    getMediaReducedMotionSnapshot,
    getServerReducedMotionSnapshot
  );

  return reanimatedReduced || mediaReduced;
}
