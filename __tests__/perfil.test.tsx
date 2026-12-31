import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import PerfilScreen from '@/app/(tabs)/perfil';
import { EditProfileModal } from '@/components/EditProfileModal';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { AVATAR_MAX_BYTES } from '@/lib/profile-schemas';
import { ThemeProvider } from '@/lib/theme';

const mockPush = jest.fn();
const mockRefreshProfile = jest.fn(async () => undefined);

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    navigate: jest.fn(),
    replace: jest.fn(),
  },
}));

const mockAuthState = {
  status: 'authenticated' as const,
  user: { id: 'user-1', email: 'camila@trilou.app' },
  profile: {
    id: 'user-1',
    nome: 'Camila Rocha',
    username: 'camilarocha',
    publico: false,
    tema: 'claro',
    bio: 'Apaixonada por livros e cinema.',
    avatar_preset: 'leitor',
    avatar_url: null as string | null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  refreshProfile: mockRefreshProfile,
  signOut: jest.fn(async () => undefined),
};

jest.mock('@/lib/auth', () => ({
  useOptionalAuth: () => mockAuthState,
}));

const mockFetchUserLibrary = jest.fn();
jest.mock('@/lib/library', () => ({
  fetchUserLibrary: (...args: unknown[]) => mockFetchUserLibrary(...args),
  subscribeLibraryChanged: () => () => undefined,
}));

const mockSocialListeners = new Set<() => void>();
const mockFetchSocialOverview = jest.fn();
jest.mock('@/lib/social', () => ({
  fetchSocialOverview: (...args: unknown[]) => mockFetchSocialOverview(...args),
  copyOrShareInviteLink: jest.fn(async () => ({
    ok: true,
    mode: 'copied',
    url: 'https://trilou.app/u/camilarocha',
  })),
  notifySocialChanged: () => {
    for (const listener of mockSocialListeners) {
      listener();
    }
  },
  subscribeSocialChanged: (listener: () => void) => {
    mockSocialListeners.add(listener);
    return () => {
      mockSocialListeners.delete(listener);
    };
  },
}));

const mockCreateSignedAvatarUrl = jest.fn();
const mockUpdateUserProfileDetails = jest.fn();
jest.mock('@/lib/profile', () => ({
  createSignedAvatarUrl: (...args: unknown[]) =>
    mockCreateSignedAvatarUrl(...args),
  updateUserProfileDetails: (...args: unknown[]) =>
    mockUpdateUserProfileDetails(...args),
}));

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
}));

describe('ProfileAvatar — prioridade URL assinada > preset SVG > iniciais', () => {
  it('cai para preset ou iniciais quando a imagem assinada falha no onError', async () => {
    const view = await render(
      <ThemeProvider initialPreference="light">
        <ProfileAvatar
          nome="Camila Rocha"
          avatarUrl="https://cdn.example/broken.jpg"
          avatarPreset="cinefilo"
          testID="avatar-test"
        />
      </ThemeProvider>
    );

    const img = view.getByLabelText('Foto de perfil de Camila Rocha');
    await fireEvent(img, 'error');
    expect(view.queryByLabelText('Foto de perfil de Camila Rocha')).toBeNull();
    await view.unmount();

    const initialsView = await render(
      <ThemeProvider initialPreference="light">
        <ProfileAvatar nome="Camila Rocha" testID="avatar-initials" />
      </ThemeProvider>
    );
    expect(initialsView.getByText('CR')).toBeTruthy();
    await initialsView.unmount();
  });
});

describe('EditProfileModal — upload, limite 300 KB, presets e bio', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateUserProfileDetails.mockResolvedValue({ ok: true });
  });

  it('valida foto acima de 300 KB, seleciona preset SVG, atualiza contador da bio e salva', async () => {
    const onClose = jest.fn();
    const onSaved = jest.fn();

    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///big.jpg',
          mimeType: 'image/jpeg',
          fileName: 'big.jpg',
          fileSize: AVATAR_MAX_BYTES + 100,
        },
      ],
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <EditProfileModal
          visible
          userId="user-1"
          nome="Camila Rocha"
          initialBio="Bio inicial"
          initialAvatarPreset="leitor"
          initialAvatarPath={null}
          initialSignedAvatarUrl={null}
          onClose={onClose}
          onSaved={onSaved}
        />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('edit-profile-upload-button'));
    await waitFor(() => {
      expect(getByTestId('edit-profile-avatar-error')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('edit-profile-preset-cinefilo'));
    await fireEvent.changeText(
      getByTestId('edit-profile-bio-input'),
      'Nova bio de cinema'
    );
    expect(getByTestId('edit-profile-bio-counter').props.children).toEqual([
      18,
      '/',
      160,
    ]);

    await fireEvent.press(getByTestId('edit-profile-save-button'));
    await waitFor(() => {
      expect(mockUpdateUserProfileDetails).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          bio: 'Nova bio de cinema',
          avatarPreset: 'cinefilo',
          removeCustomAvatar: true,
        })
      );
      expect(onSaved).toHaveBeenCalledTimes(1);
    });
  });
});

