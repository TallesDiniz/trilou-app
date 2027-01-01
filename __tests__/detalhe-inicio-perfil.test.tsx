import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import InicioScreen from '@/app/(tabs)/index';
import PerfilScreen from '@/app/(tabs)/perfil';
import JornadaDetailScreen from '@/app/jornada/[id]';
import { ToastViewport } from '@/components/ToastViewport';
import type { JourneyDetail } from '@/lib/journey-schemas';
import type { LibraryEntry } from '@/lib/library-schemas';
import { ThemeProvider } from '@/lib/theme';
import { ToastProvider } from '@/lib/toast';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockLocalParams: { id?: string } = {
  id: '11111111-1111-1111-1111-111111111111',
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    navigate: (...args: unknown[]) => mockNavigate(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    back: (...args: unknown[]) => mockBack(...args),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => mockLocalParams,
}));

const mockRefreshProfile = jest.fn(async () => undefined);
const mockSignOut = jest.fn(async () => undefined);
const mockAuthState = {
  status: 'authenticated' as const,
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

const mockFetchUserLibrary = jest.fn();
jest.mock('@/lib/library', () => ({
  fetchUserLibrary: (...args: unknown[]) => mockFetchUserLibrary(...args),
  subscribeLibraryChanged: () => () => undefined,
}));

const mockFetchJourneyDetail = jest.fn();
const mockAddProgressRecord = jest.fn();
const mockDeleteProgressRecord = jest.fn();
const mockUpdateJourneyStatusAndEndDate = jest.fn();
const mockSaveJourneyReviewAndVisibility = jest.fn();
const mockUpdateJourneyVisibility = jest.fn();
const mockStartReconsumeJourney = jest.fn();
const mockUpdateItemMetadata = jest.fn();
const mockDeleteJourneyOrItem = jest.fn();

jest.mock('@/lib/journey', () => ({
  fetchJourneyDetail: (...args: unknown[]) => mockFetchJourneyDetail(...args),
  addProgressRecord: (...args: unknown[]) => mockAddProgressRecord(...args),
  deleteProgressRecord: (...args: unknown[]) => mockDeleteProgressRecord(...args),
  updateJourneyStatusAndEndDate: (...args: unknown[]) =>
    mockUpdateJourneyStatusAndEndDate(...args),
  saveJourneyReviewAndVisibility: (...args: unknown[]) =>
    mockSaveJourneyReviewAndVisibility(...args),
  updateJourneyVisibility: (...args: unknown[]) =>
    mockUpdateJourneyVisibility(...args),
  startReconsumeJourney: (...args: unknown[]) =>
    mockStartReconsumeJourney(...args),
  updateItemMetadata: (...args: unknown[]) => mockUpdateItemMetadata(...args),
  deleteJourneyOrItem: (...args: unknown[]) => mockDeleteJourneyOrItem(...args),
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

const mockFetchPendingFollowRequestsCount = jest.fn();
const mockFetchFriendsActivityFeed = jest.fn();
const mockToggleReaction = jest.fn();
const mockCopyOrShareInviteLink = jest.fn();

jest.mock('@/lib/social', () => ({
  fetchSocialOverview: jest.fn(async () => ({
    ok: true,
    data: { requests: [], followers: [], following: [], blockedCount: 0 },
  })),
  fetchPendingFollowRequestsCount: (...args: unknown[]) =>
    mockFetchPendingFollowRequestsCount(...args),
  fetchFriendsActivityFeed: (...args: unknown[]) =>
    mockFetchFriendsActivityFeed(...args),
  toggleReaction: (...args: unknown[]) => mockToggleReaction(...args),
  copyOrShareInviteLink: (...args: unknown[]) =>
    mockCopyOrShareInviteLink(...args),
  notifyReactionChanged: jest.fn(),
  subscribeReactionChanged: () => () => undefined,
  subscribeSocialChanged: () => () => undefined,
}));

const SAMPLE_DETAIL: JourneyDetail = {
  jornadaId: '11111111-1111-1111-1111-111111111111',
  itemId: '22222222-2222-2222-2222-222222222222',
  tipo: 'livro',
  titulo: 'Torto Arado',
  capaPath: null,
  coverUrl: null,
  criadorTexto: 'Itamar Vieira Junior',
  duracaoMinutos: null,
  total: 264,
  unidade: 'paginas',
  status: 'em_andamento',
  nota: 4.5,
  numeroCiclo: 1,
  ciclos: [
    {
      jornadaId: '11111111-1111-1111-1111-111111111111',
      numeroCiclo: 1,
      status: 'em_andamento',
      nota: 4.5,
      inicio: '2026-03-01',
      inicioPrecisao: 'mes',
      fim: null,
      fimPrecisao: 'desconhecida',
    },
  ],
  privado: false,
  comentarioPublico: true,
  inicio: '2026-03-01',
  inicioPrecisao: 'mes',
  fim: null,
  fimPrecisao: 'desconhecida',
  comentarioTexto: 'Narrativa intensa.',
  registros: [
    {
      id: 'reg-1',
      jornadaId: '11111111-1111-1111-1111-111111111111',
      data: '2026-12-26T12:00:00Z',
      valorAtual: 182,
      avanco: 34,
      temporada: null,
      episodio: null,
      createdAt: '2026-12-26T12:00:00Z',
    },
  ],
  createdAt: '2026-03-01T12:00:00Z',
  updatedAt: '2026-12-26T12:00:00Z',
};

const SAMPLE_HOME_ENTRIES: LibraryEntry[] = [
  {
    jornadaId: '11111111-1111-1111-1111-111111111111',
    itemId: '22222222-2222-2222-2222-222222222222',
    tipo: 'livro',
    titulo: 'Torto Arado',
    capaPath: null,
    coverUrl: null,
    total: 264,
    unidade: 'paginas',
    status: 'em_andamento',
    nota: null,
    privado: false,
    inicio: '2026-03-01',
    inicioPrecisao: 'mes',
    fim: null,
    fimPrecisao: 'desconhecida',
    createdAt: '2026-03-01T12:00:00Z',
    updatedAt: '2026-12-26T12:00:00Z',
    latestProgress: {
      valorAtual: 182,
      temporada: null,
      episodio: null,
      data: '2026-12-26T12:00:00Z',
    },
  },
  {
    jornadaId: '33333333-3333-3333-3333-333333333333',
    itemId: '44444444-4444-4444-4444-444444444444',
    tipo: 'filme',
    titulo: 'Cidade de Deus',
    capaPath: null,
    coverUrl: null,
    total: null,
    unidade: 'visto',
    status: 'concluido',
    nota: 5,
    privado: false,
    inicio: null,
    inicioPrecisao: 'desconhecida',
    fim: '2026-12-20',
    fimPrecisao: 'dia',
    createdAt: '2026-12-20T12:00:00Z',
    updatedAt: '2026-12-20T12:00:00Z',
    latestProgress: null,
  },
];

describe('Tela Início — listagem de itens em andamento e acesso rápido ao detalhe', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchPendingFollowRequestsCount.mockResolvedValue({
      ok: true,
      count: 0,
    });
    mockFetchFriendsActivityFeed.mockResolvedValue({
      ok: true,
      items: [],
      hasAcceptedFollowings: false,
    });
    mockToggleReaction.mockResolvedValue({ ok: true, nextReaction: 'curtir' });
    mockCopyOrShareInviteLink.mockResolvedValue({
      ok: true,
      mode: 'copied',
      url: 'https://trilou.app/u/camilarocha',
    });
  });

  it('filtra apenas itens em andamento, exibe progresso e abre /jornada/[id] ao tocar', async () => {
    mockFetchUserLibrary.mockResolvedValueOnce({
      ok: true,
      entries: SAMPLE_HOME_ENTRIES,
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <InicioScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('inicio-list')).toBeTruthy();
    });

    expect(mockFetchUserLibrary).toHaveBeenCalledWith('user-1', {
      status: 'em_andamento',
    });

    expect(
      getByTestId('inicio-card-11111111-1111-1111-1111-111111111111')
    ).toBeTruthy();
    // Filme concluído não deve aparecer em Início
    expect(
      queryByTestId('inicio-card-33333333-3333-3333-3333-333333333333')
    ).toBeNull();

    await fireEvent.press(
      getByTestId('inicio-card-11111111-1111-1111-1111-111111111111')
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/jornada/[id]',
      params: { id: '11111111-1111-1111-1111-111111111111' },
    });
  });

  it('trata estado erro com Tentar novamente e exibe estado vazio quando não há em andamento', async () => {
    mockFetchUserLibrary
      .mockResolvedValueOnce({
        ok: false,
        entries: [],
        error: 'Sem conexão.',
      })
      .mockResolvedValueOnce({
        ok: true,
        entries: [],
      });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <InicioScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('inicio-error-state')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('inicio-retry-button'));
    await waitFor(() => {
      expect(getByTestId('inicio-empty-state')).toBeTruthy();
    });
  });

  it('exibe atalho social com badge de pendentes e aba Atividade com reações otimistas e rollback em erro', async () => {
    mockFetchUserLibrary.mockResolvedValueOnce({
      ok: true,
      entries: SAMPLE_HOME_ENTRIES,
    });
    mockFetchPendingFollowRequestsCount.mockResolvedValueOnce({
      ok: true,
      count: 1,
    });
    mockFetchFriendsActivityFeed.mockResolvedValueOnce({
      ok: true,
      hasAcceptedFollowings: true,
      items: [
        {
          registroId: 'reg-1',
          jornadaId: 'jor-1',
          author: {
            id: 'u-lucas',
            nome: 'Lucas Mendes',
            username: 'lucasmendes',
            publico: true,
          },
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
          createdAt: '2026-12-27T12:00:00Z',
          comentarioTexto: 'Leitura incrível!',
          reactions: {
            counts: { curtir: 3, aplaudir: 1, surpresa: 0, fogo: 2 },
            myReaction: 'curtir',
          },
        },
      ],
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <InicioScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('inicio-social-badge')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('inicio-social-button'));
    expect(mockPush).toHaveBeenCalledWith('/social');

    // Alterna para aba Atividade
    await fireEvent.press(getByTestId('inicio-tab-atividade'));
    await waitFor(() => {
      expect(getByTestId('inicio-activity-list')).toBeTruthy();
    });

    expect(getByTestId('activity-card-reg-1')).toBeTruthy();
    expect(getByTestId('activity-comment-reg-1')).toBeTruthy();

    // Troca de curtir -> fogo com sucesso
    mockToggleReaction.mockResolvedValueOnce({ ok: true, nextReaction: 'fogo' });
    await fireEvent.press(getByTestId('reaction-btn-reg-1-fogo'));
    await waitFor(() => {
      expect(mockToggleReaction).toHaveBeenCalledWith(
        'user-1',
        'reg-1',
        'fogo',
        'curtir'
      );
      expect(getByTestId('reaction-count-reg-1-fogo').props.children).toBe(3);
      expect(getByTestId('reaction-count-reg-1-curtir').props.children).toBe(2);
    });

    // Erro (ou rejeição inesperada) ao reagir executa rollback e exibe banner de erro
    mockToggleReaction.mockRejectedValueOnce(new Error('network drop'));
    await fireEvent.press(getByTestId('reaction-btn-reg-1-aplaudir'));
    await waitFor(() => {
      expect(getByTestId('inicio-activity-error-banner')).toBeTruthy();
      expect(getByTestId('reaction-count-reg-1-fogo').props.children).toBe(3);
      expect(getByTestId('reaction-count-reg-1-aplaudir').props.children).toBe(
        1
      );
      expect(getByTestId('reaction-btn-reg-1-fogo').props['aria-pressed']).toBe(
        true
      );
    });
  });

  it('trata estado erro e vazio na aba Atividade com Tentar novamente, Encontrar amigos e Copiar link', async () => {
    mockFetchUserLibrary.mockResolvedValueOnce({
      ok: true,
      entries: [],
    });
    mockFetchFriendsActivityFeed
      .mockResolvedValueOnce({
        ok: false,
        items: [],
        hasAcceptedFollowings: false,
        error: 'Sem conexão.',
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [],
        hasAcceptedFollowings: false,
      });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ToastProvider>
          <InicioScreen />
          <ToastViewport />
        </ToastProvider>
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('inicio-tab-atividade'));
    await waitFor(() => {
      expect(getByTestId('inicio-activity-error')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('inicio-activity-retry'));
    await waitFor(() => {
      expect(getByTestId('inicio-activity-empty')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('inicio-activity-find-friends'));
    expect(mockPush).toHaveBeenCalledWith('/social');

    await fireEvent.press(getByTestId('inicio-activity-copy-invite'));
    await waitFor(() => {
      expect(mockCopyOrShareInviteLink).toHaveBeenCalledWith('camilarocha');
      expect(getByTestId('app-toast')).toBeTruthy();
    });
  });
});

describe('Tela Detalhe e Progresso — registros, histórico, avaliação e visibilidade', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchJourneyDetail.mockResolvedValue({
      ok: true,
      detail: SAMPLE_DETAIL,
    });
    mockAddProgressRecord.mockResolvedValue({ ok: true });
    mockSaveJourneyReviewAndVisibility.mockResolvedValue({ ok: true });
    mockUpdateJourneyVisibility.mockResolvedValue({ ok: true });
    mockUpdateJourneyStatusAndEndDate.mockResolvedValue({ ok: true });
  });

  it('exibe progresso, histórico, valida novo registro com Zod, exige confirmação para remover e não exibe flash de skeleton ao recarregar', async () => {
    mockDeleteProgressRecord.mockResolvedValue({ ok: true });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <JornadaDetailScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('detail-title')).toBeTruthy();
    });

    expect(getByTestId('detail-progress-percent').props.children).toEqual([
      69,
      '%',
    ]);
    expect(getByTestId('detail-record-reg-1')).toBeTruthy();

    // Tentar registrar progresso vazio dispara erro Zod sem chamar addProgressRecord
    await fireEvent.press(getByTestId('detail-add-progress-button'));
    expect(getByTestId('detail-progress-error')).toBeTruthy();
    expect(mockAddProgressRecord).not.toHaveBeenCalled();

    // Mantém tela montada (zero flash de skeleton) durante reload disparado por ação
    const deferred: { resolve: ((value: unknown) => void) | null } = {
      resolve: null,
    };
    mockFetchJourneyDetail.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          deferred.resolve = resolve;
        })
    );

    // Preenche página 210 e registra progresso
    await fireEvent.changeText(getByTestId('detail-progress-input'), '210');
    await fireEvent.press(getByTestId('detail-add-progress-button'));

    await waitFor(() => {
      expect(mockAddProgressRecord).toHaveBeenCalledWith(
        expect.objectContaining({
          record: expect.objectContaining({
            valorAtual: 210,
            avanco: 28,
          }),
        })
      );
    });
    expect(queryByTestId('detail-loading-state')).toBeNull();
    expect(getByTestId('detail-title')).toBeTruthy();

    deferred.resolve?.({ ok: true, detail: SAMPLE_DETAIL });

    // Edita comentário e salva avaliação
    await fireEvent.changeText(
      getByTestId('detail-comment-input'),
      'Livro marcante do início ao fim.'
    );
    await fireEvent.press(getByTestId('detail-save-review-button'));

    await waitFor(() => {
      expect(mockSaveJourneyReviewAndVisibility).toHaveBeenCalledWith({
        jornadaId: SAMPLE_DETAIL.jornadaId,
        nota: 4.5,
        privado: false,
        comentarioPublico: true,
        comentarioTexto: 'Livro marcante do início ao fim.',
      });
    });

    // Alterna visibilidade da jornada para privada
    await fireEvent.press(getByTestId('detail-privado-switch'));
    await waitFor(() => {
      expect(mockUpdateJourneyVisibility).toHaveBeenCalledWith({
        jornadaId: SAMPLE_DETAIL.jornadaId,
        privado: true,
        comentarioPublico: true,
      });
    });

    // Excluir registro exige confirmação inline antes de chamar deleteProgressRecord
    await fireEvent.press(getByTestId('detail-delete-record-reg-1'));
    expect(mockDeleteProgressRecord).not.toHaveBeenCalled();
    expect(getByTestId('detail-delete-confirm-bar-reg-1')).toBeTruthy();

    await fireEvent.press(getByTestId('detail-confirm-delete-record-reg-1'));
    await waitFor(() => {
      expect(mockDeleteProgressRecord).toHaveBeenCalledWith('reg-1');
    });
  });

  it('exibe seletor de ciclos e botão Reler para item concluído, inicia novo ciclo e trata erro', async () => {
    const concluidoDetail: JourneyDetail = {
      ...SAMPLE_DETAIL,
      status: 'concluido',
      numeroCiclo: 2,
      ciclos: [
        {
          jornadaId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          numeroCiclo: 1,
          status: 'concluido',
          nota: 4,
          inicio: '2025-01-01',
          inicioPrecisao: 'ano',
          fim: '2025-04-10',
          fimPrecisao: 'dia',
        },
        {
          jornadaId: SAMPLE_DETAIL.jornadaId,
          numeroCiclo: 2,
          status: 'concluido',
          nota: 4.5,
          inicio: '2026-03-01',
          inicioPrecisao: 'mes',
          fim: '2026-12-26',
          fimPrecisao: 'dia',
        },
      ],
    };

    mockFetchJourneyDetail.mockResolvedValue({
      ok: true,
      detail: concluidoDetail,
    });
    mockStartReconsumeJourney
      .mockResolvedValueOnce({
        ok: false,
        error: 'Falha ao criar novo ciclo.',
      })
      .mockResolvedValueOnce({
        ok: true,
        jornadaId: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        numeroCiclo: 3,
      });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <JornadaDetailScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('detail-cycles-card')).toBeTruthy();
    });

    expect(getByTestId('detail-cycle-badge')).toBeTruthy();
    expect(getByTestId('detail-cycle-badge-text').props.children).toBe('2ª vez');
    expect(getByTestId('detail-reconsume-button-text').props.children).toBe(
      'Reler'
    );
    expect(
      getByTestId('detail-cycle-chip-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
    ).toBeTruthy();
    expect(
      getByTestId(`detail-cycle-chip-${SAMPLE_DETAIL.jornadaId}`).props
        .accessibilityState
    ).toMatchObject({ selected: true });
    expect(
      getByTestId(`detail-cycle-chip-${SAMPLE_DETAIL.jornadaId}`).props
        .accessibilityLabel
    ).toContain('Ciclo atual:');

    // Alternar para ciclo anterior
    await fireEvent.press(
      getByTestId('detail-cycle-chip-aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
    );
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/jornada/[id]',
      params: { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' },
    });

    // Primeiro clique falha -> exibe erro
    await fireEvent.press(getByTestId('detail-reconsume-button'));
    await waitFor(() => {
      expect(getByTestId('detail-action-error')).toBeTruthy();
    });

    // Segundo clique cria ciclo 3 e navega para nova jornada
    await fireEvent.press(getByTestId('detail-reconsume-button'));
    await waitFor(() => {
      expect(mockStartReconsumeJourney).toHaveBeenCalledWith({
        userId: 'user-1',
        detail: concluidoDetail,
      });
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/jornada/[id]',
        params: { id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb' },
      });
    });
  });

  it('oculta cartão de ciclos para jornada única em andamento, exibe Reler em desistido e bloqueia duplo clique síncrono', async () => {
    const { queryByTestId, unmount } = await render(
      <ThemeProvider initialPreference="light">
        <JornadaDetailScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(queryByTestId('detail-title')).toBeTruthy();
    });
    expect(queryByTestId('detail-cycles-card')).toBeNull();
    expect(queryByTestId('detail-cycle-badge')).toBeNull();
    await unmount();

    // Status desistido exibe botão Reler e trava duplo clique síncrono
    const desistidoDetail: JourneyDetail = {
      ...SAMPLE_DETAIL,
      status: 'desistido',
    };
    mockFetchJourneyDetail.mockResolvedValueOnce({
      ok: true,
      detail: desistidoDetail,
    });

    const deferredStart: { resolve: ((value: unknown) => void) | null } = {
      resolve: null,
    };
    mockStartReconsumeJourney.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          deferredStart.resolve = resolve;
        })
    );

    const view2 = await render(
      <ThemeProvider initialPreference="light">
        <JornadaDetailScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(view2.getByTestId('detail-reconsume-button')).toBeTruthy();
    });
    expect(view2.getByTestId('detail-reconsume-button-text').props.children).toBe(
      'Reler'
    );

    // Dois toques seguidos enquanto a criação está pendente devem disparar apenas 1 chamada
    const btn = view2.getByTestId('detail-reconsume-button');
    await fireEvent.press(btn);
    expect(
      view2.getByTestId('detail-reconsume-button').props.accessibilityState
    ).toMatchObject({ disabled: true, busy: true });
    await fireEvent.press(view2.getByTestId('detail-reconsume-button'));

    expect(mockStartReconsumeJourney).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferredStart.resolve?.({
        ok: true,
        jornadaId: 'cccccccc-cccc-cccc-cccc-cccccccccccc',
        numeroCiclo: 2,
      });
    });

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/jornada/[id]',
        params: { id: 'cccccccc-cccc-cccc-cccc-cccccccccccc' },
      });
    });
    await view2.unmount();
  });

  it('exibe e edita metadados ricos e exclui obra única ou apenas 1 ciclo via DeleteItemModal (Onda 3.1)', async () => {
    mockFetchJourneyDetail.mockResolvedValue({
      ok: true,
      detail: {
        ...SAMPLE_DETAIL,
        tipo: 'filme',
        titulo: 'Duna',
        criadorTexto: 'Denis Villeneuve',
        duracaoMinutos: 155,
      },
    });
    mockUpdateItemMetadata.mockResolvedValueOnce({ ok: true });
    mockDeleteJourneyOrItem.mockResolvedValueOnce({
      ok: true,
      deletedScope: 'item',
      nextJornadaId: null,
    });

    const view1 = await render(
      <ThemeProvider initialPreference="light">
        <JornadaDetailScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(view1.getByTestId('detail-rich-metadata').props.children).toBe(
        'Diretor: Denis Villeneuve · 2h 35min'
      );
    });

    await fireEvent.changeText(
      view1.getByTestId('detail-criador-input'),
      'Denis Villeneuve Jr.'
    );
    await fireEvent.changeText(view1.getByTestId('detail-duracao-input'), '160');
    await fireEvent.press(view1.getByTestId('detail-save-metadata-button'));

    await waitFor(() => {
      expect(mockUpdateItemMetadata).toHaveBeenCalledWith({
        userId: 'user-1',
        itemId: SAMPLE_DETAIL.itemId,
        criadorTexto: 'Denis Villeneuve Jr.',
        duracaoMinutos: 160,
      });
    });

    // Exclusão com 1 ciclo: botão único -> redireciona para Biblioteca
    await fireEvent.press(view1.getByTestId('detail-delete-button'));
    expect(view1.getByTestId('delete-item-modal')).toBeTruthy();
    expect(view1.queryByTestId('delete-item-cycle-button')).toBeNull();
    await fireEvent.press(view1.getByTestId('delete-item-whole-button'));

    await waitFor(() => {
      expect(mockDeleteJourneyOrItem).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          scope: 'item',
        })
      );
      expect(mockReplace).toHaveBeenCalledWith('/(tabs)/biblioteca');
    });
    await view1.unmount();

    // Exclusão com múltiplos ciclos: permite excluir apenas o ciclo atual
    mockReplace.mockClear();
    mockFetchJourneyDetail.mockResolvedValue({
      ok: true,
      detail: {
        ...SAMPLE_DETAIL,
        ciclos: [
          SAMPLE_DETAIL.ciclos[0]!,
          {
            ...SAMPLE_DETAIL.ciclos[0]!,
            jornadaId: '99999999-9999-9999-9999-999999999999',
            numeroCiclo: 2,
          },
        ],
      },
    });
    mockDeleteJourneyOrItem.mockResolvedValueOnce({
      ok: true,
      deletedScope: 'cycle',
      nextJornadaId: '99999999-9999-9999-9999-999999999999',
    });

    const view2 = await render(
      <ThemeProvider initialPreference="light">
        <JornadaDetailScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(view2.getByTestId('detail-delete-button')).toBeTruthy();
    });
    await fireEvent.press(view2.getByTestId('detail-delete-button'));
    expect(view2.getByTestId('delete-item-cycle-button')).toBeTruthy();
    await fireEvent.press(view2.getByTestId('delete-item-cycle-button'));

    await waitFor(() => {
      expect(mockDeleteJourneyOrItem).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          scope: 'cycle',
        })
      );
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/jornada/[id]',
        params: { id: '99999999-9999-9999-9999-999999999999' },
      });
    });
    await view2.unmount();
  });

  it('aplica trilou-input-group e hover no campo de data ao editar uma série', async () => {
    mockFetchJourneyDetail.mockResolvedValueOnce({
      ok: true,
      detail: {
        ...SAMPLE_DETAIL,
        tipo: 'serie',
        titulo: 'Ruptura',
        unidade: 'episodios',
        total: 19,
        criadorTexto: 'Dan Erickson',
        duracaoMinutos: 50,
      },
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <JornadaDetailScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('detail-record-date-group')).toBeTruthy();
    });

    expect(getByTestId('detail-record-date-group').props.className).toContain(
      'trilou-input-group'
    );
    expect(getByTestId('detail-record-date-group').props.className).toContain(
      'hover:border-tab-active/50'
    );
  });
});

