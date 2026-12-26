import React from 'react';
import { Platform, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import {
  ThemeProvider,
  WEB_THEME_STORAGE_KEY,
  getServerThemePreference,
  readStoredWebPreference,
  useTheme,
} from '@/lib/theme';

function ThemeProbe() {
  const { theme, colors } = useTheme();
  return (
    <>
      <Text testID="active-theme">{theme}</Text>
      <Text testID="active-bg">{colors.background}</Text>
      <ThemeToggleButton />
    </>
  );
}

describe('Alternância e hidratação de tema claro e escuro', () => {
  const originalPlatformOS = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      value: originalPlatformOS,
      configurable: true,
    });
    delete (globalThis as { window?: unknown }).window;
    delete (globalThis as { document?: unknown }).document;
  });

  it('inicia no tema claro e alterna para escuro e de volta para claro', async () => {
    const { getByTestId, getByLabelText } = await render(
      <ThemeProvider initialPreference="light">
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(getByTestId('active-theme').props.children).toBe('light');
    expect(getByTestId('active-bg').props.children).toBe('#F7F5F0');

    const toggleToDark = getByLabelText('Alternar para tema escuro');
    await fireEvent.press(toggleToDark);

    expect(getByTestId('active-theme').props.children).toBe('dark');
    expect(getByTestId('active-bg').props.children).toBe('#0C1324');

    const toggleToLight = getByLabelText('Alternar para tema claro');
    await fireEvent.press(toggleToLight);

    expect(getByTestId('active-theme').props.children).toBe('light');
    expect(getByTestId('active-bg').props.children).toBe('#F7F5F0');
  });

  it('mantém snapshot determinístico no servidor e sincroniza preferência escura salva na web', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });

    const storage = new Map<string, string>([[WEB_THEME_STORAGE_KEY, 'dark']]);
    const classSet = new Set<string>(['dark']);
    const rootStyle: { colorScheme?: string } = { colorScheme: 'dark' };

    (globalThis as unknown as { window: unknown }).window = {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, val: string) => storage.set(key, val),
      },
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    };
    (globalThis as unknown as { document: unknown }).document = {
      documentElement: {
        classList: {
          toggle: (cls: string, force?: boolean) => {
            if (force) classSet.add(cls);
            else classSet.delete(cls);
          },
          contains: (cls: string) => classSet.has(cls),
        },
        style: rootStyle,
      },
    };

    // Snapshot de servidor é sempre nulo (fallback 'light' igual ao HTML estático)
    expect(getServerThemePreference()).toBeNull();
    // Snapshot de cliente lê a preferência salva no localStorage
    expect(readStoredWebPreference()).toBe('dark');

    const { getByTestId, getByLabelText, unmount } = await render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(getByTestId('active-theme').props.children).toBe('dark');
    expect(classSet.has('dark')).toBe(true);
    expect(rootStyle.colorScheme).toBe('dark');

    // Alternar manualmente persiste 'light'
    await fireEvent.press(getByLabelText('Alternar para tema claro'));
    expect(getByTestId('active-theme').props.children).toBe('light');
    expect(storage.get(WEB_THEME_STORAGE_KEY)).toBe('light');
    expect(classSet.has('dark')).toBe(false);

    await unmount();
  });
});