describe('Tela Perfil — layout Instagram, estante de capas e acesso dedicado às configurações', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateSignedAvatarUrl.mockResolvedValue(null);
    mockFetchSocialOverview.mockResolvedValue({
      ok: true,
      data: {
        requests: [{ id: 'r-1' }],
        followers: [{ id: 'f-1' }, { id: 'f-2' }],
        following: [{ id: 'g-1', estado: 'aceito' }],
        blockedCount: 0,
      },
    });
    mockFetchUserLibrary.mockResolvedValue({
      ok: true,
      entries: [
        {
          jornadaId: 'j-1',
          itemId: 'i-1',
          tipo: 'livro',
          titulo: 'Duna',
          capaPath: null,
          coverUrl: null,
          total: 680,
          unidade: 'paginas',
          status: 'concluido',
          nota: 5,
          privado: false,
          inicio: null,
          inicioPrecisao: 'desconhecida',
          fim: null,
          fimPrecisao: 'desconhecida',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
          latestProgress: null,
        },
        {
          jornadaId: 'j-2',
          itemId: 'i-2',
          tipo: 'filme',
          titulo: 'Interestelar',
          capaPath: null,
          coverUrl: null,
          total: null,
          unidade: 'visto',
          status: 'em_andamento',
          nota: null,
          privado: false,
          inicio: null,
          inicioPrecisao: 'desconhecida',
          fim: null,
          fimPrecisao: 'desconhecida',
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
          latestProgress: null,
        },
      ],
    });
  });

  it('exibe contadores, bio, grade de capas e engrenagem abrindo /configuracoes', async () => {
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

    await waitFor(() => {
      expect(getByTestId('perfil-grid')).toBeTruthy();
      expect(getByTestId('perfil-pending-requests-badge')).toBeTruthy();
    });

    expect(getByTestId('perfil-user-bio').props.children).toBe(
      'Apaixonada por livros e cinema.'
    );
    expect(getByTestId('perfil-grid-item-j-1')).toBeTruthy();
    expect(getByTestId('perfil-grid-item-j-2')).toBeTruthy();

    await fireEvent.press(getByTestId('perfil-grid-item-j-1'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/jornada/[id]',
      params: { id: 'j-1' },
    });

    await fireEvent.press(settingsButton);
    expect(mockPush).toHaveBeenCalledWith('/configuracoes');
  });

  it('exibe estados vazio e erro da estante no Perfil', async () => {
    mockFetchUserLibrary
      .mockResolvedValueOnce({ ok: true, entries: [] })
      .mockResolvedValueOnce({ ok: false, entries: [], error: 'Falha ao carregar.' });

    const emptyView = await render(
      <ThemeProvider initialPreference="light">
        <PerfilScreen />
      </ThemeProvider>
    );
    await waitFor(() => {
      expect(emptyView.getByTestId('perfil-grid-empty')).toBeTruthy();
    });
    await emptyView.unmount();

    const errorView = await render(
      <ThemeProvider initialPreference="light">
        <PerfilScreen />
      </ThemeProvider>
    );
    await waitFor(() => {
      expect(errorView.getByTestId('perfil-grid-error')).toBeTruthy();
    });
    await errorView.unmount();
  });

  it('reassina URL do avatar mesmo quando a nova foto mantém a mesma extensão', async () => {
    mockAuthState.profile.avatar_url = 'user-1/avatar.jpg';
    mockCreateSignedAvatarUrl
      .mockResolvedValueOnce('https://signed.example/v1.jpg')
      .mockResolvedValueOnce('https://signed.example/v2.jpg');
    mockUpdateUserProfileDetails.mockResolvedValueOnce({ ok: true });

    try {
      const { getByTestId } = await render(
        <ThemeProvider initialPreference="light">
          <PerfilScreen />
        </ThemeProvider>
      );

      await waitFor(() => {
        expect(mockCreateSignedAvatarUrl).toHaveBeenCalledTimes(1);
        expect(mockCreateSignedAvatarUrl).toHaveBeenCalledWith('user-1/avatar.jpg');
      });

      await fireEvent.press(getByTestId('perfil-edit-profile-button'));
      await fireEvent.press(getByTestId('edit-profile-save-button'));

      await waitFor(() => {
        expect(mockCreateSignedAvatarUrl).toHaveBeenCalledTimes(2);
      });
    } finally {
      mockAuthState.profile.avatar_url = null;
    }
  });
});
