import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { useAppReducedMotion } from '@/lib/motion';
import type { RewindSlideKind } from '@/lib/rewind';

interface SlideThemePalette {
  readonly gradStart: string;
  readonly gradMid: string;
  readonly gradEnd: string;
  readonly accentPrimary: string;
  readonly accentSecondary: string;
  readonly desktopBackdrop: string;
}

export const REWIND_SLIDE_PALETTES: Readonly<
  Record<RewindSlideKind, SlideThemePalette>
> = {
  intro: {
    gradStart: '#0C1324',
    gradMid: '#1C1D42',
    gradEnd: '#7B2140',
    accentPrimary: '#F2B53A',
    accentSecondary: '#8E2C48',
    desktopBackdrop: '#130D21',
  },
  top_type: {
    gradStart: '#0C1324',
    gradMid: '#162F59',
    gradEnd: '#4B1F4E',
    accentPrimary: '#F2B53A',
    accentSecondary: '#3565A8',
    desktopBackdrop: '#0D172B',
  },
  top_work: {
    gradStart: '#0A1622',
    gradMid: '#123A36',
    gradEnd: '#14213D',
    accentPrimary: '#F2B53A',
    accentSecondary: '#2F7D5B',
    desktopBackdrop: '#0A1A1D',
  },
  volume: {
    gradStart: '#0C1324',
    gradMid: '#1A344E',
    gradEnd: '#1E5442',
    accentPrimary: '#F2B53A',
    accentSecondary: '#2F7D5B',
    desktopBackdrop: '#0C1B22',
  },
  badges: {
    gradStart: '#0E1226',
    gradMid: '#3C1938',
    gradEnd: '#14213D',
    accentPrimary: '#F2B53A',
    accentSecondary: '#8E2C48',
    desktopBackdrop: '#170E24',
  },
  outro: {
    gradStart: '#0C1324',
    gradMid: '#1B2547',
    gradEnd: '#631D36',
    accentPrimary: '#F2B53A',
    accentSecondary: '#8E2C48',
    desktopBackdrop: '#111124',
  },
};

interface RewindSlideArtworkProps {
  readonly slide: RewindSlideKind;
}

/**
 * Fundo cinematográfico em camadas SVG + movimento lento na UI thread (Reanimated v4).
 * Fica 100% estático quando `prefers-reduced-motion` está ativo.
 */
