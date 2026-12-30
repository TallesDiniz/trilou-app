import React, { useEffect } from 'react';
import {
  Pressable,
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
 * Respeita prefers-reduced-motion atualizando a largura instantaneamente.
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

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(progress);
      progress.set(clamped);
      return;
    }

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
    <Animated.View
      accessibilityLabel={accessibilityLabel ?? `Progresso ${clamped}%`}
      testID={testID}
      className={trackClassName}
    >
      <Animated.View
        className={`h-full rounded-pill ${fillClassName}`}
        style={reducedMotion ? { width: `${clamped}%` } : fillStyle}
      />
    </Animated.View>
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
    <Animated.View
      testID={testID}
      className={className}
      style={[reducedMotion ? { opacity: 1 } : shimmerStyle, style]}
    />
  );
}

export interface AnimatedPressableProps extends PressableProps {
  readonly scaleTo?: number;
  readonly className?: string;
  readonly containerClassName?: string;
  readonly containerStyle?: StyleProp<ViewStyle>;
}

/**
 * Pressable com feedback tátil sutil de escala (Reanimated v4).
 * Envolve o Pressable em Animated.View para preservar className/hover/active do NativeWind v4.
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
    <Animated.View
      className={containerClassName}
      style={[animatedStyle, containerStyle]}
    >
      <Pressable
        disabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        {...rest}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

export interface FadeInViewProps {
  readonly children: React.ReactNode;
  readonly offsetY?: number;
  readonly className?: string;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
}

/**
 * Container de entrada suave (fade + deslocamento vertical sutil).
 * Renderiza imediatamente em opacity 1 / translateY 0 quando prefers-reduced-motion está ativo.
 */
export function FadeInView({
  children,
  offsetY = 8,
  className,
  style,
  testID,
}: FadeInViewProps) {
  const reducedMotion = useAppReducedMotion();
  const opacity = useSharedValue(reducedMotion ? 1 : 0);
  const translateY = useSharedValue(reducedMotion ? 0 : offsetY);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(opacity);
      cancelAnimation(translateY);
      opacity.set(1);
      translateY.set(0);
      return;
    }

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
  }, [opacity, reducedMotion, translateY]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  return (
    <Animated.View
      testID={testID}
      className={className}
      style={[
        reducedMotion
          ? { opacity: 1, transform: [{ translateY: 0 }] }
          : fadeStyle,
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}
