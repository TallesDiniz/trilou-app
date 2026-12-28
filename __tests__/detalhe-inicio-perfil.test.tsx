import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import InicioScreen from '@/app/(tabs)/index';
import PerfilScreen from '@/app/(tabs)/perfil';
import JornadaDetailScreen from '@/app/jornada/[id]';
import type { JourneyDetail } from '@/lib/journey-schemas';
import type { LibraryEntry } from '@/lib/library-schemas';
import { ThemeProvider } from '@/lib/theme';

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
const mockFetchFriendsActivityFeed = jest.fn();
const mockToggleReaction = jest.fn();
const mockCopyOrShareInviteLink = jest.fn();

jest.mock('@/lib/social', () => ({
  fetchSocialOverview: (...args: unknown[]) => mockFetchSocialOverview(...args),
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
  total: 264,
  unidade: 'paginas',
  status: 'em_andamento',
  nota: 4.5,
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
    mockFetchSocialOverview.mockResolvedValue({
      ok: true,
      data: { requests: [], followers: [], following: [], blockedCount: 0 },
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
    mockFetchSocialOverview.mockResolvedValueOnce({
      ok: true,
      data: {
        requests: [
          {
            id: 'u-rafa',
            nome: 'Rafael Costa',
            username: 'rafacosta',
            publico: false,
            createdAt: '2026-12-27T10:00:00Z',
          },
        ],
        followers: [],
        following: [],
        blockedCount: 0,
      },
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

    // Erro ao reagir executa rollback e exibe banner de erro
    mockToggleReaction.mockResolvedValueOnce({
      ok: false,
      nextReaction: 'fogo',
      error: 'Sem permissão.',
    });
    await fireEvent.press(getByTestId('reaction-btn-reg-1-aplaudir'));
    await waitFor(() => {
      expect(getByTestId('inicio-activity-error-banner')).toBeTruthy();
      expect(getByTestId('reaction-count-reg-1-fogo').props.children).toBe(3);
      expect(getByTestId('reaction-count-reg-1-aplaudir').props.children).toBe(
        1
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
        <InicioScreen />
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
      expect(getByTestId('inicio-activity-success-banner')).toBeTruthy();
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
});

describe('Tela Perfil e Configurações — privacidade, exportar JSON e excluir conta (LGPD)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateProfilePrivacy.mockResolvedValue({ ok: true });
    mockUpdateProfileTheme.mockResolvedValue({ ok: true });
    mockExportUserDataJson.mockResolvedValue({
      ok: true,
      fileName: 'trilou-dados-2026-12-27.json',
      json: '{}',
    });
    mockDeleteUserAccount.mockResolvedValue({ ok: true });
  });

  it('alterna privacidade público/privado, exporta JSON e exige digitar EXCLUIR para apagar conta', async () => {
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <PerfilScreen />
      </ThemeProvider>
    );

    // Alternar tema sincroniza perfis.tema e chama refreshProfile
    await fireEvent.press(getByTestId('theme-option-dark'));
    await waitFor(() => {
      expect(mockUpdateProfileTheme).toHaveBeenCalledWith('user-1', 'dark');
      expect(mockRefreshProfile).toHaveBeenCalled();
    });

    // Alternar privacidade do perfil
    await fireEvent.press(getByTestId('perfil-privacy-switch'));
    await waitFor(() => {
      expect(mockUpdateProfilePrivacy).toHaveBeenCalledWith('user-1', true);
    });

    // Exportar dados JSON
    await fireEvent.press(getByTestId('perfil-export-button'));
    await waitFor(() => {
      expect(mockExportUserDataJson).toHaveBeenCalledWith(
        'user-1',
        'camila@trilou.app'
      );
      expect(getByTestId('perfil-success-banner')).toBeTruthy();
    });

    // Abrir modal Excluir conta (botão começa desabilitado até digitar EXCLUIR)
    await fireEvent.press(getByTestId('perfil-delete-button'));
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
  });
});
