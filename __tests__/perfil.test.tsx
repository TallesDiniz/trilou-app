import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import PerfilScreen from '@/app/(tabs)/perfil';
import { ThemeProvider } from '@/lib/theme';

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    navigate: jest.fn(),
    replace: jest.fn(),
  },
}));

describe('Tela Perfil — seleção de tema claro e escuro', () => {
  it('permite alternar entre Tema claro e Tema escuro atualizando estado de acessibilidade', async () => {
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <PerfilScreen />
      </ThemeProvider>
    );

    const lightOption = getByTestId('theme-option-light');
    const darkOption = getByTestId('theme-option-dark');

    expect(lightOption.props.accessibilityState).toMatchObject({
      checked: true,
      selected: true,
    });
    expect(darkOption.props.accessibilityState).toMatchObject({
      checked: false,
      selected: false,
    });
    expect(getByTestId('perfil-active-theme').props.children).toEqual([
      'Tema ativo: ',
      'Claro',
    ]);

    await fireEvent.press(darkOption);

    expect(getByTestId('theme-option-light').props.accessibilityState).toMatchObject({
      checked: false,
      selected: false,
    });
    expect(getByTestId('theme-option-dark').props.accessibilityState).toMatchObject({
      checked: true,
      selected: true,
    });
    expect(getByTestId('perfil-active-theme').props.children).toEqual([
      'Tema ativo: ',
      'Escuro',
    ]);

    await fireEvent.press(getByTestId('theme-option-light'));

    expect(getByTestId('theme-option-light').props.accessibilityState).toMatchObject({
      checked: true,
      selected: true,
    });
    expect(getByTestId('theme-option-dark').props.accessibilityState).toMatchObject({
      checked: false,
      selected: false,
    });
    expect(getByTestId('perfil-active-theme').props.children).toEqual([
      'Tema ativo: ',
      'Claro',
    ]);
  });
});
