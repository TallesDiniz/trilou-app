import React, { useEffect, useRef } from 'react';
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  MOTION_DURATION,
  MOTION_SCALE,
  MOTION_SPRING,
  clampProgressPercent,
  useAppReducedMotion,
} from '@/lib/motion';

export interface AnimatedProgressBarProps {
  readonly percent: number;
  readonly fillClassName?: string;
  readonly trackClassName?: string;
  readonly accessibilityLabel?: string;
  readonly testID?: string;
}

/**
 * Barra de progresso animada com Reanimated v4.
 * Nenhum `<Animated.View>` recebe `className` porque o NativeWind v4 não
 * registra `cssInterop` para `Animated.View` (classes ficam nos `<View>` reais).
 */
export function AnimatedProgressBar({
  percent,
  fillClassName = 'bg-brand-amber',
  trackClassName = 'h-2 w-full overflow-hidden rounded-pill bg-surface-elevated',
  accessibilityLabel,
  testID,
}: AnimatedProgressBarProps) {
  const reducedMotion = useAppReducedMotion();
  const clamped = clampProgressPercent(percent);
  const progress = useSharedValue(clamped);
  const prevClampedRef = useRef(clamped);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(progress);
      progress.set(clamped);
      prevClampedRef.current = clamped;
      return;
    }

    if (prevClampedRef.current === clamped) {
      return;
    }

    prevClampedRef.current = clamped;
    progress.set(
      withTiming(clamped, {
        duration: MOTION_DURATION.progress,
        easing: Easing.out(Easing.cubic),
      })
    );

    return () => {
      cancelAnimation(progress);
    };
  }, [clamped, progress, reducedMotion]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.get()}%`,
  }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel ?? `Progresso ${clamped}%`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
      testID={testID}
      className={trackClassName}
    >
      <Animated.View style={[fillStyle, { height: '100%' }]}>
        <View className={`h-full w-full rounded-pill ${fillClassName}`} />
      </Animated.View>
    </View>
  );
}

export interface SkeletonShimmerProps {
  readonly className?: string;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

/**
 * Bloco de skeleton com shimmer sutil de opacidade.
 * Mantém opacidade estática em 1 quando prefers-reduced-motion está ativo.
 * `className` é aplicado no `<View>` interno para garantir compatibilidade com NativeWind v4.
 */
export function SkeletonShimmer({
  className = '',
  style,
  testID,
}: SkeletonShimmerProps) {
  const reducedMotion = useAppReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      opacity.set(1);
      return;
    }

    const halfDuration = MOTION_DURATION.shimmer / 2;
    opacity.set(
      withRepeat(
        withSequence(
          withTiming(0.45, {
            duration: halfDuration,
            easing: Easing.inOut(Easing.ease),
          }),
          withTiming(1, {
            duration: halfDuration,
            easing: Easing.inOut(Easing.ease),
          })
        ),
        -1,
        false
      )
    );

    return () => {
      cancelAnimation(opacity);
    };
  }, [opacity, reducedMotion]);

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
  }));

  return (
    <Animated.View testID={testID} style={[shimmerStyle, style]}>
      <View className={className} />
    </Animated.View>
  );
}

export interface AnimatedPressableProps extends PressableProps {
  readonly scaleTo?: number;
  readonly containerClassName?: string;
  readonly containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Pressable com feedback tátil sutil de escala (Reanimated v4).
 * Separa `<View>` (NativeWind `className`/flex) de `<Animated.View>` (apenas `style`).
 */
export function AnimatedPressable({
  scaleTo = MOTION_SCALE.cardPress,
  containerClassName,
  containerStyle,
  disabled,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: AnimatedPressableProps) {
  const reducedMotion = useAppReducedMotion();
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(scale);
      scale.set(1);
    }
  }, [reducedMotion, scale]);

  useEffect(() => {
    return () => {
      cancelAnimation(scale);
    };
  }, [scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!reducedMotion && !disabled) {
      scale.set(withSpring(scaleTo, MOTION_SPRING.press));
    }
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    if (!reducedMotion) {
      scale.set(withSpring(1, MOTION_SPRING.press));
    }
    onPressOut?.(event);
  };

  return (
    <View className={containerClassName} style={containerStyle}>
      <Animated.View style={[animatedStyle, { flexGrow: 1 }]}>
        <Pressable
          disabled={disabled}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          {...rest}
        >
          {children}
        </Pressable>
      </Animated.View>
    </View>
  );
}

export interface FadeInViewProps {
  readonly children: React.ReactNode;
  readonly animateOnMount?: boolean;
  readonly offsetY?: number;
  readonly containerClassName?: string;
  readonly className?: string;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

/**
 * Container de entrada suave (fade + deslocamento vertical sutil).
 * Sempre inicializa em `opacity: 1` e `translateY: 0` para manter SSR e
 * primeira renderização no client idênticos (sem hydration mismatch nem conteúdo invisível).
 * Use `animateOnMount` apenas em transições disparadas no client (troca de aba, modal).
 */
export function FadeInView({
  children,
  animateOnMount = false,
  offsetY = 8,
  containerClassName,
  className,
  style,
  testID,
}: FadeInViewProps) {
  const reducedMotion = useAppReducedMotion();
  const opacity = useSharedValue(1);
  const translateY = useSharedValue(0);

  useEffect(() => {
    if (!animateOnMount || reducedMotion) {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      opacity.set(1);
      translateY.set(0);
      return;
    }

    opacity.set(0);
    translateY.set(offsetY);
    opacity.set(
      withTiming(1, {
        duration: MOTION_DURATION.normal,
        easing: Easing.out(Easing.cubic),
      })
    );
    translateY.set(
      withTiming(0, {
        duration: MOTION_DURATION.normal,
        easing: Easing.out(Easing.cubic),
      })
    );

    return () => {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
    };
  }, [animateOnMount, offsetY, opacity, reducedMotion, translateY]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  return (
    <View className={containerClassName}>
      <Animated.View testID={testID} style={[fadeStyle, { flexGrow: 1 }]}>
        <View className={className} style={style}>
          {children}
        </View>
      </Animated.View>
    </View>
  );
}
