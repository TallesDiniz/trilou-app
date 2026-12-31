import {
  createItemWithJourney,
  fetchUserLibrary,
  subscribeLibraryChanged,
  type SelectedCoverAsset,
} from '@/lib/library';
import type { ValidatedCreateItemPayload } from '@/lib/library-schemas';

const mockInsertItemSingle = jest.fn();
const mockUpdateItemEq = jest.fn();
const mockDeleteItemEq = jest.fn();
const mockInsertJornadaSingle = jest.fn();
const mockSelectJornadasOrder = jest.fn();
const mockStorageUpload = jest.fn();
const mockStorageRemove = jest.fn();
const mockStorageCreateSignedUrls = jest.fn();

const mockSupabaseClient = {
  from: jest.fn((table: string) => {
    if (table === 'itens') {
      return {
        insert: () => ({
          select: () => ({
            single: () => mockInsertItemSingle(),
          }),
        }),
        update: () => ({
          eq: (...args: unknown[]) => mockUpdateItemEq(...args),
        }),
        delete: () => ({
          eq: (...args: unknown[]) => mockDeleteItemEq(...args),
        }),
      };
    }

    if (table === 'jornadas') {
      return {
        insert: () => ({
          select: () => ({
            single: () => mockInsertJornadaSingle(),
          }),
        }),
        select: () => ({
          eq: () => ({
            order: () => mockSelectJornadasOrder(),
          }),
        }),
      };
    }

    throw new Error(`Tabela inesperada no mock: ${table}`);
  }),
  storage: {
    from: jest.fn(() => ({
      upload: (...args: unknown[]) => mockStorageUpload(...args),
      remove: (...args: unknown[]) => mockStorageRemove(...args),
      createSignedUrls: (...args: unknown[]) =>
        mockStorageCreateSignedUrls(...args),
    })),
  },
};

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: () => mockSupabaseClient,
}));

const BASE_PAYLOAD: ValidatedCreateItemPayload = {
  tipo: 'livro',
  titulo: 'Torto Arado',
  status: 'em_andamento',
  total: 264,
  unidade: 'paginas',
  inicio: '2026-03-01',
  inicioPrecisao: 'mes',
  nota: 4.5,
  privado: false,
  fonteExterna: null,
  externalId: null,
  capaExternaUrl: null,
  criadorTexto: null,
  duracaoMinutos: null,
};

const SAMPLE_COVER: SelectedCoverAsset = {
  uri: 'file:///tmp/capa.png',
  mimeType: 'image/png',
  extension: 'png',
  fileName: 'capa.png',
  fileSize: 1024,
};

