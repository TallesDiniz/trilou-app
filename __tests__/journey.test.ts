import {
  addProgressRecord,
  fetchJourneyDetail,
  startReconsumeJourney,
} from '@/lib/journey';
import type { JourneyDetail, ValidatedProgressRecord } from '@/lib/journey-schemas';

const mockInsert = jest.fn();
const mockUpdate = jest.fn();
const mockUpdateEq = jest.fn();
const mockSelectSingle = jest.fn();
const mockSelectMaybeSingle = jest.fn();
const mockCiclosOrder = jest.fn();
const mockRegistrosOrder = jest.fn();

const mockSupabaseClient = {
  from: jest.fn((table: string) => {
    if (table === 'registros') {
      return {
        insert: (...args: unknown[]) => mockInsert(...args),
        select: () => ({
          eq: () => ({
            order: () => ({
              order: () => mockRegistrosOrder(),
            }),
          }),
        }),
      };
    }
    if (table === 'comentarios') {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: null, error: null }),
          }),
        }),
      };
    }
    if (table === 'jornadas') {
      return {
        insert: (payload: unknown) => {
          mockInsert(payload);
          return {
            select: () => ({
              single: () => mockSelectSingle(),
            }),
          };
        },
        update: (payload: unknown) => {
          mockUpdate(payload);
          return {
            eq: (...args: unknown[]) => mockUpdateEq(...args),
          };
        },
        select: (cols: string) => ({
          eq: () => ({
            eq: () =>
              cols.includes('item:itens')
                ? { maybeSingle: () => mockSelectMaybeSingle() }
                : {
                    order: () => ({
                      order: () => mockCiclosOrder(),
                    }),
                  },
          }),
        }),
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  }),
};

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: () => mockSupabaseClient,
}));

const BASE_MOVIE_DETAIL: JourneyDetail = {
  jornadaId: '11111111-1111-1111-1111-111111111111',
  itemId: '22222222-2222-2222-2222-222222222222',
  tipo: 'filme',
  titulo: 'Ainda Estou Aqui',
  capaPath: null,
  coverUrl: null,
  total: null,
  unidade: 'visto',
  status: 'quero_consumir',
  nota: null,
  numeroCiclo: 1,
  ciclos: [
    {
      jornadaId: '11111111-1111-1111-1111-111111111111',
      numeroCiclo: 1,
      status: 'quero_consumir',
      nota: null,
      inicio: null,
      inicioPrecisao: 'desconhecida',
      fim: null,
      fimPrecisao: 'desconhecida',
    },
  ],
  privado: false,
  comentarioPublico: true,
  inicio: null,
  inicioPrecisao: 'desconhecida',
  fim: null,
  fimPrecisao: 'desconhecida',
  comentarioTexto: '',
  registros: [],
  createdAt: '2026-12-01T12:00:00Z',
  updatedAt: '2026-12-01T12:00:00Z',
};

describe('lib/journey — addProgressRecord (data de fim em filmes e propagação de erro)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
    mockUpdateEq.mockResolvedValue({ error: null });
  });

  it('usa a data validada do registro (dateIso) como fim ao concluir filme com data passada', async () => {
    const record: ValidatedProgressRecord = {
      data: '2026-12-10T15:00:00.000Z',
      dateIso: '2026-12-10',
      valorAtual: 1,
      avanco: 1,
      temporada: null,
      episodio: null,
    };

    const res = await addProgressRecord({
      detail: BASE_MOVIE_DETAIL,
      record,
    });

    expect(res).toEqual({ ok: true });
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'concluido',
        fim: '2026-12-10',
        fim_precisao: 'dia',
      })
    );
    expect(mockUpdateEq).toHaveBeenCalledWith(
      'id',
      BASE_MOVIE_DETAIL.jornadaId
    );
  });

  it('propaga erro quando a atualização da jornada falha após inserir o registro', async () => {
    mockUpdateEq.mockResolvedValueOnce({
      error: { message: 'Failed to fetch' },
    });

    const record: ValidatedProgressRecord = {
      data: '2026-12-10T15:00:00.000Z',
      dateIso: '2026-12-10',
      valorAtual: 1,
      avanco: 1,
      temporada: null,
      episodio: null,
    };

    const res = await addProgressRecord({
      detail: BASE_MOVIE_DETAIL,
      record,
    });

    expect(res.ok).toBe(false);
    expect(res.error).toBeTruthy();
  });
});

