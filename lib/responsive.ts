import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

export const TABLET_BREAKPOINT = 768;
export const DESKTOP_BREAKPOINT = 1024;
export const WIDE_DESKTOP_BREAKPOINT = 1280;

export const DESKTOP_MAX_WIDTH_CLASS = {
  reading: 'max-w-2xl',
  grid: 'max-w-[960px]',
  feedWide: 'max-w-[992px]',
  feedNarrow: 'max-w-[668px]',
} as const;

export type LayoutBreakpoint = 'mobile' | 'tablet' | 'desktop';

export interface ResponsiveLayout {
  readonly width: number;
  readonly breakpoint: LayoutBreakpoint;
  readonly isMobile: boolean;
  readonly isTablet: boolean;
  readonly isDesktop: boolean;
  readonly isWideDesktop: boolean;
  readonly libraryColumns: 2 | 3 | 4;
  readonly summaryColumns: 3 | 4;
}

export function computeResponsiveLayout(width: number): ResponsiveLayout {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 390;

  if (safeWidth >= DESKTOP_BREAKPOINT) {
    return {
      width: safeWidth,
      breakpoint: 'desktop',
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isWideDesktop: safeWidth >= WIDE_DESKTOP_BREAKPOINT,
      libraryColumns: 4,
      summaryColumns: 4,
    };
  }

  if (safeWidth >= TABLET_BREAKPOINT) {
    return {
      width: safeWidth,
      breakpoint: 'tablet',
      isMobile: false,
      isTablet: true,
      isDesktop: false,
      isWideDesktop: false,
      libraryColumns: 3,
      summaryColumns: 3,
    };
  }

  return {
    width: safeWidth,
    breakpoint: 'mobile',
    isMobile: true,
    isTablet: false,
    isDesktop: false,
    isWideDesktop: false,
    libraryColumns: 2,
    summaryColumns: 3,
  };
}

export function chunkIntoColumns<T>(
  items: readonly T[],
  columns: number
): (T | null)[][] {
  const safeCols = Number.isFinite(columns)
    ? Math.max(1, Math.floor(columns))
    : 1;
  const rows: (T | null)[][] = [];

  for (let i = 0; i < items.length; i += safeCols) {
    const row: (T | null)[] = [];
    for (let c = 0; c < safeCols; c += 1) {
      row.push(items[i + c] ?? null);
    }
    rows.push(row);
  }

  return rows;
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width } = useWindowDimensions();
  return useMemo(() => computeResponsiveLayout(width), [width]);
}