describe('Tela Perfil — identidade, conexões e atalho para /configuracoes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFetchUserLibrary.mockResolvedValue({ ok: true, entries: [] });
    mockCopyOrShareInviteLink.mockResolvedValue({
      ok: true,
      mode: 'copied',
      url: 'https://trilou.app/u/camilarocha',
    });
  });

  it('exibe identidade do perfil, atalho de conexões, link de convite e engrenagem abrindo /configuracoes', async () => {
    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ToastProvider>
          <PerfilScreen />
          <ToastViewport />
        </ToastProvider>
      </ThemeProvider>
    );

    expect(getByTestId('perfil-account-card')).toBeTruthy();
    expect(getByTestId('perfil-user-name').props.children).toBe('Camila Rocha');
    expect(getByTestId('perfil-user-username').props.children).toEqual([
      '@',
      'camilarocha',
    ]);
    expect(getByTestId('perfil-user-email').props.children).toBe(
      'camila@trilou.app'
    );
    expect(getByTestId('perfil-privacy-badge')).toBeTruthy();
    expect(queryByTestId('perfil-export-button')).toBeNull();
    expect(queryByTestId('perfil-delete-button')).toBeNull();

    await fireEvent.press(getByTestId('perfil-open-social-button'));
    expect(mockPush).toHaveBeenCalledWith('/social');

    await fireEvent.press(getByTestId('perfil-invite-link-button'));
    await waitFor(() => {
      expect(mockCopyOrShareInviteLink).toHaveBeenCalledWith('camilarocha');
      expect(getByTestId('app-toast')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('perfil-open-settings-button'));
    expect(mockPush).toHaveBeenCalledWith('/configuracoes');
  });
});
