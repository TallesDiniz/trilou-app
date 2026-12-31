import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import ContasBloqueadasScreen from '@/app/bloqueados';
import SocialScreen from '@/app/social';
import FriendProfileScreen from '@/app/u/[username]';
import type {
  BlockedUserEntry,
  FriendProfileDetail,
  SocialOverviewData,
} from '@/lib/social-schemas';
import { ThemeProvider } from '@/lib/theme';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockLocalParams: { username?: string } = { username: 'marina_a' };

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    navigate: (...args: unknown[]) => mockNavigate(...args),
    back: (...args: unknown[]) => mockBack(...args),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => mockLocalParams,
}));

const mockAuthState = {
  status: 'authenticated' as const,
  user: { id: 'user-me', email: 'camila@trilou.app' },
  profile: {
    id: 'user-me',
    nome: 'Camila Rocha',
    username: 'camilarocha',
    publico: false,
    tema: 'claro',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  refreshProfile: jest.fn(async () => undefined),
  signOut: jest.fn(async () => undefined),
};

jest.mock('@/lib/auth', () => ({
  useOptionalAuth: () => mockAuthState,
}));

const mockFetchSocialOverview = jest.fn();
const mockSearchSocialProfiles = jest.fn();
const mockFollowUser = jest.fn();
const mockCancelOrUnfollowUser = jest.fn();
const mockAcceptFollowRequest = jest.fn();
const mockDeclineOrRemoveFollower = jest.fn();
const mockBlockUser = jest.fn();
const mockUnblockUser = jest.fn();
const mockFetchBlockedUsers = jest.fn();
const mockFetchFriendProfileByUsername = jest.fn();
const mockCopyOrShareInviteLink = jest.fn();
const mockToggleReaction = jest.fn();

jest.mock('@/lib/social', () => ({
  fetchSocialOverview: (...args: unknown[]) => mockFetchSocialOverview(...args),
  searchSocialProfiles: (...args: unknown[]) =>
    mockSearchSocialProfiles(...args),
  followUser: (...args: unknown[]) => mockFollowUser(...args),
  cancelOrUnfollowUser: (...args: unknown[]) =>
    mockCancelOrUnfollowUser(...args),
  acceptFollowRequest: (...args: unknown[]) => mockAcceptFollowRequest(...args),
  declineOrRemoveFollower: (...args: unknown[]) =>
    mockDeclineOrRemoveFollower(...args),
  blockUser: (...args: unknown[]) => mockBlockUser(...args),
  unblockUser: (...args: unknown[]) => mockUnblockUser(...args),
  fetchBlockedUsers: (...args: unknown[]) => mockFetchBlockedUsers(...args),
  fetchFriendProfileByUsername: (...args: unknown[]) =>
    mockFetchFriendProfileByUsername(...args),
  copyOrShareInviteLink: (...args: unknown[]) =>
    mockCopyOrShareInviteLink(...args),
  toggleReaction: (...args: unknown[]) => mockToggleReaction(...args),
  notifyReactionChanged: jest.fn(),
  subscribeReactionChanged: () => () => undefined,
  subscribeSocialChanged: () => () => undefined,
}));

const SAMPLE_OVERVIEW: SocialOverviewData = {
  requests: [
    {
      id: 'u-rafa',
      nome: 'Rafael Costa',
      username: 'rafacosta',
      publico: false,
      createdAt: '2026-12-27T10:00:00Z',
    },
  ],
  followers: [
    {
      id: 'u-lucas',
      nome: 'Lucas Mendes',
      username: 'lucasmendes',
      publico: true,
      createdAt: '2026-12-20T10:00:00Z',
    },
  ],
  following: [
    {
      id: 'u-clara',
      nome: 'Clara Nunes',
      username: 'claranunes',
      publico: true,
      estado: 'aceito',
      createdAt: '2026-12-18T10:00:00Z',
    },
  ],
  blockedCount: 1,
};

describe('Telas Social (Conexões), Contas Bloqueadas e Perfil de Amigo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalParams.username = 'marina_a';
    mockCopyOrShareInviteLink.mockResolvedValue({
      ok: true,
      mode: 'copied',
      url: 'https://trilou.app/u/camilarocha',
    });
    mockAcceptFollowRequest.mockResolvedValue({ ok: true });
    mockDeclineOrRemoveFollower.mockResolvedValue({ ok: true });
    mockBlockUser.mockResolvedValue({ ok: true });
    mockUnblockUser.mockResolvedValue({ ok: true });
    mockFollowUser.mockResolvedValue({ ok: true, estado: 'pendente' });
    mockCancelOrUnfollowUser.mockResolvedValue({ ok: true });
    mockToggleReaction.mockResolvedValue({ ok: true, nextReaction: 'curtir' });
  });

  it('renderiza Conexões com solicitações, link de convite, seguidores (com confirmação inline) e seguindo', async () => {
    mockFetchSocialOverview.mockResolvedValueOnce({
      ok: true,
      data: SAMPLE_OVERVIEW,
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <SocialScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('social-requests-list')).toBeTruthy();
    });

    // Copia link de convite
    await fireEvent.press(getByTestId('social-copy-invite-button'));
    await waitFor(() => {
      expect(mockCopyOrShareInviteLink).toHaveBeenCalledWith('camilarocha');
      expect(getByTestId('social-copy-invite-label').props.children).toBe(
        'Link copiado!'
      );
    });

    // Aceita solicitação pendente
    await fireEvent.press(getByTestId('social-accept-rafacosta'));
    await waitFor(() => {
      expect(mockAcceptFollowRequest).toHaveBeenCalledWith('user-me', 'u-rafa');
    });

    // Troca para aba Seguidores e confirma remoção inline antes de remover
    await fireEvent.press(getByTestId('social-tab-seguidores'));
    expect(getByTestId('social-follower-card-lucasmendes')).toBeTruthy();

    await fireEvent.press(getByTestId('social-remove-follower-lucasmendes'));
    expect(mockDeclineOrRemoveFollower).not.toHaveBeenCalled();
    expect(getByTestId('social-confirm-bar-lucasmendes')).toBeTruthy();

    await fireEvent.press(getByTestId('social-confirm-action-lucasmendes'));
    await waitFor(() => {
      expect(mockDeclineOrRemoveFollower).toHaveBeenCalledWith(
        'user-me',
        'u-lucas'
      );
    });

    // Troca para Seguindo
    await fireEvent.press(getByTestId('social-tab-seguindo'));
    expect(getByTestId('social-following-card-claranunes')).toBeTruthy();
  });

  it('lista contas bloqueadas e permite desbloquear sem expor outras contas', async () => {
    const blocked: BlockedUserEntry[] = [
      {
        bloqueadoId: 'u-carlos',
        nome: 'Carlos Lima',
        username: 'carloslima',
        createdAt: '2026-12-25T10:00:00Z',
      },
    ];
    mockFetchBlockedUsers.mockResolvedValueOnce({ ok: true, blocked });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ContasBloqueadasScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('bloqueados-list')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('desbloquear-btn-u-carlos'));
    await waitFor(() => {
      expect(mockUnblockUser).toHaveBeenCalledWith('user-me', 'u-carlos');
      expect(getByTestId('bloqueados-empty-state')).toBeTruthy();
    });
  });

  it('exibe perfil privado protegido com botão Solicitar para seguir e exige confirmação para bloquear', async () => {
    const privateDetail: FriendProfileDetail = {
      profile: {
        id: 'u-marina',
        nome: 'Marina Alves',
        username: 'marina_a',
        publico: false,
      },
      isSelf: false,
      relation: 'none',
      incomingPending: false,
      canViewContent: false,
      journeys: [],
      recentActivities: [],
    };
    mockFetchFriendProfileByUsername.mockResolvedValueOnce({
      ok: true,
      detail: privateDetail,
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <FriendProfileScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('friend-private-lock-state')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('friend-follow-button'));
    await waitFor(() => {
      expect(mockFollowUser).toHaveBeenCalledWith(
        'user-me',
        privateDetail.profile
      );
    });

    // Bloqueio exige confirmação inline antes de chamar blockUser
    await fireEvent.press(getByTestId('friend-block-trigger'));
    expect(mockBlockUser).not.toHaveBeenCalled();
    expect(getByTestId('friend-block-confirm-bar')).toBeTruthy();

    await fireEvent.press(getByTestId('friend-block-confirm-button'));
    await waitFor(() => {
      expect(mockBlockUser).toHaveBeenCalledWith('user-me', 'u-marina');
      expect(mockReplace).toHaveBeenCalledWith('/bloqueados');
    });
  });

  it('exibe jornadas visíveis e comentário público no perfil de amigo liberado pelo RLS', async () => {
    mockLocalParams.username = 'lucasmendes';
    const visibleDetail: FriendProfileDetail = {
      profile: {
        id: 'u-lucas',
        nome: 'Lucas Mendes',
        username: 'lucasmendes',
        publico: true,
      },
      isSelf: false,
      relation: 'following',
      incomingPending: false,
      canViewContent: true,
      journeys: [
        {
          jornadaId: 'j-1',
          itemId: 'i-1',
          tipo: 'livro',
          titulo: 'Torto Arado',
          coverUrl: null,
          status: 'em_andamento',
          nota: 4.5,
          updatedAt: '2026-12-27T12:00:00Z',
        },
      ],
      recentActivities: [
        {
          registroId: 'r-1',
          jornadaId: 'j-1',
          tipo: 'livro',
          titulo: 'Torto Arado',
          coverUrl: null,
          status: 'em_andamento',
          nota: 4.5,
          valorAtual: 182,
          avanco: 34,
          temporada: null,
          episodio: null,
          total: 264,
          unidade: 'paginas',
          data: '2026-12-27T12:00:00Z',
          comentarioTexto: 'A virada da segunda parte prende demais.',
          reactions: {
            counts: { curtir: 2, aplaudir: 1, surpresa: 0, fogo: 0 },
            myReaction: null,
          },
        },
      ],
    };
    mockFetchFriendProfileByUsername.mockResolvedValueOnce({
      ok: true,
      detail: visibleDetail,
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <FriendProfileScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('friend-journeys-grid')).toBeTruthy();
    });
    expect(getByTestId('friend-journey-card-j-1')).toBeTruthy();
    expect(getByTestId('friend-comment-r-1')).toBeTruthy();
    expect(getByTestId('reaction-bar-r-1')).toBeTruthy();

    await fireEvent.press(getByTestId('reaction-btn-r-1-curtir'));
    await waitFor(() => {
      expect(mockToggleReaction).toHaveBeenCalledWith(
        'user-me',
        'r-1',
        'curtir',
        null
      );
      expect(getByTestId('reaction-count-r-1-curtir').props.children).toBe(3);
    });
  });

  it('alinha contador de Seguindo (somente aceitos), separa pendentes enviados e sinaliza incomingPending na busca', async () => {
    const overviewWithPending: SocialOverviewData = {
      ...SAMPLE_OVERVIEW,
      following: [
        ...SAMPLE_OVERVIEW.following,
        {
          id: 'u-pedro',
          nome: 'Pedro Souza',
          username: 'pedrosouza',
          publico: false,
          estado: 'pendente',
          createdAt: '2026-12-27T11:00:00Z',
        },
      ],
    };
    mockFetchSocialOverview.mockResolvedValueOnce({
      ok: true,
      data: overviewWithPending,
    });
    mockSearchSocialProfiles.mockResolvedValueOnce({
      ok: true,
      results: [
        {
          id: 'u-rafa',
          nome: 'Rafael Costa',
          username: 'rafacosta',
          publico: false,
          relation: 'none',
          incomingPending: true,
        },
      ],
    });

    const { getByTestId, getByText } = await render(
      <ThemeProvider initialPreference="dark">
        <SocialScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('social-tab-seguindo')).toBeTruthy();
    });

    // Contador na aba conta apenas aceitos (1), alinhado ao Perfil
    expect(getByTestId('social-tab-seguindo').props.accessibilityLabel).toBe(
      'Seguindo (1)'
    );

    // Na aba Seguindo, pendentes enviados ficam separados dos aceitos
    await fireEvent.press(getByTestId('social-tab-seguindo'));
    expect(getByTestId('social-pending-outgoing-section')).toBeTruthy();
    expect(getByText('Solicitações enviadas (1)')).toBeTruthy();
    expect(getByTestId('social-following-card-pedrosouza')).toBeTruthy();
    expect(getByTestId('social-following-card-claranunes')).toBeTruthy();

    // Busca exibe indicador "Pediu para seguir você" quando incomingPending === true
    expect(getByTestId('social-search-input-group').props.className).toContain(
      'trilou-input-group'
    );
    await fireEvent.changeText(getByTestId('social-search-input'), 'rafa');
    await waitFor(() => {
      expect(getByTestId('social-search-incoming-rafacosta')).toBeTruthy();
    });
  });

  it('oferece Voltar para Conexões quando o perfil de amigo está indisponível ou bloqueado', async () => {
    mockLocalParams.username = 'conta_bloqueada';
    mockFetchFriendProfileByUsername.mockResolvedValueOnce({
      ok: false,
      detail: null,
      notFound: true,
      error:
        'Não foi possível carregar este perfil. A conta pode estar indisponível ou bloqueada.',
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <FriendProfileScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('friend-back-to-social-button')).toBeTruthy();
    });
    expect(queryByTestId('friend-retry-button')).toBeNull();

    await fireEvent.press(getByTestId('friend-back-to-social-button'));
    expect(mockReplace).toHaveBeenCalledWith('/social');
  });
});
