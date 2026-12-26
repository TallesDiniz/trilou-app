import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { useTheme } from '@/lib/theme';

export interface TrilouBrandMarkProps {
  readonly size?: 'sm' | 'md' | 'lg';
}

const DIMENSIONS = {
  sm: { width: 24, height: 32 },
  md: { width: 36, height: 48 },
  lg: { width: 48, height: 64 },
} as const;

/**
 * Emblema 2:3 oficial do Trilou (Stitch projects/1827083875924496161).
 */
export function TrilouBrandMark({ size = 'md' }: TrilouBrandMarkProps) {
  const { isDark, colors, brand } = useTheme();
  const { width, height } = DIMENSIONS[size];

  return (
    <Svg
      width={width}
      height={height}
      viewBox="0 0 36 48"
      fill="none"
      accessible={false}
    >
      <Rect
        x={2}
        y={4}
        width={24}
        height={36}
        rx={5}
        fill={isDark ? colors.surfaceElevated : brand.navy}
        stroke={isDark ? colors.border : undefined}
        strokeWidth={isDark ? 1.5 : 0}
      />
      <Rect x={10} y={8} width={24} height={36} rx={5} fill={brand.amber} />
      <Path
        d="M17 18H27M17 24H25"
        stroke={brand.navy}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </Svg>
  );
}
