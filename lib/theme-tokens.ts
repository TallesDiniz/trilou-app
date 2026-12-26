export type ThemeMode = 'light' | 'dark';
export type ThemePreference = ThemeMode | 'system';

export type StatusKey =
  | 'em_andamento'
  | 'concluido'
  | 'desistido'
  | 'pausado'
  | 'quero_consumir';

export type StatusIconName = 'Play' | 'Check' | 'X' | 'Pause' | 'Bookmark';

export interface StatusToken {
  readonly key: StatusKey;
  readonly label: string;
  readonly backgroundColor: string;
  readonly textColor: string;
  readonly iconName: StatusIconName;
  readonly bgClassName: string;
  readonly textClassName: string;
}

export interface SemanticColorPalette {
  readonly background: string;
  readonly surface: string;
  readonly surfaceElevated: string;
  readonly textPrimary: string;
  readonly textSecondary: string;
  readonly border: string;
  readonly error: string;
  readonly tabActive: string;
}

/**
 * Fonte única de verdade para as cores de marca do Trilou (trilou-design).
 * Nunca use hex solto em telas ou componentes: consuma sempre estes tokens
 * ou as classes semânticas do NativeWind/Tailwind.
 */
export const BRAND_COLORS = {
  navy: '#14213D',
  amber: '#F2B53A',
  wine: '#8E2C48',
  gray: '#5F6675',
} as const;

/**
 * Cores oficiais da marca Google usadas apenas no ícone vetorial do botão "Continuar com Google".
 */
export const GOOGLE_BRAND_COLORS = {
  blue: '#4285F4',
  green: '#34A853',
  yellow: '#FBBC05',
  red: '#EA4335',
} as const;

export const THEME_COLORS: Record<ThemeMode, SemanticColorPalette> = {
  light: {
    background: '#F7F5F0',
    surface: '#FFFFFF',
    surfaceElevated: '#EFECE4',
    textPrimary: '#14213D',
    textSecondary: '#5F6675',
    border: '#DDD8CE',
    error: '#B42318',
    // Regra de contraste: nunca texto âmbar sobre fundo claro
    tabActive: '#14213D',
  },
  dark: {
    background: '#0C1324',
    surface: '#152038',
    surfaceElevated: '#1E2C4A',
    textPrimary: '#F7F5F0',
    textSecondary: '#A7B0C2',
    border: '#263554',
    error: '#F97066',
    tabActive: '#F2B53A',
  },
} as const;

export const THEME_CSS_VARS: Record<ThemeMode, Record<string, string>> = {
  light: {
    '--color-background': '247 245 240',
    '--color-surface': '255 255 255',
    '--color-surface-elevated': '239 236 228',
    '--color-text-primary': '20 33 61',
    '--color-text-secondary': '95 102 117',
    '--color-border': '221 216 206',
    '--color-error': '180 35 24',
    '--color-tab-active': '20 33 61',
  },
  dark: {
    '--color-background': '12 19 36',
    '--color-surface': '21 32 56',
    '--color-surface-elevated': '30 44 74',
    '--color-text-primary': '247 245 240',
    '--color-text-secondary': '167 176 194',
    '--color-border': '38 53 84',
    '--color-error': '249 112 102',
    '--color-tab-active': '242 181 58',
  },
};

export const STATUS_TOKENS: Record<StatusKey, StatusToken> = {
  em_andamento: {
    key: 'em_andamento',
    label: 'Em andamento',
    backgroundColor: '#F2B53A',
    textColor: '#14213D',
    iconName: 'Play',
    bgClassName: 'bg-status-progress',
    textClassName: 'text-status-on-progress',
  },
  concluido: {
    key: 'concluido',
    label: 'Concluído',
    backgroundColor: '#2F7D5B',
    textColor: '#FFFFFF',
    iconName: 'Check',
    bgClassName: 'bg-status-done',
    textClassName: 'text-status-on-dark',
  },
  desistido: {
    key: 'desistido',
    label: 'Desistido',
    backgroundColor: '#8E2C48',
    textColor: '#FFFFFF',
    iconName: 'X',
    bgClassName: 'bg-status-dropped',
    textClassName: 'text-status-on-dark',
  },
  pausado: {
    key: 'pausado',
    label: 'Pausado',
    backgroundColor: '#5F6675',
    textColor: '#FFFFFF',
    iconName: 'Pause',
    bgClassName: 'bg-status-paused',
    textClassName: 'text-status-on-dark',
  },
  quero_consumir: {
    key: 'quero_consumir',
    label: 'Quero consumir',
    backgroundColor: '#3565A8',
    textColor: '#FFFFFF',
    iconName: 'Bookmark',
    bgClassName: 'bg-status-want',
    textClassName: 'text-status-on-dark',
  },
} as const;

export const STATUS_LIST: readonly StatusToken[] = [
  STATUS_TOKENS.em_andamento,
  STATUS_TOKENS.concluido,
  STATUS_TOKENS.quero_consumir,
  STATUS_TOKENS.pausado,
  STATUS_TOKENS.desistido,
];

export const TYPOGRAPHY_SIZES = [12, 14, 16, 20, 24, 32] as const;

export const LAYOUT_TOKENS = {
  spacingUnit: 4,
  horizontalMargin: 16,
  coverAspectRatio: 2 / 3,
  coverRadius: 8,
  cardRadius: 12,
  pillRadius: 9999,
  minTouchTarget: 44,
} as const;

export function resolveThemeMode(
  preference: ThemePreference,
  systemScheme?: string | null
): ThemeMode {
  if (preference === 'light' || preference === 'dark') {
    return preference;
  }
  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function getOppositeTheme(mode: ThemeMode): ThemeMode {
  return mode === 'dark' ? 'light' : 'dark';
}
