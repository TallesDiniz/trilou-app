import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import PerfilScreen from '@/app/(tabs)/perfil';
import { ThemeProvider } from '@/lib/theme';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    navigate: jest.fn(),
    replace: jest.fn(),
  },
}));

describe('Tela Perfil — acesso dedicado às configurações', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exibe botão de engrenagem acessível que navega para /configuracoes', async () => {
    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <PerfilScreen />
      </ThemeProvider>
    );

    const settingsButton = getByTestId('perfil-open-settings-button');
    expect(settingsButton.props.accessibilityLabel).toBe('Abrir configurações');

    // Controles de configurações não devem mais ficar inline no Perfil
    expect(queryByTestId('theme-option-light')).toBeNull();
    expect(queryByTestId('perfil-privacy-switch')).toBeNull();
    expect(queryByTestId('perfil-export-button')).toBeNull();
    expect(queryByTestId('perfil-delete-button')).toBeNull();

    await fireEvent.press(settingsButton);
    expect(mockPush).toHaveBeenCalledWith('/configuracoes');
  });
});
