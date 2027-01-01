import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import ConfiguracoesScreen from '@/app/configuracoes';
import { DeleteAccountModal } from '@/components/DeleteAccountModal';
import { ToastViewport } from '@/components/ToastViewport';
import { ThemeProvider } from '@/lib/theme';
import { ToastProvider } from '@/lib/toast';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockCanGoBack = true;

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: (...args: unknown[]) => mockBack(...args),
    canGoBack: () => mockCanGoBack,
  },
}));

const mockRefreshProfile = jest.fn(async () => undefined);
const mockSignOut = jest.fn(async () => undefined);
const mockAuthState: {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  user: { id: string; email: string } | null;
  profile: {
    id: string;
    nome: string;
    username: string;
    publico: boolean;
    tema: string;
    bio: string | null;
    avatar_preset: string | null;
    avatar_url: string | null;
    created_at: string;
    updated_at: string;
  } | null;
  refreshProfile: typeof mockRefreshProfile;
  signOut: typeof mockSignOut;
} = {
  status: 'authenticated',
  user: { id: 'user-1', email: 'camila@trilou.app' },
  profile: {
    id: 'user-1',
    nome: 'Camila Rocha',
    username: 'camilarocha',
    publico: false,
    tema: 'claro',
    bio: null,
    avatar_preset: null,
    avatar_url: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  refreshProfile: mockRefreshProfile,
  signOut: mockSignOut,
};

jest.mock('@/lib/auth', () => ({
  useOptionalAuth: () => mockAuthState,
}));

const mockUpdateProfilePrivacy = jest.fn();
const mockUpdateProfileTheme = jest.fn();
const mockExportUserDataJson = jest.fn();
const mockDeleteUserAccount = jest.fn();

jest.mock('@/lib/account', () => ({
  updateProfilePrivacy: (...args: unknown[]) =>
    mockUpdateProfilePrivacy(...args),
  updateProfileTheme: (...args: unknown[]) => mockUpdateProfileTheme(...args),
  exportUserDataJson: (...args: unknown[]) => mockExportUserDataJson(...args),
  deleteUserAccount: (...args: unknown[]) => mockDeleteUserAccount(...args),
}));

const mockFetchSocialOverview = jest.fn();
jest.mock('@/lib/social', () => ({
  fetchSocialOverview: (...args: unknown[]) => mockFetchSocialOverview(...args),
  subscribeSocialChanged: () => () => undefined,
}));

describe('Tela Configurações (/configuracoes) — fora da navbar', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack = true;
    mockAuthState.status = 'authenticated';
    mockUpdateProfilePrivacy.mockResolvedValue({ ok: true });
    mockUpdateProfileTheme.mockResolvedValue({ ok: true });
    mockExportUserDataJson.mockResolvedValue({
      ok: true,
      fileName: 'trilou-dados-2026-12-28.json',
      json: '{}',
    });
    mockDeleteUserAccount.mockResolvedValue({ ok: true });
    mockFetchSocialOverview.mockResolvedValue({
      ok: true,
      data: { requests: [], followers: [], following: [], blockedCount: 2 },
    });
  });

  it('exibe estado carregando com skeletons enquanto a sessão inicializa', async () => {
    mockAuthState.status = 'loading';

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ToastProvider>
          <ConfiguracoesScreen />
          <ToastViewport />
        </ToastProvider>
      </ThemeProvider>
    );

    expect(getByTestId('configuracoes-loading-state')).toBeTruthy();
    expect(queryByTestId('configuracoes-section-conta')).toBeNull();
  });

  it('alterna tema Claro/Escuro/Sistema, privacidade, abre bloqueados, exporta JSON, exige EXCLUIR e sai da conta', async () => {
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ToastProvider>
          <ConfiguracoesScreen />
          <ToastViewport />
        </ToastProvider>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('configuracoes-blocked-count').props.children.props.children).toBe(2);
    });

    // Alternar tema Claro -> Escuro -> Sistema
    expect(
      getByTestId('theme-option-light').props.accessibilityState
    ).toMatchObject({ checked: true, selected: true });
    expect(getByTestId('configuracoes-active-theme').props.children).toEqual([
      'Tema ativo: ',
      'Claro',
    ]);

    await fireEvent.press(getByTestId('theme-option-dark'));
    await waitFor(() => {
      expect(mockUpdateProfileTheme).toHaveBeenCalledWith('user-1', 'dark');
      expect(mockRefreshProfile).toHaveBeenCalled();
    });
    expect(getByTestId('configuracoes-active-theme').props.children).toEqual([
      'Tema ativo: ',
      'Escuro',
    ]);

    await fireEvent.press(getByTestId('theme-option-system'));
    await waitFor(() => {
      expect(mockUpdateProfileTheme).toHaveBeenCalledWith('user-1', 'system');
    });

    // Alternar privacidade do perfil
    await fireEvent.press(getByTestId('configuracoes-privacy-switch'));
    await waitFor(() => {
      expect(mockUpdateProfilePrivacy).toHaveBeenCalledWith('user-1', true);
    });

    // Abrir contas bloqueadas
    await fireEvent.press(getByTestId('configuracoes-blocked-button'));
    expect(mockPush).toHaveBeenCalledWith('/bloqueados');

    // Exportar dados JSON (sucesso)
    await fireEvent.press(getByTestId('configuracoes-export-button'));
    await waitFor(() => {
      expect(mockExportUserDataJson).toHaveBeenCalledWith(
        'user-1',
        'camila@trilou.app'
      );
      expect(getByTestId('app-toast')).toBeTruthy();
    });

    // Modal Excluir conta exige digitar EXCLUIR
    await fireEvent.press(getByTestId('configuracoes-delete-button'));
    expect(getByTestId('delete-account-modal')).toBeTruthy();
    expect(
      getByTestId('delete-account-confirm-button').props.accessibilityState
    ).toMatchObject({ disabled: true });

    await fireEvent.changeText(
      getByTestId('delete-account-confirm-input'),
      'EXCLUIR'
    );
    expect(
      getByTestId('delete-account-confirm-button').props.accessibilityState
    ).toMatchObject({ disabled: false });

    await fireEvent.press(getByTestId('delete-account-confirm-button'));
    await waitFor(() => {
      expect(mockDeleteUserAccount).toHaveBeenCalledTimes(1);
      expect(mockSignOut).toHaveBeenCalledWith({ localOnly: true });
    });

    // Sair da conta
    await fireEvent.press(getByTestId('sign-out-button'));
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalled();
    });
  });

  it('exibe erro inline com Recarregar bloqueios e erro de exportação com Tentar novamente', async () => {
    mockFetchSocialOverview
      .mockResolvedValueOnce({
        ok: false,
        error: 'Falha ao consultar bloqueios.',
      })
      .mockResolvedValueOnce({
        ok: true,
        data: { requests: [], followers: [], following: [], blockedCount: 1 },
      });

    mockExportUserDataJson
      .mockResolvedValueOnce({
        ok: false,
        error: 'Falha de rede na exportação.',
      })
      .mockResolvedValueOnce({
        ok: true,
        fileName: 'trilou-dados-retry.json',
        json: '{}',
      });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <ToastProvider>
          <ConfiguracoesScreen />
          <ToastViewport />
        </ToastProvider>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('configuracoes-blocked-error')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('configuracoes-blocked-retry-button'));
    await waitFor(() => {
      expect(queryByTestId('configuracoes-blocked-error')).toBeNull();
      expect(getByTestId('configuracoes-blocked-count').props.children.props.children).toBe(1);
    });

    await fireEvent.press(getByTestId('configuracoes-export-button'));
    await waitFor(() => {
      expect(getByTestId('configuracoes-export-error')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('configuracoes-export-retry-button'));
    await waitFor(() => {
      expect(queryByTestId('configuracoes-export-error')).toBeNull();
      expect(getByTestId('app-toast')).toBeTruthy();
    });
  });

  it('botão Voltar usa router.back() quando há histórico ou fallback para /(tabs)/perfil', async () => {
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ConfiguracoesScreen />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('configuracoes-back-button'));
    expect(mockBack).toHaveBeenCalledTimes(1);

    mockCanGoBack = false;
    await fireEvent.press(getByTestId('configuracoes-back-button'));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)/perfil');
  });

  it('DeleteAccountModal limpa texto de confirmação quando visible fecha externamente (UX-17)', async () => {
    const { getByTestId, rerender } = await render(
      <ThemeProvider initialPreference="light">
        <DeleteAccountModal
          visible
          deleting={false}
          errorMessage={null}
          onCancel={jest.fn()}
          onConfirm={jest.fn()}
        />
      </ThemeProvider>
    );

    await fireEvent.changeText(
      getByTestId('delete-account-confirm-input'),
      'EXCLUIR'
    );
    expect(getByTestId('delete-account-confirm-input').props.value).toBe(
      'EXCLUIR'
    );

    // Fecha externamente via prop visible=false e reabre
    await rerender(
      <ThemeProvider initialPreference="light">
        <DeleteAccountModal
          visible={false}
          deleting={false}
          errorMessage={null}
          onCancel={jest.fn()}
          onConfirm={jest.fn()}
        />
      </ThemeProvider>
    );
    await rerender(
      <ThemeProvider initialPreference="light">
        <DeleteAccountModal
          visible
          deleting={false}
          errorMessage={null}
          onCancel={jest.fn()}
          onConfirm={jest.fn()}
        />
      </ThemeProvider>
    );

    expect(getByTestId('delete-account-confirm-input').props.value).toBe('');
  });
});
