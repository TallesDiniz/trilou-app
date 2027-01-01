import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';

import { ToastViewport } from '@/components/ToastViewport';
import { ThemeProvider } from '@/lib/theme';
import { ToastProvider, showAppToast } from '@/lib/toast';

describe('Toast global flutuante (ToastProvider + ToastViewport)', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('mantém live region sempre montada no DOM, exibe toast animado e fecha automaticamente ou manualmente', async () => {
    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ToastProvider>
          <ToastViewport />
        </ToastProvider>
      </ThemeProvider>
    );

    // Live region já existe no DOM antes de qualquer toast (live-region-controller)
    expect(getByTestId('app-toast-live-region')).toBeTruthy();
    expect(queryByTestId('app-toast')).toBeNull();

    // Dispara toast global
    await act(async () => {
      showAppToast('Perfil atualizado com sucesso.');
    });

    expect(getByTestId('app-toast')).toBeTruthy();
    expect(getByTestId('app-toast-message').props.children).toBe(
      'Perfil atualizado com sucesso.'
    );

    // Auto-dismiss após duração padrão
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(queryByTestId('app-toast')).toBeNull();

    // Novo toast e fechamento manual
    await act(async () => {
      showAppToast({ message: 'Status atualizado.', variant: 'info' });
    });
    expect(getByTestId('app-toast')).toBeTruthy();

    await fireEvent.press(getByTestId('app-toast-dismiss'));
    expect(queryByTestId('app-toast')).toBeNull();
  });
});
