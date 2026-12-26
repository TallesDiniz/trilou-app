import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

const WEB_THEME_STORAGE_KEY = 'trilou-theme-preference';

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

function readStoredWebPreference(): ThemePreference | null {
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

function persistWebPreference(preference: ThemePreference): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(WEB_THEME_STORAGE_KEY, preference);
  } catch {
    // Ignora falha de storage em contextos restritos do navegador
  }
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

  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    if (initialPreference) {
      return initialPreference;
    }
    return readStoredWebPreference() ?? 'light';
  });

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
    setPreferenceState(next);
    persistWebPreference(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreferenceState((current) => {
      const resolved = resolveThemeMode(current, systemScheme);
      const next = getOppositeTheme(resolved);
      persistWebPreference(next);
      return next;
    });
  }, [systemScheme]);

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
