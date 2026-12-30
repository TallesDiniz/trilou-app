import {
  DESKTOP_BREAKPOINT,
  TABLET_BREAKPOINT,
  WIDE_DESKTOP_BREAKPOINT,
  chunkIntoColumns,
  computeResponsiveLayout,
} from '@/lib/responsive';

describe('lib/responsive — breakpoints e chunkIntoColumns', () => {
  it('calcula mobile (< 768), tablet (768..1023), desktop (1024..1279) e wide desktop (>= 1280)', () => {
    expect(computeResponsiveLayout(390)).toMatchObject({
      breakpoint: 'mobile',
      isMobile: true,
      isTablet: false,
      isDesktop: false,
      isWideDesktop: false,
      libraryColumns: 2,
      summaryColumns: 3,
    });

    expect(computeResponsiveLayout(TABLET_BREAKPOINT)).toMatchObject({
      breakpoint: 'tablet',
      isMobile: false,
      isTablet: true,
      isDesktop: false,
      isWideDesktop: false,
      libraryColumns: 3,
      summaryColumns: 3,
    });

    expect(computeResponsiveLayout(DESKTOP_BREAKPOINT)).toMatchObject({
      breakpoint: 'desktop',
      isMobile: false,
      isTablet: false,
      isDesktop: true,
      isWideDesktop: false,
      libraryColumns: 4,
      summaryColumns: 4,
    });

    expect(computeResponsiveLayout(WIDE_DESKTOP_BREAKPOINT)).toMatchObject({
      breakpoint: 'desktop',
      isDesktop: true,
      isWideDesktop: true,
      libraryColumns: 4,
      summaryColumns: 4,
    });

    // Limites exatos e fallbacks inválidos
    expect(computeResponsiveLayout(375)).toMatchObject({
      breakpoint: 'mobile',
      libraryColumns: 2,
      summaryColumns: 3,
    });
    expect(computeResponsiveLayout(767)).toMatchObject({
      breakpoint: 'mobile',
      libraryColumns: 2,
      summaryColumns: 3,
    });
    expect(computeResponsiveLayout(1023)).toMatchObject({
      breakpoint: 'tablet',
      isTablet: true,
      isDesktop: false,
      libraryColumns: 3,
      summaryColumns: 3,
    });
    expect(computeResponsiveLayout(1279)).toMatchObject({
      breakpoint: 'desktop',
      isDesktop: true,
      isWideDesktop: false,
      libraryColumns: 4,
      summaryColumns: 4,
    });

    // Fallback seguro para largura inválida (0 / NaN)
    expect(computeResponsiveLayout(0).breakpoint).toBe('mobile');
    expect(computeResponsiveLayout(Number.NaN).breakpoint).toBe('mobile');
  });

  it('divide itens em linhas completas preenchidas com null para alinhamento de grade', () => {
    expect(chunkIntoColumns([1, 2, 3, 4, 5], 2)).toEqual([
      [1, 2],
      [3, 4],
      [5, null],
    ]);

    expect(chunkIntoColumns([1, 2, 3, 4, 5], 3)).toEqual([
      [1, 2, 3],
      [4, 5, null],
    ]);

    expect(chunkIntoColumns([1, 2, 3, 4, 5], 4)).toEqual([
      [1, 2, 3, 4],
      [5, null, null, null],
    ]);

    expect(chunkIntoColumns([], 4)).toEqual([]);
    expect(chunkIntoColumns([1, 2], Number.NaN)).toEqual([[1], [2]]);
  });
});
