import React from 'react';
import * as ImagePicker from 'expo-image-picker';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import AdicionarScreen from '@/app/(tabs)/adicionar';
import BibliotecaScreen from '@/app/(tabs)/biblioteca';
import type { LibraryEntry } from '@/lib/library-schemas';
import { ThemeProvider } from '@/lib/theme';

const mockNavigate = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    navigate: (...args: unknown[]) => mockNavigate(...args),
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
  },
}));

const mockAuthUser = {
  id: 'user-test-1',
  email: 'leitor@trilou.app',
};

jest.mock('@/lib/auth', () => ({
  useOptionalAuth: () => ({
    status: 'authenticated',
    user: mockAuthUser,
    profile: {
      id: 'user-test-1',
      nome: 'Leitor Teste',
      username: 'leitor_teste',
      publico: false,
      tema: 'claro',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  }),
}));

const mockCreateItemWithJourney = jest.fn();
const mockFetchUserLibrary = jest.fn();
const mockSearchCatalog = jest.fn();
const mockFetchCatalogDetail = jest.fn();

jest.mock('@/lib/library', () => ({
  createItemWithJourney: (...args: unknown[]) =>
    mockCreateItemWithJourney(...args),
  fetchUserLibrary: (...args: unknown[]) => mockFetchUserLibrary(...args),
  subscribeLibraryChanged: () => () => undefined,
}));

jest.mock('@/lib/catalog', () => ({
  searchCatalog: (...args: unknown[]) => mockSearchCatalog(...args),
  fetchCatalogDetail: (...args: unknown[]) => mockFetchCatalogDetail(...args),
}));

const CURRENT_YEAR = new Date().getFullYear();
const LAST_YEAR = CURRENT_YEAR - 1;

const SAMPLE_ENTRIES: LibraryEntry[] = [
  {
    jornadaId: 'j-livro',
    itemId: 'i-livro',
    tipo: 'livro',
    titulo: 'Torto Arado',
    capaPath: 'user-test-1/i-livro.jpg',
    coverUrl: 'https://example.com/signed-torto.jpg',
    total: 264,
    unidade: 'paginas',
    status: 'em_andamento',
    nota: null,
    privado: false,
    inicio: `${CURRENT_YEAR}-03-10`,
    inicioPrecisao: 'dia',
    fim: null,
    fimPrecisao: 'desconhecida',
    createdAt: `${CURRENT_YEAR}-03-10T12:00:00Z`,
    updatedAt: `${CURRENT_YEAR}-03-10T12:00:00Z`,
  },
  {
    jornadaId: 'j-filme',
    itemId: 'i-filme',
    tipo: 'filme',
    titulo: 'Cidade de Deus',
    capaPath: null,
    coverUrl: null,
    total: null,
    unidade: 'visto',
    status: 'concluido',
    nota: 4.5,
    privado: true,
    inicio: `${LAST_YEAR}-11-01`,
    inicioPrecisao: 'mes',
    fim: null,
    fimPrecisao: 'desconhecida',
    createdAt: `${LAST_YEAR}-11-05T12:00:00Z`,
    updatedAt: `${LAST_YEAR}-11-05T12:00:00Z`,
  },
];

jest.setTimeout(15000);

describe('Catálogo automático em Adicionar (Onda 2.3)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearchCatalog.mockReset();
    mockFetchCatalogDetail.mockReset();
    mockCreateItemWithJourney.mockReset();
  });

  it('exibe aviso manual para curso e atribuição oficial do TMDB ao buscar e selecionar filme', async () => {
    mockSearchCatalog.mockResolvedValueOnce({
      ok: true,
      sourceStatus: 'ok',
      results: [
        {
          fonte: 'tmdb',
          externalId: '438631',
          tipo: 'filme',
          titulo: 'Duna',
          subtitulo: 'Dune',
          ano: 2021,
          capaUrl: 'https://image.tmdb.org/t/p/w500/duna.jpg',
          totalSugerido: null,
          unidadeSugerida: 'visto',
        },
      ],
    });
    mockFetchCatalogDetail.mockResolvedValueOnce({
      ok: true,
      cached: false,
      item: {
        fonte: 'tmdb',
        externalId: '438631',
        tipo: 'filme',
        titulo: 'Duna',
        subtitulo: 'Dune',
        ano: 2021,
        capaUrl: 'https://image.tmdb.org/t/p/w500/duna.jpg',
        totalSugerido: null,
        unidadeSugerida: 'visto',
      },
    });
    mockCreateItemWithJourney.mockResolvedValueOnce({
      ok: true,
      itemId: 'item-tmdb',
      jornadaId: 'jornada-tmdb',
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <AdicionarScreen />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('add-tipo-curso'));
    expect(getByTestId('catalog-course-manual-notice')).toBeTruthy();
    expect(queryByTestId('catalog-search-panel')).toBeNull();

    await fireEvent.press(getByTestId('add-tipo-filme'));
    expect(getByTestId('catalog-search-input-group').props.className).toContain(
      'trilou-input-group'
    );
    await fireEvent.changeText(getByTestId('catalog-search-input'), 'Duna');
    await fireEvent.press(getByTestId('catalog-search-button'));

    await waitFor(() => {
      expect(getByTestId('catalog-result-tmdb-438631')).toBeTruthy();
      expect(getByTestId('catalog-attribution-tmdb')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('catalog-result-tmdb-438631'));
    await waitFor(() => {
      expect(getByTestId('catalog-selected-badge')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('add-submit-button'));
    expect(mockCreateItemWithJourney).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          tipo: 'filme',
          titulo: 'Duna',
          fonteExterna: 'tmdb',
          externalId: '438631',
          capaExternaUrl: 'https://image.tmdb.org/t/p/w500/duna.jpg',
        }),
      })
    );
  });

  it('exibe atribuição ativa do RAWG em jogos e fallback manual quando a chave não está configurada', async () => {
    mockSearchCatalog
      .mockResolvedValueOnce({
        ok: true,
        sourceStatus: 'ok',
        results: [
          {
            fonte: 'rawg',
            externalId: '9767',
            tipo: 'jogo',
            titulo: 'Hollow Knight',
            subtitulo: 'Indie',
            ano: 2017,
            capaUrl: 'https://media.rawg.io/media/games/hk.jpg',
            totalSugerido: 32,
            unidadeSugerida: 'horas',
          },
        ],
      })
      .mockResolvedValueOnce({
        ok: true,
        sourceStatus: 'missing_key',
        results: [],
        message: 'Busca automática ainda não configurada.',
      });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <AdicionarScreen />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('add-tipo-jogo'));
    await fireEvent.changeText(getByTestId('catalog-search-input'), 'Hollow');
    await fireEvent.press(getByTestId('catalog-search-button'));

    await waitFor(() => {
      expect(getByTestId('catalog-attribution-rawg')).toBeTruthy();
      expect(getByTestId('catalog-attribution-rawg-link')).toBeTruthy();
    });

    await fireEvent.changeText(getByTestId('catalog-search-input'), 'Celeste');
    await fireEvent.press(getByTestId('catalog-search-button'));

    await waitFor(() => {
      expect(getByTestId('catalog-missing-key-notice')).toBeTruthy();
    });
  });

  it('preserva subtitulo e totalSugerido da busca ao hidratar livro da Open Library com campos nulos', async () => {
    mockSearchCatalog.mockResolvedValueOnce({
      ok: true,
      sourceStatus: 'ok',
      results: [
        {
          fonte: 'open_library',
          externalId: 'OL12345W',
          tipo: 'livro',
          titulo: 'Duna',
          subtitulo: 'Frank Herbert',
          ano: 1965,
          capaUrl: 'https://covers.openlibrary.org/b/id/100-L.jpg',
          totalSugerido: 680,
          unidadeSugerida: 'paginas',
          criadorTexto: 'Frank Herbert',
          duracaoMinutos: null,
        },
      ],
    });
    mockFetchCatalogDetail.mockResolvedValueOnce({
      ok: true,
      cached: false,
      item: {
        fonte: 'open_library',
        externalId: 'OL12345W',
        tipo: 'livro',
        titulo: 'Duna',
        subtitulo: null,
        ano: null,
        capaUrl: null,
        totalSugerido: null,
        unidadeSugerida: 'paginas',
        criadorTexto: null,
        duracaoMinutos: null,
      },
    });
    mockCreateItemWithJourney.mockResolvedValueOnce({
      ok: true,
      itemId: 'item-ol',
      jornadaId: 'jornada-ol',
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <AdicionarScreen />
      </ThemeProvider>
    );

    await fireEvent.changeText(getByTestId('catalog-search-input'), 'Duna');
    await fireEvent.press(getByTestId('catalog-search-button'));

    await waitFor(() => {
      expect(getByTestId('catalog-result-open_library-OL12345W')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('catalog-result-open_library-OL12345W'));
    await waitFor(() => {
      expect(getByTestId('catalog-selected-badge')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('add-submit-button'));
    expect(mockCreateItemWithJourney).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          tipo: 'livro',
          titulo: 'Duna',
          total: 680,
          unidade: 'paginas',
          fonteExterna: 'open_library',
          externalId: 'OL12345W',
          capaExternaUrl: 'https://covers.openlibrary.org/b/id/100-L.jpg',
          criadorTexto: 'Frank Herbert',
          duracaoMinutos: null,
        }),
      })
    );
  });

  it('ignora detalhe atrasado ao trocar tipo e cancela debounce após busca explícita', async () => {
    jest.useFakeTimers();
    try {
      const detailResolverRef: { current: ((val: unknown) => void) | null } = {
        current: null,
      };
      mockSearchCatalog.mockResolvedValueOnce({
        ok: true,
        sourceStatus: 'ok',
        results: [
          {
            fonte: 'tmdb',
            externalId: '438631',
            tipo: 'filme',
            titulo: 'Duna',
            subtitulo: 'Dune',
            ano: 2021,
            capaUrl: 'https://image.tmdb.org/t/p/w500/duna.jpg',
            totalSugerido: null,
            unidadeSugerida: 'visto',
          },
        ],
      });
      mockFetchCatalogDetail.mockReturnValueOnce(
        new Promise((resolve) => {
          detailResolverRef.current = resolve;
        })
      );

      const { getByTestId, queryByTestId } = await render(
        <ThemeProvider initialPreference="light">
          <AdicionarScreen />
        </ThemeProvider>
      );

      await fireEvent.press(getByTestId('add-tipo-filme'));
      await fireEvent.changeText(getByTestId('catalog-search-input'), 'Duna');
      // Busca explícita antes de 450ms deve cancelar o debounce (sem 2ª chamada)
      await fireEvent.press(getByTestId('catalog-search-button'));

      await waitFor(() => {
        expect(getByTestId('catalog-result-tmdb-438631')).toBeTruthy();
      });

      jest.advanceTimersByTime(600);
      expect(mockSearchCatalog).toHaveBeenCalledTimes(1);

      // Inicia hidratação do filme e troca para Livro antes da resposta
      await fireEvent.press(getByTestId('catalog-result-tmdb-438631'));
      await fireEvent.press(getByTestId('add-tipo-livro'));

      detailResolverRef.current?.({
        ok: true,
        cached: false,
        item: {
          fonte: 'tmdb',
          externalId: '438631',
          tipo: 'filme',
          titulo: 'Duna',
          subtitulo: 'Dune',
          ano: 2021,
          capaUrl: 'https://image.tmdb.org/t/p/w500/duna.jpg',
          totalSugerido: null,
          unidadeSugerida: 'visto',
        },
      });

      await Promise.resolve();
      await Promise.resolve();
      expect(queryByTestId('catalog-selected-badge')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Tela Adicionar item — validação Zod, capa opcional e salvamento', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateItemWithJourney.mockReset();
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockReset();
  });

  it('valida título obrigatório com Zod e envia cadastro mínimo apenas com tipo, título e status', async () => {
    mockCreateItemWithJourney.mockResolvedValueOnce({
      ok: true,
      itemId: 'item-1',
      jornadaId: 'jornada-1',
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <AdicionarScreen />
      </ThemeProvider>
    );

    // Envio sem título dispara erro inline e não chama Supabase
    await fireEvent.press(getByTestId('add-submit-button'));
    expect(getByTestId('add-titulo-error')).toBeTruthy();
    expect(mockCreateItemWithJourney).not.toHaveBeenCalled();

    // Seleciona tipo Série, preenche título e escolhe status Quero consumir
    await fireEvent.press(getByTestId('add-tipo-serie'));
    await fireEvent.changeText(getByTestId('add-titulo-input'), 'Ruptura');
    await fireEvent.press(getByTestId('add-status-quero_consumir'));
    await fireEvent.press(getByTestId('add-submit-button'));

    expect(queryByTestId('add-titulo-error')).toBeNull();
    expect(mockCreateItemWithJourney).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-test-1',
        cover: null,
        payload: {
          tipo: 'serie',
          titulo: 'Ruptura',
          status: 'quero_consumir',
          total: null,
          unidade: null,
          inicio: null,
          inicioPrecisao: 'desconhecida',
          nota: null,
          privado: false,
          fonteExterna: null,
          externalId: null,
          capaExternaUrl: null,
          criadorTexto: null,
          duracaoMinutos: null,
        },
      })
    );
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/jornada/[id]',
        params: { id: 'jornada-1' },
      });
    });
  });

  it('valida capa acima de 2 MB e aceita capa PNG válida + seção recolhível de detalhes', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock)
      .mockResolvedValueOnce({
        canceled: false,
        assets: [
          {
            uri: 'file:///grande.png',
            mimeType: 'image/png',
            fileName: 'grande.png',
            fileSize: 3 * 1024 * 1024,
          },
        ],
      })
      .mockResolvedValueOnce({
        canceled: false,
        assets: [
          {
            uri: 'file:///capa-ok.png',
            mimeType: 'image/png',
            fileName: 'capa-ok.png',
            fileSize: 250_000,
          },
        ],
      });

    mockCreateItemWithJourney.mockResolvedValueOnce({
      ok: false,
      error: 'Não foi possível salvar o item. Verifique sua conexão e tente novamente.',
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <AdicionarScreen />
      </ThemeProvider>
    );

    // Arquivo > 2 MB mostra erro inline
    await fireEvent.press(getByTestId('add-cover-button'));
    expect(getByTestId('add-cover-error')).toBeTruthy();

    // Arquivo PNG válido limpa o erro e mostra botão de remover capa
    await fireEvent.press(getByTestId('add-cover-button'));
    expect(queryByTestId('add-cover-error')).toBeNull();
    expect(getByTestId('remove-cover-button')).toBeTruthy();

    // Expande detalhes opcionais e preenche total, data por mês, nota e privado
    await fireEvent.press(getByTestId('add-details-toggle'));
    expect(getByTestId('add-details-panel')).toBeTruthy();

    await fireEvent.changeText(getByTestId('add-titulo-input'), 'Duna');
    await fireEvent.changeText(getByTestId('add-total-input'), '680');
    await fireEvent.press(getByTestId('add-precisao-mes'));
    await fireEvent.changeText(getByTestId('add-inicio-mes-input'), '5');
    await fireEvent.changeText(getByTestId('add-inicio-ano-input'), '2026');
    await fireEvent.press(getByTestId('rating-star-5'));
    await fireEvent.press(getByTestId('rating-star-5')); // 5 -> 4,5
    await fireEvent.press(getByTestId('add-privado-switch'));
    await fireEvent.press(getByTestId('add-submit-button'));

    expect(mockCreateItemWithJourney).toHaveBeenCalledWith(
      expect.objectContaining({
        cover: expect.objectContaining({
          mimeType: 'image/png',
          extension: 'png',
        }),
        payload: expect.objectContaining({
          tipo: 'livro',
          titulo: 'Duna',
          total: 680,
          unidade: 'paginas',
          inicio: '2026-05-01',
          inicioPrecisao: 'mes',
          nota: 4.5,
          privado: true,
        }),
      })
    );
    await waitFor(() => {
      expect(getByTestId('add-error-banner')).toBeTruthy();
      expect(getByTestId('add-error-banner').props.accessibilityRole).toBeUndefined();
      expect(getByTestId('add-footer-error')).toBeTruthy();
      expect(getByTestId('add-footer-error').props.accessibilityRole).toBe('alert');
    });
  });

  it('rejeita arquivo sem MIME/extensão e preserva unidade escolhida mesmo após recolher Mais detalhes', async () => {
    (ImagePicker.launchImageLibraryAsync as jest.Mock).mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          uri: 'file:///tmp/arquivo-sem-extensao',
          mimeType: null,
          fileName: null,
          fileSize: 40_000,
        },
      ],
    });

    mockCreateItemWithJourney.mockResolvedValueOnce({
      ok: true,
      itemId: 'item-2',
      jornadaId: 'jornada-2',
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <AdicionarScreen />
      </ThemeProvider>
    );

    // Sem MIME nem extensão válida -> erro inline (não fabrica .jpg)
    await fireEvent.press(getByTestId('add-cover-button'));
    expect(getByTestId('add-cover-error')).toBeTruthy();

    // Abre Mais detalhes, escolhe % sem digitar total, recolhe o painel e salva
    await fireEvent.press(getByTestId('add-details-toggle'));
    await fireEvent.press(getByTestId('add-unidade-porcentagem'));
    await fireEvent.press(getByTestId('add-details-toggle')); // recolhe
    await fireEvent.changeText(
      getByTestId('add-titulo-input'),
      'Memórias Póstumas'
    );
    await fireEvent.press(getByTestId('add-submit-button'));

    expect(mockCreateItemWithJourney).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: expect.objectContaining({
          tipo: 'livro',
          titulo: 'Memórias Póstumas',
          total: null,
          unidade: 'porcentagem',
        }),
      })
    );
  });
});

