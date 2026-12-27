import { addProgressRecord } from '@/lib/journey';
import type { JourneyDetail, ValidatedProgressRecord } from '@/lib/journey-schemas';

const mockInsert = jest.fn();
const mockUpdate = jest.fn();
const mockUpdateEq = jest.fn();

const mockSupabaseClient = {
  from: jest.fn((table: string) => {
    if (table === 'registros') {
      return {
        insert: (...args: unknown[]) => mockInsert(...args),
      };
    }
    if (table === 'jornadas') {
      return {
        update: (payload: unknown) => {
          mockUpdate(payload);
          return {
            eq: (...args: unknown[]) => mockUpdateEq(...args),
          };
        },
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
