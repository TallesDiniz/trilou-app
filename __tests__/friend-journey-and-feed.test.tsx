import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import InicioScreen from '@/app/(tabs)/index';
import JornadaDetailScreen from '@/app/jornada/[id]';
import FriendProfileScreen from '@/app/u/[username]';
import { ToastViewport } from '@/components/ToastViewport';
import type { JourneyDetail } from '@/lib/journey-schemas';
import type { FriendProfileDetail } from '@/lib/social-schemas';
import { ThemeProvider } from '@/lib/theme';
import { ToastProvider } from '@/lib/toast';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockNavigate = jest.fn();
const mockBack = jest.fn();
const mockLocalParams: { id?: string; username?: string } = {
  id: '11111111-1111-1111-1111-111111111111',
  username: 'lucasmendes',
};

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
  user: { id: 'user-me', email: 'marina@trilou.app' },
  profile: {
    id: 'user-me',
    nome: 'Marina Silva',
    username: 'marinasilva',
    publico: false,
    tema: 'claro',
    bio: null,
    avatar_preset: null,
    avatar_url: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  refreshProfile: jest.fn(async () => undefined),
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

const mockFetchJourneyDetail = jest.fn();
jest.mock('@/lib/journey', () => ({
  fetchJourneyDetail: (...args: unknown[]) => mockFetchJourneyDetail(...args),
  addProgressRecord: jest.fn(),
  deleteProgressRecord: jest.fn(),
  updateJourneyStatusAndEndDate: jest.fn(),
  saveJourneyReviewAndVisibility: jest.fn(),
  updateJourneyVisibility: jest.fn(),
  startReconsumeJourney: jest.fn(),
  updateItemMetadata: jest.fn(),
  deleteJourneyOrItem: jest.fn(),
}));

const mockFetchFriendProfileByUsername = jest.fn();
const mockFetchFriendsActivityFeed = jest.fn();
const mockFetchPendingFollowRequestsCount = jest.fn();
const mockToggleReaction = jest.fn();
const mockCopyOrShareInviteLink = jest.fn();

jest.mock('@/lib/social', () => ({
  fetchFriendProfileByUsername: (...args: unknown[]) =>
    mockFetchFriendProfileByUsername(...args),
  fetchFriendsActivityFeed: (...args: unknown[]) =>
    mockFetchFriendsActivityFeed(...args),
  fetchPendingFollowRequestsCount: (...args: unknown[]) =>
    mockFetchPendingFollowRequestsCount(...args),
  toggleReaction: (...args: unknown[]) => mockToggleReaction(...args),
  copyOrShareInviteLink: (...args: unknown[]) =>
    mockCopyOrShareInviteLink(...args),
  followUser: jest.fn(async () => ({ ok: true, estado: 'aceito' })),
  cancelOrUnfollowUser: jest.fn(async () => ({ ok: true })),
  acceptFollowRequest: jest.fn(async () => ({ ok: true })),
  declineOrRemoveFollower: jest.fn(async () => ({ ok: true })),
  blockUser: jest.fn(async () => ({ ok: true })),
  notifyReactionChanged: jest.fn(),
  subscribeReactionChanged: () => () => undefined,
  subscribeSocialChanged: () => () => undefined,
}));

describe('Onda 3.2c — Leitura de jornada de amigo, perfil completo e feed paginado', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchUserLibrary.mockResolvedValue({ ok: true, entries: [] });
    mockFetchPendingFollowRequestsCount.mockResolvedValue({ ok: true, count: 0 });
    mockToggleReaction.mockResolvedValue({ ok: true, nextReaction: 'fogo' });
    mockCopyOrShareInviteLink.mockResolvedValue({
      ok: true,
      mode: 'copied',
      url: 'https://trilou.app/u/lucasmendes',
    });
  });

  it('renderiza FriendJourneyReadView somente leitura em /jornada/[id] para jornada de amigo com resenha e reações', async () => {
    const friendJourney: JourneyDetail = {
      jornadaId: '11111111-1111-1111-1111-111111111111',
      itemId: 'item-1',
      isOwner: false,
      ownerId: 'u-lucas',
      author: {
        id: 'u-lucas',
        nome: 'Lucas Mendes',
        username: 'lucasmendes',
        publico: true,
        avatarPreset: 'cinefilo',
        avatarUrl: null,
      },
      reactionsByRecordId: {
        'reg-1': {
          counts: { curtir: 2, aplaudir: 0, surpresa: 0, fogo: 1 },
          myReaction: null,
        },
      },
      tipo: 'filme',
      titulo: 'Duna: Parte Dois',
      capaPath: null,
      coverUrl: null,
      criadorTexto: 'Denis Villeneuve',
      duracaoMinutos: 166,
      total: null,
      unidade: 'visto',
      status: 'concluido',
      nota: 5,
      numeroCiclo: 1,
      ciclos: [],
      privado: false,
      comentarioPublico: true,
      inicio: '2026-12-01',
      inicioPrecisao: 'dia',
      fim: '2026-12-02',
      fimPrecisao: 'dia',
      comentarioTexto: 'Experiência audiovisual impecável do começo ao fim.',
      registros: [
        {
          id: 'reg-1',
          jornadaId: '11111111-1111-1111-1111-111111111111',
          data: '2026-12-02T20:00:00Z',
          valorAtual: 1,
          avanco: 1,
          temporada: null,
          episodio: null,
          createdAt: '2026-12-02T20:00:00Z',
        },
      ],
      createdAt: '2026-12-01T12:00:00Z',
      updatedAt: '2026-12-02T20:00:00Z',
    };

    mockFetchJourneyDetail.mockResolvedValueOnce({
      ok: true,
      detail: friendJourney,
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <JornadaDetailScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('friend-journey-read-view')).toBeTruthy();
    });

    expect(getByTestId('friend-journey-title').props.children).toBe(
      'Duna: Parte Dois'
    );
    expect(getByTestId('friend-journey-rich-metadata').props.children).toBe(
      'Diretor: Denis Villeneuve · 2h 46min'
    );
    expect(getByTestId('friend-journey-review-text').props.children).toBe(
      'Experiência audiovisual impecável do começo ao fim.'
    );
    // Sem controles de edição/exclusão
    expect(queryByTestId('detail-save-review-button')).toBeNull();
    expect(queryByTestId('detail-delete-button')).toBeNull();

    // Autor clicável volta para /u/[username]
    await fireEvent.press(getByTestId('friend-journey-author-card'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/u/[username]',
      params: { username: 'lucasmendes' },
    });

    // Reação interativa funciona no registro do amigo
    await fireEvent.press(getByTestId('reaction-btn-reg-1-fogo'));
    await waitFor(() => {
      expect(mockToggleReaction).toHaveBeenCalledWith(
        'user-me',
        'reg-1',
        'fogo',
        null
      );
      expect(getByTestId('reaction-count-reg-1-fogo').props.children).toBe(2);
    });
  });

  it('exibe contadores sociais, selo Mútuo, compartilhar perfil e abre /jornada/[id] ao tocar nos cards em /u/[username]', async () => {
    const detail: FriendProfileDetail = {
      profile: {
        id: 'u-lucas',
        nome: 'Lucas Mendes',
        username: 'lucasmendes',
        publico: true,
        bio: 'Fã de ficção científica.',
      },
      isSelf: false,
      relation: 'following',
      incomingPending: false,
      followsMe: true,
      followersCount: 12,
      followingCount: 8,
      canViewContent: true,
      journeys: [
        {
          jornadaId: 'j-1',
          itemId: 'i-1',
          tipo: 'livro',
          titulo: 'Duna',
          coverUrl: null,
          status: 'concluido',
          nota: 5,
          updatedAt: '2026-12-27T12:00:00Z',
        },
      ],
      recentActivities: [
        {
          registroId: 'r-1',
          jornadaId: 'j-1',
          tipo: 'livro',
          titulo: 'Duna',
          coverUrl: null,
          status: 'concluido',
          nota: 5,
          valorAtual: 680,
          avanco: 80,
          temporada: null,
          episodio: null,
          total: 680,
          unidade: 'paginas',
          data: '2026-12-27T12:00:00Z',
          comentarioTexto: 'Clássico absoluto.',
          reactions: {
            counts: { curtir: 1, aplaudir: 0, surpresa: 0, fogo: 0 },
            myReaction: null,
          },
        },
      ],
    };

    mockFetchFriendProfileByUsername.mockResolvedValueOnce({
      ok: true,
      detail,
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ToastProvider>
          <FriendProfileScreen />
          <ToastViewport />
        </ToastProvider>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('friend-relation-badge')).toBeTruthy();
    });

    expect(getByTestId('friend-followers-count')).toBeTruthy();
    expect(getByTestId('friend-following-count')).toBeTruthy();

    await fireEvent.press(getByTestId('friend-share-button'));
    await waitFor(() => {
      expect(mockCopyOrShareInviteLink).toHaveBeenCalledWith('lucasmendes', {
        isSelf: false,
      });
      expect(getByTestId('app-toast')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('friend-journey-card-j-1'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/jornada/[id]',
      params: { id: 'j-1' },
    });

    await fireEvent.press(getByTestId('friend-activity-open-r-1'));
    expect(mockPush).toHaveBeenCalledTimes(2);
  });

  it('abre /jornada/[id] pelo ActivityFeedCard e pagina com Carregar mais no Início', async () => {
    mockFetchFriendsActivityFeed
      .mockResolvedValueOnce({
        ok: true,
        hasAcceptedFollowings: true,
        hasMore: true,
        items: [
          {
            registroId: 'journey-j-9',
            jornadaId: 'j-9',
            author: {
              id: 'u-lucas',
              nome: 'Lucas Mendes',
              username: 'lucasmendes',
              publico: true,
            },
            tipo: 'filme',
            titulo: 'Interestelar',
            coverUrl: null,
            status: 'concluido',
            nota: 5,
            valorAtual: null,
            avanco: null,
            temporada: null,
            episodio: null,
            total: null,
            unidade: 'visto',
            data: '2026-12-30T12:00:00Z',
            createdAt: '2026-12-30T12:00:00Z',
            comentarioTexto: 'Trilha sonora inesquecível.',
            reactions: {
              counts: { curtir: 0, aplaudir: 0, surpresa: 0, fogo: 0 },
              myReaction: null,
            },
            canReact: false,
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        hasAcceptedFollowings: true,
        hasMore: false,
        items: [],
      });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <InicioScreen />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('inicio-tab-atividade'));
    await waitFor(() => {
      expect(getByTestId('activity-open-journey-journey-j-9')).toBeTruthy();
    });

    // Evento derivado sem registro não mostra ReactionBar
    expect(queryByTestId('reaction-bar-journey-j-9')).toBeNull();

    await fireEvent.press(getByTestId('activity-open-journey-journey-j-9'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/jornada/[id]',
      params: { id: 'j-9' },
    });

    await fireEvent.press(getByTestId('inicio-activity-load-more'));
    await waitFor(() => {
      expect(mockFetchFriendsActivityFeed).toHaveBeenLastCalledWith('user-me', {
        limit: 40,
      });
    });
  });
});