describe('Tela Biblioteca — estados carregando, vazio, erro e filtros', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exibe estado carregando, trata erro com Tentar novamente e renderiza estado vazio com CTA', async () => {
    let resolvePending: (value: unknown) => void = () => undefined;
    mockFetchUserLibrary
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolvePending = resolve;
          })
      )
      .mockResolvedValueOnce({ ok: true, entries: [] });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <BibliotecaScreen />
      </ThemeProvider>
    );

    expect(getByTestId('library-loading-state')).toBeTruthy();

    // Simula erro de rede
    resolvePending({
      ok: false,
      entries: [],
      error: 'Falha temporária de conexão.',
    });

    await waitFor(() => {
      expect(getByTestId('library-error-state')).toBeTruthy();
    });

    // Tentar novamente carrega biblioteca vazia e exibe CTA Adicionar primeiro item
    await fireEvent.press(getByTestId('library-retry-button'));
    await waitFor(() => {
      expect(getByTestId('library-empty-state')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('library-empty-add-button'));
    expect(mockNavigate).toHaveBeenCalledWith('/(tabs)/adicionar');
  });

  it('exibe grade de capas 2:3 e aplica/limpa filtros por tipo, status, período e busca', async () => {
    mockFetchUserLibrary.mockResolvedValue({
      ok: true,
      entries: SAMPLE_ENTRIES,
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <BibliotecaScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('library-grid')).toBeTruthy();
    });
    expect(getByTestId('library-search-input-group').props.className).toContain(
      'trilou-input-group'
    );
    expect(getByTestId('library-card-j-livro')).toBeTruthy();
    expect(getByTestId('library-card-j-filme')).toBeTruthy();

    // Filtro por tipo: Livros
    await fireEvent.press(getByTestId('filter-tipo-livro'));
    expect(getByTestId('library-card-j-livro')).toBeTruthy();
    expect(queryByTestId('library-card-j-filme')).toBeNull();

    // Filtro por status: Concluído (com Livros ativo -> nenhum resultado)
    await fireEvent.press(getByTestId('filter-status-trigger'));
    await fireEvent.press(getByTestId('filter-status-option-concluido'));
    expect(getByTestId('library-filtered-empty-state')).toBeTruthy();

    // Limpar filtros restaura todos os itens
    await fireEvent.press(getByTestId('library-clear-filters-cta'));
    expect(getByTestId('library-card-j-livro')).toBeTruthy();
    expect(getByTestId('library-card-j-filme')).toBeTruthy();

    // Filtro por período: Ano passado (2025 -> apenas Cidade de Deus)
    await fireEvent.press(getByTestId('filter-periodo-trigger'));
    await fireEvent.press(getByTestId('filter-periodo-option-ano_passado'));
    expect(queryByTestId('library-card-j-livro')).toBeNull();
    expect(getByTestId('library-card-j-filme')).toBeTruthy();
  });
});