describe('lib/journey — fetchJourneyDetail (ciclos) e startReconsumeJourney', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRegistrosOrder.mockResolvedValue({ data: [], error: null });
  });

  it('retorna numeroCiclo e lista de ciclos irmãs em fetchJourneyDetail', async () => {
    mockSelectMaybeSingle.mockResolvedValueOnce({
      data: {
        id: '11111111-1111-1111-1111-111111111111',
        usuario_id: 'user-1',
        item_id: '22222222-2222-2222-2222-222222222222',
        status: 'concluido',
        nota: 5,
        numero_ciclo: 1,
        privado: false,
        comentario_publico: true,
        inicio: '2025-01-01',
        inicio_precisao: 'ano',
        fim: '2025-06-10',
        fim_precisao: 'dia',
        created_at: '2025-01-01T00:00:00Z',
        updated_at: '2025-06-10T00:00:00Z',
        item: {
          id: '22222222-2222-2222-2222-222222222222',
          tipo: 'livro',
          titulo: 'Duna',
          capa: null,
          total: 680,
          unidade: 'paginas',
        },
      },
      error: null,
    });
    mockCiclosOrder.mockResolvedValueOnce({
      data: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          numero_ciclo: 1,
          status: 'concluido',
          nota: 5,
          inicio: '2025-01-01',
          inicio_precisao: 'ano',
          fim: '2025-06-10',
          fim_precisao: 'dia',
          created_at: '2025-01-01T00:00:00Z',
        },
        {
          id: '33333333-3333-3333-3333-333333333333',
          numero_ciclo: 2,
          status: 'em_andamento',
          nota: null,
          inicio: '2026-12-28',
          inicio_precisao: 'dia',
          fim: null,
          fim_precisao: 'desconhecida',
          created_at: '2026-12-28T00:00:00Z',
        },
      ],
      error: null,
    });

    const res = await fetchJourneyDetail(
      'user-1',
      '11111111-1111-1111-1111-111111111111'
    );

    expect(res.ok).toBe(true);
    expect(res.detail?.numeroCiclo).toBe(1);
    expect(res.detail?.ciclos).toHaveLength(2);
    expect(res.detail?.ciclos[1]?.numeroCiclo).toBe(2);
  });

  it('startReconsumeJourney cria novo ciclo em_andamento com numero_ciclo incrementado e trata erro', async () => {
    mockSelectSingle.mockResolvedValueOnce({
      data: { id: '33333333-3333-3333-3333-333333333333', numero_ciclo: 2 },
      error: null,
    });

    const okRes = await startReconsumeJourney({
      userId: 'user-1',
      detail: {
        ...BASE_MOVIE_DETAIL,
        status: 'concluido',
      },
    });

    expect(okRes).toEqual({
      ok: true,
      jornadaId: '33333333-3333-3333-3333-333333333333',
      numeroCiclo: 2,
    });
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        usuario_id: 'user-1',
        item_id: BASE_MOVIE_DETAIL.itemId,
        status: 'em_andamento',
        numero_ciclo: 2,
        privado: BASE_MOVIE_DETAIL.privado,
        comentario_publico: BASE_MOVIE_DETAIL.comentarioPublico,
        inicio_precisao: 'dia',
      })
    );

    mockSelectSingle.mockResolvedValueOnce({
      data: null,
      error: { message: 'Failed to fetch' },
    });
    const errRes = await startReconsumeJourney({
      userId: 'user-1',
      detail: { ...BASE_MOVIE_DETAIL, status: 'concluido' },
    });
    expect(errRes.ok).toBe(false);
    expect(errRes.error).toBeTruthy();
  });
});