export function RewindSlideArtwork({ slide }: RewindSlideArtworkProps) {
  const reducedMotion = useAppReducedMotion();
  const palette = REWIND_SLIDE_PALETTES[slide];

  const driftY = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  const slowSpin = useSharedValue(0);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(driftY);
      cancelAnimation(pulseScale);
      cancelAnimation(slowSpin);
      driftY.set(0);
      pulseScale.set(1);
      slowSpin.set(0);
      return;
    }

    driftY.set(
      withRepeat(
        withSequence(
          withTiming(-14, {
            duration: 3600,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(14, {
            duration: 3600,
            easing: Easing.inOut(Easing.sin),
          })
        ),
        -1,
        true
      )
    );

    pulseScale.set(
      withRepeat(
        withSequence(
          withTiming(1.06, {
            duration: 3000,
            easing: Easing.inOut(Easing.sin),
          }),
          withTiming(0.96, {
            duration: 3000,
            easing: Easing.inOut(Easing.sin),
          })
        ),
        -1,
        true
      )
    );

    slowSpin.set(
      withRepeat(
        withTiming(360, {
          duration: 26000,
          easing: Easing.linear,
        }),
        -1,
        false
      )
    );

    return () => {
      cancelAnimation(driftY);
      cancelAnimation(pulseScale);
      cancelAnimation(slowSpin);
    };
  }, [driftY, pulseScale, reducedMotion, slide, slowSpin]);

  const floatingLayerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: driftY.get() }, { scale: pulseScale.get() }],
  }));

  const haloSpinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${slowSpin.get()}deg` }],
  }));

  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      {/* Camada 1: Gradiente base edge-to-edge */}
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 844"
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id={`bg-${slide}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={palette.gradStart} />
            <Stop offset="52%" stopColor={palette.gradMid} />
            <Stop offset="100%" stopColor={palette.gradEnd} />
          </LinearGradient>
          <RadialGradient
            id={`glow-top-${slide}`}
            cx="82%"
            cy="18%"
            r="58%"
          >
            <Stop
              offset="0%"
              stopColor={palette.accentPrimary}
              stopOpacity="0.34"
            />
            <Stop
              offset="55%"
              stopColor={palette.accentSecondary}
              stopOpacity="0.14"
            />
            <Stop
              offset="100%"
              stopColor={palette.gradStart}
              stopOpacity="0"
            />
          </RadialGradient>
          <RadialGradient
            id={`glow-bottom-${slide}`}
            cx="16%"
            cy="84%"
            r="55%"
          >
            <Stop
              offset="0%"
              stopColor={palette.accentSecondary}
              stopOpacity="0.36"
            />
            <Stop
              offset="100%"
              stopColor={palette.gradStart}
              stopOpacity="0"
            />
          </RadialGradient>
        </Defs>

        <Rect width="390" height="844" fill={`url(#bg-${slide})`} />
        <Rect width="390" height="844" fill={`url(#glow-top-${slide})`} />
        <Rect width="390" height="844" fill={`url(#glow-bottom-${slide})`} />
      </Svg>

      {/* Camada 2: Geometria orgânica flutuante exclusiva por slide */}
      <Animated.View style={[StyleSheet.absoluteFill, floatingLayerStyle]}>
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 390 844"
          preserveAspectRatio="xMidYMid slice"
        >
          {slide === 'intro' || slide === 'outro' ? (
            <>
              <Path
                d="M-40 180 C 90 110, 260 270, 440 150"
                stroke={palette.accentPrimary}
                strokeWidth="3"
                strokeOpacity="0.36"
                fill="none"
              />
              <Path
                d="M-40 212 C 110 145, 250 300, 440 182"
                stroke="#F7F5F0"
                strokeWidth="1.5"
                strokeOpacity="0.16"
                fill="none"
              />
              <Circle
                cx="340"
                cy="140"
                r="96"
                stroke={palette.accentPrimary}
                strokeWidth="1.5"
                strokeOpacity="0.24"
                fill="none"
              />
              <Path
                d="M-30 690 C 120 610, 240 770, 430 660"
                stroke={palette.accentPrimary}
                strokeWidth="2.5"
                strokeOpacity="0.28"
                fill="none"
              />
            </>
          ) : slide === 'top_type' ? (
            <>
              <Circle
                cx="195"
                cy="410"
                r="130"
                stroke={palette.accentPrimary}
                strokeWidth="2"
                strokeOpacity="0.26"
                fill="none"
              />
              <Circle
                cx="195"
                cy="410"
                r="196"
                stroke="#F7F5F0"
                strokeWidth="1.5"
                strokeOpacity="0.14"
                fill="none"
              />
              <Circle
                cx="195"
                cy="410"
                r="264"
                stroke={palette.accentPrimary}
                strokeWidth="1"
                strokeOpacity="0.12"
                fill="none"
              />
            </>
          ) : slide === 'volume' ? (
            <>
              <Line
                x1="0"
                y1="210"
                x2="390"
                y2="90"
                stroke={palette.accentPrimary}
                strokeWidth="2"
                strokeOpacity="0.22"
              />
              <Line
                x1="0"
                y1="250"
                x2="390"
                y2="130"
                stroke="#F7F5F0"
                strokeWidth="1"
                strokeOpacity="0.12"
              />
              <Line
                x1="0"
                y1="670"
                x2="390"
                y2="550"
                stroke={palette.accentPrimary}
                strokeWidth="2"
                strokeOpacity="0.22"
              />
              <Circle
                cx="56"
                cy="680"
                r="112"
                stroke="#F7F5F0"
                strokeWidth="1.5"
                strokeOpacity="0.12"
                fill="none"
              />
            </>
          ) : slide === 'badges' ? (
            <>
              <Circle cx="72" cy="180" r="4" fill={palette.accentPrimary} opacity="0.65" />
              <Circle cx="320" cy="220" r="5" fill={palette.accentPrimary} opacity="0.55" />
              <Circle cx="290" cy="640" r="4" fill="#F7F5F0" opacity="0.45" />
              <Circle cx="86" cy="610" r="3" fill={palette.accentPrimary} opacity="0.55" />
              <Circle
                cx="195"
                cy="390"
                r="170"
                stroke={palette.accentPrimary}
                strokeWidth="1.5"
                strokeOpacity="0.22"
                strokeDasharray="6 10"
                fill="none"
              />
            </>
          ) : null}
        </Svg>
      </Animated.View>

      {/* Camada 3: Raios rotativos suaves no palco da Obra-Prima */}
      {slide === 'top_work' ? (
        <Animated.View
          style={[
            {
              position: 'absolute',
              top: '18%',
              left: '50%',
              width: 420,
              height: 420,
              marginLeft: -210,
            },
            haloSpinStyle,
          ]}
        >
          <Svg width="420" height="420" viewBox="0 0 420 420">
            <Circle
              cx="210"
              cy="210"
              r="142"
              stroke={palette.accentPrimary}
              strokeWidth="1.5"
              strokeOpacity="0.28"
              strokeDasharray="8 14"
              fill="none"
            />
            <Circle
              cx="210"
              cy="210"
              r="192"
              stroke="#F7F5F0"
              strokeWidth="1"
              strokeOpacity="0.14"
              strokeDasharray="4 16"
              fill="none"
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
              const rad = (deg * Math.PI) / 180;
              const x1 = 210 + Math.cos(rad) * 116;
              const y1 = 210 + Math.sin(rad) * 116;
              const x2 = 210 + Math.cos(rad) * 176;
              const y2 = 210 + Math.sin(rad) * 176;
              return (
                <Line
                  key={deg}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={palette.accentPrimary}
                  strokeWidth="1.5"
                  strokeOpacity="0.25"
                />
              );
            })}
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}