describe('lib/library — rollback de createItemWithJourney e URLs assinadas em fetchUserLibrary', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer,
      blob: async () => new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/png' }),
    })) as unknown as typeof fetch;

    mockDeleteItemEq.mockResolvedValue({ error: null });
    mockStorageRemove.mockResolvedValue({ error: null });
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
  });

  it('cria item, sobe capa em {userId}/{itemId}.png, atualiza capa, cria jornada e notifica ouvintes', async () => {
    mockInsertItemSingle.mockResolvedValueOnce({
      data: { id: 'item-123' },
      error: null,
    });
    mockStorageUpload.mockResolvedValueOnce({ error: null });
    mockUpdateItemEq.mockResolvedValueOnce({ error: null });
    mockInsertJornadaSingle.mockResolvedValueOnce({
      data: { id: 'jornada-456' },
      error: null,
    });

    const listener = jest.fn();
    const unsubscribe = subscribeLibraryChanged(listener);

    try {
      const result = await createItemWithJourney({
        userId: 'user-1',
        payload: BASE_PAYLOAD,
        cover: SAMPLE_COVER,
      });

      expect(result).toEqual({
        ok: true,
        itemId: 'item-123',
        jornadaId: 'jornada-456',
      });
      expect(mockStorageUpload).toHaveBeenCalledWith(
        'user-1/item-123.png',
        expect.anything(),
        { contentType: 'image/png', upsert: true }
      );
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
  });

  it('faz rollback deletando item quando o upload da capa no bucket capas falha', async () => {
    mockInsertItemSingle.mockResolvedValueOnce({
      data: { id: 'item-err-up' },
      error: null,
    });
    mockStorageUpload.mockResolvedValueOnce({
      error: { message: 'Payload too large' },
    });

    const result = await createItemWithJourney({
      userId: 'user-1',
      payload: BASE_PAYLOAD,
      cover: SAMPLE_COVER,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('2 MB');
    expect(mockDeleteItemEq).toHaveBeenCalledWith('id', 'item-err-up');
    expect(mockStorageRemove).not.toHaveBeenCalled();
  });

  it('faz rollback removendo capa do Storage e deletando item quando update de itens.capa falha', async () => {
    mockInsertItemSingle.mockResolvedValueOnce({
      data: { id: 'item-err-capa' },
      error: null,
    });
    mockStorageUpload.mockResolvedValueOnce({ error: null });
    mockUpdateItemEq.mockResolvedValueOnce({
      error: { message: 'Failed to fetch' },
    });

    const result = await createItemWithJourney({
      userId: 'user-1',
      payload: BASE_PAYLOAD,
      cover: SAMPLE_COVER,
    });

    expect(result.ok).toBe(false);
    expect(mockStorageRemove).toHaveBeenCalledWith(['user-1/item-err-capa.png']);
    expect(mockDeleteItemEq).toHaveBeenCalledWith('id', 'item-err-capa');
  });

  it('faz rollback removendo capa e deletando item quando o insert em jornadas falha', async () => {
    mockInsertItemSingle.mockResolvedValueOnce({
      data: { id: 'item-err-j' },
      error: null,
    });
    mockStorageUpload.mockResolvedValueOnce({ error: null });
    mockUpdateItemEq.mockResolvedValueOnce({ error: null });
    mockInsertJornadaSingle.mockResolvedValueOnce({
      data: null,
      error: { code: '42501', message: 'row-level security policy violated' },
    });

    const result = await createItemWithJourney({
      userId: 'user-1',
      payload: BASE_PAYLOAD,
      cover: SAMPLE_COVER,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toContain('Sem permissão');
    expect(mockStorageRemove).toHaveBeenCalledWith(['user-1/item-err-j.png']);
    expect(mockDeleteItemEq).toHaveBeenCalledWith('id', 'item-err-j');
  });

  it('mapeia URLs assinadas em lote em fetchUserLibrary e preserva itens sem capa', async () => {
    mockSelectJornadasOrder.mockResolvedValueOnce({
      data: [
        {
          id: 'j1',
          item_id: 'i1',
          status: 'em_andamento',
          nota: null,
          privado: false,
          inicio: '2026-03-01',
          inicio_precisao: 'mes',
          fim: null,
          fim_precisao: 'desconhecida',
          created_at: '2026-03-01T12:00:00Z',
          updated_at: '2026-03-01T12:00:00Z',
          item: {
            id: 'i1',
            tipo: 'livro',
            titulo: 'Torto Arado',
            capa: 'user-1/i1.jpg',
            total: 264,
            unidade: 'paginas',
          },
        },
        {
          id: 'j2',
          item_id: 'i2',
          status: 'concluido',
          nota: 5,
          privado: true,
          inicio: null,
          inicio_precisao: 'desconhecida',
          fim: null,
          fim_precisao: 'desconhecida',
          created_at: '2026-03-02T12:00:00Z',
          updated_at: '2026-03-02T12:00:00Z',
          item: {
            id: 'i2',
            tipo: 'filme',
            titulo: 'Cidade de Deus',
            capa: null,
            total: null,
            unidade: null,
          },
        },
      ],
      error: null,
    });

    mockStorageCreateSignedUrls.mockResolvedValueOnce({
      data: [
        {
          path: 'user-1/i1.jpg',
          signedUrl: 'https://trilou.supabase.co/storage/v1/object/sign/capas/user-1/i1.jpg?token=abc',
        },
      ],
      error: null,
    });

    const result = await fetchUserLibrary('user-1');

    expect(result.ok).toBe(true);
    expect(mockStorageCreateSignedUrls).toHaveBeenCalledWith(
      ['user-1/i1.jpg'],
      3600
    );
    expect(result.entries).toHaveLength(2);
    expect(result.entries[0]?.coverUrl).toContain('/object/sign/capas/user-1/i1.jpg');
    expect(result.entries[1]?.coverUrl).toBeNull();
  });
});
