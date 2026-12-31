import {
  catalogItemSchema,
  formatDurationMinutesPtBr,
  getCreatorFieldMeta,
  isAllowedExternalCoverUrl,
  isHttpsExternalCoverUrl,
  resolveItemCoverUrl,
} from '@/lib/catalog-schemas';
import { fetchCatalogDetail, searchCatalog } from '@/lib/catalog';
import { createItemFormSchema } from '@/lib/library-schemas';

const mockInvoke = jest.fn();

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: () => ({
    functions: {
      invoke: (...args: unknown[]) => mockInvoke(...args),
    },
  }),
}));

describe('lib/catalog — schemas, allowlist HTTPS, prioridade de capa e Edge Function', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('valida allowlist de hosts HTTPS e prioridade da capa própria sobre capa externa', () => {
    expect(isAllowedExternalCoverUrl('https://image.tmdb.org/t/p/w500/abc.jpg')).toBe(true);
    expect(isAllowedExternalCoverUrl('https://covers.openlibrary.org/b/id/123-L.jpg')).toBe(true);
    expect(isAllowedExternalCoverUrl('https://media.rawg.io/media/games/xyz.jpg')).toBe(true);
    expect(isAllowedExternalCoverUrl('http://image.tmdb.org/t/p/w500/abc.jpg')).toBe(false);
    expect(isAllowedExternalCoverUrl('https://evil.example.com/cover.jpg')).toBe(false);

    expect(isHttpsExternalCoverUrl('https://image.tmdb.org/t/p/w500/abc.jpg')).toBe(true);
    expect(isHttpsExternalCoverUrl('http://image.tmdb.org/t/p/w500/abc.jpg')).toBe(false);

    // Capa própria (URL assinada) tem prioridade sobre capa externa
    expect(
      resolveItemCoverUrl(
        'https://supabase.co/storage/signed/own.jpg',
        'https://image.tmdb.org/t/p/w500/ext.jpg'
      )
    ).toBe('https://supabase.co/storage/signed/own.jpg');

    // Sem capa própria, usa capa externa HTTPS válida
    expect(
      resolveItemCoverUrl(null, 'https://image.tmdb.org/t/p/w500/ext.jpg')
    ).toBe('https://image.tmdb.org/t/p/w500/ext.jpg');

    // Ignora capa externa não-HTTPS ou host fora da allowlist
    expect(
      resolveItemCoverUrl(null, 'http://image.tmdb.org/t/p/w500/ext.jpg')
    ).toBeNull();
    expect(
      resolveItemCoverUrl(null, 'https://evil.example.com/tracker.jpg')
    ).toBeNull();
  });

  it('sanitiza capaUrl fora da allowlist no catalogItemSchema', () => {
    const parsed = catalogItemSchema.parse({
      fonte: 'tmdb',
      externalId: '438631',
      tipo: 'filme',
      titulo: 'Duna',
      ano: 2021,
      capaUrl: 'https://host-nao-permitido.example/poster.jpg',
      unidadeSugerida: 'visto',
    });

    expect(parsed.capaUrl).toBeNull();
  });

  it('valida coerência de fonteExterna, externalId e capaExternaUrl no createItemFormSchema', () => {
    const badHttp = createItemFormSchema.safeParse({
      tipo: 'filme',
      titulo: 'Duna',
      status: 'quero_consumir',
      fonteExterna: 'tmdb',
      externalId: '438631',
      capaExternaUrl: 'http://image.tmdb.org/t/p/w500/duna.jpg',
    });
    expect(badHttp.success).toBe(false);

    const badHost = createItemFormSchema.safeParse({
      tipo: 'filme',
      titulo: 'Duna',
      status: 'quero_consumir',
      fonteExterna: 'tmdb',
      externalId: '438631',
      capaExternaUrl: 'https://evil.example.com/duna.jpg',
    });
    expect(badHost.success).toBe(false);

    const orphanCover = createItemFormSchema.safeParse({
      tipo: 'filme',
      titulo: 'Duna',
      status: 'quero_consumir',
      capaExternaUrl: 'https://image.tmdb.org/t/p/w500/duna.jpg',
    });
    expect(orphanCover.success).toBe(false);

    const missingPair = createItemFormSchema.safeParse({
      tipo: 'filme',
      titulo: 'Duna',
      status: 'quero_consumir',
      fonteExterna: 'tmdb',
    });
    expect(missingPair.success).toBe(false);

    const valid = createItemFormSchema.safeParse({
      tipo: 'filme',
      titulo: 'Duna',
      status: 'quero_consumir',
      fonteExterna: 'tmdb',
      externalId: '438631',
      capaExternaUrl: 'https://image.tmdb.org/t/p/w500/duna.jpg',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.fonteExterna).toBe('tmdb');
      expect(valid.data.externalId).toBe('438631');
      expect(valid.data.capaExternaUrl).toBe('https://image.tmdb.org/t/p/w500/duna.jpg');
    }
  });

  it('retorna erro de tamanho mínimo sem invocar Edge Function', async () => {
    const res = await searchCatalog('livro', 'a');
    expect(res.ok).toBe(false);
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  it('trata resposta ok, missing_key e erro na busca e detalhe do catálogo', async () => {
    mockInvoke.mockResolvedValueOnce({
      data: {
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
      },
      error: null,
    });

    const okRes = await searchCatalog('filme', 'Duna');
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.results).toHaveLength(1);
      expect(okRes.results[0]?.titulo).toBe('Duna');
    }

    mockInvoke.mockResolvedValueOnce({
      data: {
        ok: true,
        sourceStatus: 'missing_key',
        results: [],
        message: 'Busca automática ainda não configurada.',
      },
      error: null,
    });

    const missingKeyRes = await searchCatalog('jogo', 'Hollow Knight');
    expect(missingKeyRes).toEqual({
      ok: true,
      sourceStatus: 'missing_key',
      results: [],
      message: 'Busca automática ainda não configurada.',
    });

    mockInvoke.mockResolvedValueOnce({
      data: {
        ok: true,
        cached: true,
        item: {
          fonte: 'rawg',
          externalId: '9767',
          tipo: 'jogo',
          titulo: 'Hollow Knight',
          subtitulo: 'Action, Indie',
          ano: 2017,
          capaUrl: 'https://media.rawg.io/media/games/hk.jpg',
          totalSugerido: 32,
          unidadeSugerida: 'horas',
        },
      },
      error: null,
    });

    const detailRes = await fetchCatalogDetail({
      fonte: 'rawg',
      externalId: '9767',
      tipo: 'jogo',
    });
    expect(detailRes.ok).toBe(true);
    if (detailRes.ok) {
      expect(detailRes.cached).toBe(true);
      expect(detailRes.item.totalSugerido).toBe(32);
    }

    mockInvoke.mockResolvedValueOnce({
      data: null,
      error: new Error('network error'),
    });
    const errRes = await searchCatalog('livro', 'Duna');
    expect(errRes.ok).toBe(false);
  });

  it('formata duração e rótulos de criador por tipo e valida criadorTexto/duracaoMinutos (Onda 3.1)', () => {
    expect(getCreatorFieldMeta('livro')?.label).toBe('Autor');
    expect(getCreatorFieldMeta('filme')?.label).toBe('Diretor');
    expect(getCreatorFieldMeta('serie')?.label).toBe('Diretor / Produtor');
    expect(getCreatorFieldMeta('jogo')).toBeNull();

    expect(formatDurationMinutesPtBr(155, 'filme')).toBe('2h 35min');
    expect(formatDurationMinutesPtBr(120, 'filme')).toBe('2h');
    expect(formatDurationMinutesPtBr(45, 'filme')).toBe('45min');
    expect(formatDurationMinutesPtBr(50, 'serie')).toBe('~50min/ep.');
    expect(formatDurationMinutesPtBr(0, 'filme')).toBeNull();
    expect(formatDurationMinutesPtBr(null, 'filme')).toBeNull();

    const parsed = catalogItemSchema.parse({
      fonte: 'tmdb',
      externalId: '438631',
      tipo: 'filme',
      titulo: 'Duna',
      unidadeSugerida: 'visto',
      criadorTexto: '  Denis Villeneuve  ',
      duracaoMinutos: 155,
    });
    expect(parsed.criadorTexto).toBe('Denis Villeneuve');
    expect(parsed.duracaoMinutos).toBe(155);

    const formBadDur = createItemFormSchema.safeParse({
      tipo: 'filme',
      titulo: 'Duna',
      status: 'quero_consumir',
      duracaoMinutosText: '0',
    });
    expect(formBadDur.success).toBe(false);

    const formOk = createItemFormSchema.safeParse({
      tipo: 'filme',
      titulo: 'Duna',
      status: 'concluido',
      criadorTexto: 'Denis Villeneuve',
      duracaoMinutosText: '155',
    });
    expect(formOk.success).toBe(true);
    if (formOk.success) {
      expect(formOk.data.criadorTexto).toBe('Denis Villeneuve');
      expect(formOk.data.duracaoMinutos).toBe(155);
    }
  });
});
