import { Share } from 'react-native';

import {
  buildUserDataExport,
  deleteUserAccount,
  exportUserDataJson,
  mapDbTemaToThemePreference,
  mapThemePreferenceToDb,
  updateProfilePrivacy,
  updateProfileTheme,
} from '@/lib/account';

const mockUpdateEq = jest.fn();
const mockFunctionsInvoke = jest.fn();
const mockTableResponses: Record<string, { data: unknown; error: unknown }> = {};

const mockSupabaseClient = {
  from: jest.fn((table: string) => {
    const response = mockTableResponses[table] ?? { data: [], error: null };
    return {
      update: () => ({
        eq: (...args: unknown[]) => mockUpdateEq(...args),
      }),
      select: () => ({
        eq: () => ({
          maybeSingle: async () => response,
          order: async () => response,
          then: (resolve: (val: unknown) => void) =>
            Promise.resolve(response).then(resolve),
        }),
        or: async () => response,
        in: () => ({
          order: async () => response,
          then: (resolve: (val: unknown) => void) =>
            Promise.resolve(response).then(resolve),
        }),
      }),
    };
  }),
  functions: {
    invoke: (...args: unknown[]) => mockFunctionsInvoke(...args),
  },
};

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: () => mockSupabaseClient,
}));

describe('lib/account — privacidade, tema, exportação JSON e exclusão LGPD', () => {
  const shareSpy = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });

  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateEq.mockResolvedValue({ error: null });
    for (const key of Object.keys(mockTableResponses)) {
      delete mockTableResponses[key];
    }
  });

  afterAll(() => {
    shareSpy.mockRestore();
  });

  it('mapeia corretamente preferências de tema e persiste privacidade e tema em perfis', async () => {
    expect(mapThemePreferenceToDb('light')).toBe('claro');
    expect(mapThemePreferenceToDb('dark')).toBe('escuro');
    expect(mapThemePreferenceToDb('system')).toBe('sistema');
    expect(mapDbTemaToThemePreference('escuro')).toBe('dark');

    const privRes = await updateProfilePrivacy('user-1', true);
    expect(privRes).toEqual({ ok: true });
    expect(mockUpdateEq).toHaveBeenCalledWith('id', 'user-1');

    const themeRes = await updateProfileTheme('user-1', 'dark');
    expect(themeRes).toEqual({ ok: true });
  });

  it('monta payload JSON completo com todas as tabelas do usuário e exporta via Share/download', async () => {
    mockTableResponses.perfis = {
      data: {
        id: 'user-1',
        nome: 'Camila',
        username: 'camila',
        publico: false,
        bio: 'Leitora de fantasia e sci-fi.',
        avatar_preset: 'leitor',
        avatar_url: null,
      },
      error: null,
    };
    mockTableResponses.itens = {
      data: [
        {
          id: 'item-1',
          tipo: 'livro',
          titulo: 'Torto Arado',
          fonte_externa: 'google_books',
          external_id: 'gb-123',
          capa_externa_url: 'https://books.google.com/capa.jpg',
          criador_texto: 'Itamar Vieira Junior',
          duracao_minutos: null,
        },
      ],
      error: null,
    };
    mockTableResponses.jornadas = {
      data: [
        {
          id: 'jornada-1',
          item_id: 'item-1',
          status: 'em_andamento',
          numero_ciclo: 1,
        },
      ],
      error: null,
    };
    mockTableResponses.comentarios = {
      data: [{ jornada_id: 'jornada-1', texto: 'Ótimo livro.' }],
      error: null,
    };
    mockTableResponses.registros = {
      data: [{ id: 'reg-1', jornada_id: 'jornada-1', valor_atual: 100 }],
      error: null,
    };
    mockTableResponses.seguimentos = { data: [], error: null };
    mockTableResponses.bloqueios = { data: [], error: null };
    mockTableResponses.reacoes = { data: [], error: null };

    const built = await buildUserDataExport('user-1', 'camila@trilou.app');
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.payload.versao).toBe(1);
      expect(built.payload.conta).toEqual({
        id: 'user-1',
        email: 'camila@trilou.app',
      });
      expect(built.payload.itens).toHaveLength(1);
      expect(built.payload.jornadas).toEqual([
        expect.objectContaining({ id: 'jornada-1', numero_ciclo: 1 }),
      ]);
      expect(built.payload.comentarios).toHaveLength(1);
      expect(built.payload.registros).toHaveLength(1);
    }

    const exported = await exportUserDataJson('user-1', 'camila@trilou.app');
    expect(exported.ok).toBe(true);
    expect(exported.fileName).toMatch(/^trilou-dados-\d{4}-\d{2}-\d{2}\.json$/);
    expect(exported.json).toContain('Torto Arado');
    expect(exported.json).toContain('"numero_ciclo": 1');
    expect(exported.json).toContain('"fonte_externa": "google_books"');
    expect(exported.json).toContain('"external_id": "gb-123"');
    expect(exported.json).toContain(
      '"capa_externa_url": "https://books.google.com/capa.jpg"'
    );
    expect(exported.json).toContain('"criador_texto": "Itamar Vieira Junior"');
    expect(exported.json).toContain('"duracao_minutos": null');
    expect(exported.json).toContain('"bio": "Leitora de fantasia e sci-fi."');
    expect(exported.json).toContain('"avatar_preset": "leitor"');
    expect(exported.json).toContain('"avatar_url": null');
  });

  it('invoca a Edge Function excluir-conta na exclusão LGPD e extrai erro real de FunctionsHttpError (error.context)', async () => {
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: { ok: true },
      error: null,
    });
    expect(await deleteUserAccount()).toEqual({ ok: true });
    expect(mockFunctionsInvoke).toHaveBeenCalledWith('excluir-conta', {
      method: 'POST',
    });

    // Contrato real do @supabase/functions-js em respostas 4xx/5xx:
    // data === null e Response em error.context
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          clone: () => ({
            json: async () => ({ error: 'Sessão expirada.' }),
          }),
        },
      },
    });
    expect(await deleteUserAccount()).toEqual({
      ok: false,
      error: 'Sessão expirada.',
    });

    // Fallback seguro quando o corpo não é JSON
    mockFunctionsInvoke.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'FunctionsHttpError',
        message: 'Edge Function returned a non-2xx status code',
        context: {
          json: async () => {
            throw new SyntaxError('Unexpected token');
          },
        },
      },
    });
    expect(await deleteUserAccount()).toEqual({
      ok: false,
      error: 'Não foi possível excluir sua conta agora. Tente novamente.',
    });
  });
});
