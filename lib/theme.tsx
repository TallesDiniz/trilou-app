import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { Platform, View, useColorScheme as useRNColorScheme } from 'react-native';
import { useColorScheme as useNativeWindColorScheme, vars } from 'nativewind';

import {
  BRAND_COLORS,
  THEME_COLORS,
  THEME_CSS_VARS,
  getOppositeTheme,
  resolveThemeMode,
  type SemanticColorPalette,
  type ThemeMode,
  type ThemePreference,
} from './theme-tokens';

export const WEB_THEME_STORAGE_KEY = 'trilou-theme-preference';

const NATIVE_THEME_VARS = {
  light: vars(THEME_CSS_VARS.light),
  dark: vars(THEME_CSS_VARS.dark),
};

export interface ThemeContextValue {
  readonly theme: ThemeMode;
  readonly preference: ThemePreference;
  readonly isDark: boolean;
  readonly colors: SemanticColorPalette;
  readonly brand: typeof BRAND_COLORS;
  readonly setThemePreference: (next: ThemePreference) => void;
  readonly toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const webThemeListeners = new Set<() => void>();

export function readStoredWebPreference(): ThemePreference | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(WEB_THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function getServerThemePreference(): ThemePreference | null {
  return null;
}

function subscribeWebTheme(listener: () => void): () => void {
  webThemeListeners.add(listener);
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    typeof window.addEventListener === 'function'
  ) {
    const onStorage = (event: StorageEvent) => {
      if (event.key === WEB_THEME_STORAGE_KEY) {
        listener();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      webThemeListeners.delete(listener);
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('storage', onStorage);
      }
    };
  }
  return () => {
    webThemeListeners.delete(listener);
  };
}

function emitWebThemeChange(): void {
  for (const listener of webThemeListeners) {
    listener();
  }
}

function persistWebPreference(preference: ThemePreference): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(WEB_THEME_STORAGE_KEY, preference);
  } catch {
    // Ignora falha de storage em contextos restritos do navegador
  }
  emitWebThemeChange();
}

function syncWebDocumentTheme(mode: ThemeMode): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;
}

export interface ThemeProviderProps {
  readonly children: React.ReactNode;
  readonly initialPreference?: ThemePreference;
}

export function ThemeProvider({ children, initialPreference }: ThemeProviderProps) {
  const systemScheme = useRNColorScheme();
  const { setColorScheme } = useNativeWindColorScheme();

  // useSyncExternalStore usa getServerThemePreference() no SSR e na passagem de hidratação,
  // evitando divergência com o HTML estático (React error #418) e aplicando o valor salvo logo após.
  const storedWebPreference = useSyncExternalStore(
    subscribeWebTheme,
    readStoredWebPreference,
    getServerThemePreference
  );

  const [manualPreference, setManualPreference] = useState<ThemePreference | null>(
    initialPreference ?? null
  );

  const preference: ThemePreference =
    manualPreference ?? (initialPreference ? initialPreference : storedWebPreference) ?? 'light';

  const theme = useMemo(
    () => resolveThemeMode(preference, systemScheme),
    [preference, systemScheme]
  );

  useEffect(() => {
    syncWebDocumentTheme(theme);
    try {
      setColorScheme(theme);
    } catch {
      // Em ambientes sem CSS compilado (ex.: Jest/SSR), a classe .dark e vars() já garantem o tema
    }
  }, [theme, setColorScheme]);

  const setThemePreference = useCallback((next: ThemePreference) => {
    setManualPreference(next);
    persistWebPreference(next);
  }, []);

  const toggleTheme = useCallback(() => {
    const next = getOppositeTheme(theme);
    setManualPreference(next);
    persistWebPreference(next);
  }, [theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      preference,
      isDark: theme === 'dark',
      colors: THEME_COLORS[theme],
      brand: BRAND_COLORS,
      setThemePreference,
      toggleTheme,
    }),
    [theme, preference, setThemePreference, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      <View
        className={theme === 'dark' ? 'dark flex-1 bg-background' : 'flex-1 bg-background'}
        style={Platform.OS === 'web' ? undefined : NATIVE_THEME_VARS[theme]}
      >
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme deve ser usado dentro de ThemeProvider.');
  }
  return ctx;
}
