import {
  BRAND_COLORS,
  LAYOUT_TOKENS,
  STATUS_LIST,
  STATUS_TOKENS,
  THEME_COLORS,
  TYPOGRAPHY_SIZES,
  getOppositeTheme,
  resolveThemeMode,
} from '@/lib/theme-tokens';

describe('Tokens de design do Trilou (trilou-design)', () => {
  it('define exatamente as cores de marca oficiais', () => {
    expect(BRAND_COLORS).toEqual({
      navy: '#14213D',
      amber: '#F2B53A',
      wine: '#8E2C48',
      gray: '#5F6675',
    });
  });

  it('define os tokens semânticos dos temas claro e escuro', () => {
    expect(THEME_COLORS.light).toMatchObject({
      background: '#F7F5F0',
      surface: '#FFFFFF',
      surfaceElevated: '#EFECE4',
      textPrimary: '#14213D',
      textSecondary: '#5F6675',
      border: '#DDD8CE',
      error: '#B42318',
    });

    expect(THEME_COLORS.dark).toMatchObject({
      background: '#0C1324',
      surface: '#152038',
      surfaceElevated: '#1E2C4A',
      textPrimary: '#F7F5F0',
      textSecondary: '#A7B0C2',
      border: '#263554',
      error: '#F97066',
    });
  });

  it('respeita a regra de contraste: nunca usa âmbar como texto sobre fundo claro', () => {
    expect(THEME_COLORS.light.textPrimary).not.toBe(BRAND_COLORS.amber);
    expect(THEME_COLORS.light.textSecondary).not.toBe(BRAND_COLORS.amber);
    expect(THEME_COLORS.light.tabActive).toBe(BRAND_COLORS.navy);
    expect(THEME_COLORS.dark.tabActive).toBe(BRAND_COLORS.amber);
  });

  it('define os 5 status com ícone Lucide, rótulo em pt-BR e contraste adequado', () => {
    expect(STATUS_LIST).toHaveLength(5);

    expect(STATUS_TOKENS.em_andamento).toMatchObject({
      label: 'Em andamento',
      backgroundColor: '#F2B53A',
      textColor: '#14213D',
      iconName: 'Play',
    });
    expect(STATUS_TOKENS.concluido).toMatchObject({
      label: 'Concluído',
      backgroundColor: '#2F7D5B',
      textColor: '#FFFFFF',
      iconName: 'Check',
    });
    expect(STATUS_TOKENS.desistido).toMatchObject({
      label: 'Desistido',
      backgroundColor: '#8E2C48',
      textColor: '#FFFFFF',
      iconName: 'X',
    });
    expect(STATUS_TOKENS.pausado).toMatchObject({
      label: 'Pausado',
      backgroundColor: '#5F6675',
      textColor: '#FFFFFF',
      iconName: 'Pause',
    });
    expect(STATUS_TOKENS.quero_consumir).toMatchObject({
      label: 'Quero consumir',
      backgroundColor: '#3565A8',
      textColor: '#FFFFFF',
      iconName: 'Bookmark',
    });
  });

  it('define a escala tipográfica e as medidas base do layout', () => {
    expect(TYPOGRAPHY_SIZES).toEqual([12, 14, 16, 20, 24, 32]);
    expect(LAYOUT_TOKENS).toMatchObject({
      spacingUnit: 4,
      horizontalMargin: 16,
      coverRadius: 8,
      cardRadius: 12,
      minTouchTarget: 44,
    });
    expect(LAYOUT_TOKENS.coverAspectRatio).toBeCloseTo(2 / 3);
  });

  it('resolve e alterna preferências de tema corretamente', () => {
    expect(resolveThemeMode('light', 'dark')).toBe('light');
    expect(resolveThemeMode('dark', 'light')).toBe('dark');
    expect(resolveThemeMode('system', 'dark')).toBe('dark');
    expect(resolveThemeMode('system', 'light')).toBe('light');
    expect(resolveThemeMode('system', null)).toBe('light');

    expect(getOppositeTheme('light')).toBe('dark');
    expect(getOppositeTheme('dark')).toBe('light');
  });
});
