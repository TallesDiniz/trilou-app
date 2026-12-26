import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { ThemeToggleButton } from '@/components/ThemeToggleButton';
import { ThemeProvider, useTheme } from '@/lib/theme';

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

describe('Alternância de tema claro e escuro', () => {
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
});
