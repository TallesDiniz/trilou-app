import {
  acceptFollowRequest,
  fetchFriendProfileByUsername,
  fetchFriendsActivityFeed,
  fetchPendingFollowRequestsCount,
  searchSocialProfiles,
  toggleReaction,
} from '@/lib/social';

const mockFrom = jest.fn();
const mockCreateSignedUrls = jest.fn();

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: () => ({
    from: (...args: unknown[]) => mockFrom(...args),
    storage: {
      from: () => ({
        createSignedUrls: (...args: unknown[]) => mockCreateSignedUrls(...args),
      }),
    },
  }),
}));

describe('lib/social — tratamento de erros, sanitização, confirmação e deduplicação', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateSignedUrls.mockResolvedValue({ data: [], error: null });
  });

  it('não dispara consulta no banco para busca composta apenas por curingas (*)', async () => {
    const res = await searchSocialProfiles('user-me', '**');
    expect(res).toEqual({ ok: true, results: [] });
    expect(mockFrom).not.toHaveBeenCalled();

    const resOneChar = await searchSocialProfiles('user-me', '*a');
    expect(resOneChar).toEqual({ ok: true, results: [] });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('propaga erro quando a consulta de seguimentos falha em searchSocialProfiles', async () => {
    let seguimentosCall = 0;
    mockFrom.mockImplementation((table: string) => {
      if (table === 'perfis') {
        return {
          select: () => ({
            neq: () => ({
              or: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: 'u-2',
                        nome: 'Ana Silva',
                        username: 'anasilva',
                        publico: true,
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'seguimentos') {
        seguimentosCall += 1;
        if (seguimentosCall === 1) {
          return {
            select: () => ({
              eq: () => ({
                in: async () => ({
                  data: null,
                  error: { message: 'failed to fetch' },
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                in: async () => ({ data: [], error: null }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const res = await searchSocialProfiles('user-me', 'ana');
    expect(res.ok).toBe(false);
    expect(res.results).toEqual([]);
    expect(res.error).toBeTruthy();
  });

  it('retorna erro em acceptFollowRequest quando nenhuma linha pendente foi atualizada', async () => {
    mockFrom.mockReturnValue({
      update: () => ({
        eq: () => ({
          eq: () => ({
            eq: () => ({
              select: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
        }),
      }),
    });

    const res = await acceptFollowRequest('user-me', 'u-cancelou');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('não está mais pendente');
  });

  it('anexa comentário público apenas ao registro mais recente de cada jornada e propaga erro em registros', async () => {
    const setupFriendMocks = (registrosError: { message: string } | null) => {
      let seguimentosCall = 0;
      mockFrom.mockImplementation((table: string) => {
        if (table === 'perfis') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: 'u-amigo',
                    nome: 'Lucas Mendes',
                    username: 'lucasmendes',
                    publico: true,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'seguimentos') {
          seguimentosCall += 1;
          if (seguimentosCall === 1) {
            return {
              select: () => ({
                eq: () => ({
                  eq: () => ({
                    maybeSingle: async () => ({
                      data: { estado: 'aceito' },
                      error: null,
                    }),
                  }),
                }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: null,
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'jornadas') {
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: 'j-1',
                        status: 'em_andamento',
                        nota: 4.5,
                        updated_at: '2026-12-27T12:00:00Z',
                        item: {
                          id: 'i-1',
                          tipo: 'livro',
                          titulo: 'Torto Arado',
                          capa: null,
                          total: 264,
                          unidade: 'paginas',
                        },
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'registros') {
          return {
            select: () => ({
              in: () => ({
                order: () => ({
                  order: () => ({
                    limit: async () =>
                      registrosError
                        ? { data: null, error: registrosError }
                        : {
                            data: [
                              {
                                id: 'r-novo',
                                jornada_id: 'j-1',
                                data: '2026-12-27T12:00:00Z',
                                valor_atual: 182,
                                avanco: 34,
                                temporada: null,
                                episodio: null,
                                created_at: '2026-12-27T12:00:00Z',
                              },
                              {
                                id: 'r-antigo',
                                jornada_id: 'j-1',
                                data: '2026-12-26T12:00:00Z',
                                valor_atual: 148,
                                avanco: 48,
                                temporada: null,
                                episodio: null,
                                created_at: '2026-12-26T12:00:00Z',
                              },
                            ],
                            error: null,
                          },
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'comentarios') {
          return {
            select: () => ({
              in: async () => ({
                data: [
                  {
                    jornada_id: 'j-1',
                    texto: 'Comentário único da jornada.',
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        if (table === 'reacoes') {
          return {
            select: () => ({
              in: async () => ({
                data: [
                  {
                    registro_id: 'r-novo',
                    usuario_id: 'user-me',
                    tipo: 'curtir',
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      });
    };

    setupFriendMocks(null);
    const okRes = await fetchFriendProfileByUsername('user-me', 'lucasmendes');
    expect(okRes.ok).toBe(true);
    expect(okRes.detail?.recentActivities).toHaveLength(2);
    expect(okRes.detail?.recentActivities[0]?.comentarioTexto).toBe(
      'Comentário único da jornada.'
    );
    expect(okRes.detail?.recentActivities[0]?.reactions).toEqual({
      counts: { curtir: 1, aplaudir: 0, surpresa: 0, fogo: 0 },
      myReaction: 'curtir',
    });
    expect(okRes.detail?.recentActivities[1]?.comentarioTexto).toBeNull();

    setupFriendMocks({ message: 'network error' });
    const errRes = await fetchFriendProfileByUsername('user-me', 'lucasmendes');
    expect(errRes.ok).toBe(false);
    expect(errRes.detail).toBeNull();
  });

  it('retorna feed vazio sem consultas extras quando não há seguimentos aceitos', async () => {
    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          eq: async () => ({ data: [], error: null }),
        }),
      }),
    });

    const res = await fetchFriendsActivityFeed('user-me');
    expect(res).toEqual({
      ok: true,
      items: [],
      hasAcceptedFollowings: false,
    });
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it('monta feed de amigos com deduplicação de comentário, agregação de reações e propaga erro em reações', async () => {
    const setupFeedMocks = (reacoesError: { message: string } | null) => {
      mockFrom.mockImplementation((table: string) => {
        if (table === 'seguimentos') {
          return {
            select: () => ({
              eq: () => ({
                eq: async () => ({
                  data: [{ seguido_id: 'u-lucas' }],
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'perfis') {
          return {
            select: () => ({
              in: async () => ({
                data: [
                  {
                    id: 'u-lucas',
                    nome: 'Lucas Mendes',
                    username: 'lucasmendes',
                    publico: true,
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        if (table === 'jornadas') {
          return {
            select: () => ({
              in: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: 'j-1',
                        usuario_id: 'u-lucas',
                        status: 'em_andamento',
                        nota: 4.5,
                        updated_at: '2026-12-27T12:00:00Z',
                        item: {
                          id: 'i-1',
                          tipo: 'livro',
                          titulo: 'Torto Arado',
                          capa: null,
                          total: 264,
                          unidade: 'paginas',
                        },
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'registros') {
          return {
            select: () => ({
              in: () => ({
                order: () => ({
                  order: () => ({
                    limit: async () => ({
                      data: [
                        {
                          id: 'r-2',
                          jornada_id: 'j-1',
                          data: '2026-12-27T12:00:00Z',
                          valor_atual: 182,
                          avanco: 34,
                          temporada: null,
                          episodio: null,
                          created_at: '2026-12-27T12:00:00Z',
                        },
                        {
                          id: 'r-1',
                          jornada_id: 'j-1',
                          data: '2026-12-26T12:00:00Z',
                          valor_atual: 148,
                          avanco: 20,
                          temporada: null,
                          episodio: null,
                          created_at: '2026-12-26T12:00:00Z',
                        },
                      ],
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'comentarios') {
          return {
            select: () => ({
              in: async () => ({
                data: [{ jornada_id: 'j-1', texto: 'Leitura excelente!' }],
                error: null,
              }),
            }),
          };
        }
        if (table === 'reacoes') {
          return {
            select: () => ({
              in: async () =>
                reacoesError
                  ? { data: null, error: reacoesError }
                  : {
                      data: [
                        {
                          registro_id: 'r-2',
                          usuario_id: 'user-me',
                          tipo: 'fogo',
                        },
                        {
                          registro_id: 'r-2',
                          usuario_id: 'u-bia',
                          tipo: 'curtir',
                        },
                      ],
                      error: null,
                    },
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      });
    };

    setupFeedMocks(null);
    const res = await fetchFriendsActivityFeed('user-me');
    expect(res.ok).toBe(true);
    expect(res.hasAcceptedFollowings).toBe(true);
    expect(res.items).toHaveLength(2);
    expect(res.items[0]?.author.username).toBe('lucasmendes');
    expect(res.items[0]?.comentarioTexto).toBe('Leitura excelente!');
    expect(res.items[1]?.comentarioTexto).toBeNull();
    expect(res.items[0]?.reactions).toEqual({
      counts: { curtir: 1, aplaudir: 0, surpresa: 0, fogo: 1 },
      myReaction: 'fogo',
    });

    setupFeedMocks({ message: 'network error' });
    const errRes = await fetchFriendsActivityFeed('user-me');
    expect(errRes.ok).toBe(false);
    expect(errRes.items).toEqual([]);
  });

  it('alterna reação via upsert ao escolher/trocar e delete ao desmarcar', async () => {
    const mockUpsert = jest.fn(async () => ({ error: null }));
    const mockDeleteEq2 = jest.fn(async () => ({ error: null }));
    const mockDeleteEq1 = jest.fn(() => ({ eq: mockDeleteEq2 }));
    const mockDelete = jest.fn(() => ({ eq: mockDeleteEq1 }));

    mockFrom.mockReturnValue({
      upsert: mockUpsert,
      delete: mockDelete,
    });

    const added = await toggleReaction('user-me', 'r-1', 'curtir', null);
    expect(added).toEqual({ ok: true, nextReaction: 'curtir' });
    expect(mockUpsert).toHaveBeenCalledWith(
      { usuario_id: 'user-me', registro_id: 'r-1', tipo: 'curtir' },
      { onConflict: 'usuario_id,registro_id' }
    );

    const switched = await toggleReaction('user-me', 'r-1', 'fogo', 'curtir');
    expect(switched).toEqual({ ok: true, nextReaction: 'fogo' });
    expect(mockUpsert).toHaveBeenLastCalledWith(
      { usuario_id: 'user-me', registro_id: 'r-1', tipo: 'fogo' },
      { onConflict: 'usuario_id,registro_id' }
    );

    const removed = await toggleReaction('user-me', 'r-1', 'fogo', 'fogo');
    expect(removed).toEqual({ ok: true, nextReaction: null });
    expect(mockDelete).toHaveBeenCalled();
    expect(mockDeleteEq1).toHaveBeenCalledWith('usuario_id', 'user-me');
    expect(mockDeleteEq2).toHaveBeenCalledWith('registro_id', 'r-1');
  });

  it('consulta contagem leve de solicitações pendentes com head: true', async () => {
    const mockSelect = jest.fn(() => ({
      eq: () => ({
        eq: async () => ({ count: 3, error: null }),
      }),
    }));
    mockFrom.mockReturnValueOnce({ select: mockSelect });

    const res = await fetchPendingFollowRequestsCount('user-me');
    expect(res).toEqual({ ok: true, count: 3 });
    expect(mockSelect).toHaveBeenCalledWith('seguidor_id', {
      count: 'exact',
      head: true,
    });
  });

  it('inclui eventos derivados de jornadas concluídas/avaliadas sem registros e pagina com hasMore', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'seguimentos') {
        return {
          select: () => ({
            eq: () => ({
              eq: async () => ({
                data: [{ seguido_id: 'u-lucas' }],
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'perfis') {
        return {
          select: () => ({
            in: async () => ({
              data: [
                {
                  id: 'u-lucas',
                  nome: 'Lucas Mendes',
                  username: 'lucasmendes',
                  publico: true,
                  bio: null,
                  avatar_preset: null,
                  avatar_url: null,
                },
              ],
              error: null,
            }),
          }),
        };
      }
      if (table === 'jornadas') {
        return {
          select: () => ({
            in: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: 'j-1',
                      usuario_id: 'u-lucas',
                      status: 'concluido',
                      nota: 5,
                      updated_at: '2026-12-30T12:00:00Z',
                      item: {
                        id: 'i-1',
                        tipo: 'filme',
                        titulo: 'Interestelar',
                        capa: null,
                        total: null,
                        unidade: 'visto',
                      },
                    },
                    {
                      id: 'j-2',
                      usuario_id: 'u-lucas',
                      status: 'concluido',
                      nota: 4.5,
                      updated_at: '2026-12-29T12:00:00Z',
                      item: {
                        id: 'i-2',
                        tipo: 'livro',
                        titulo: 'Duna',
                        capa: null,
                        total: 680,
                        unidade: 'paginas',
                      },
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'registros') {
        return {
          select: () => ({
            in: () => ({
              order: () => ({
                order: () => ({
                  limit: async () => ({ data: [], error: null }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'comentarios') {
        return {
          select: () => ({
            in: async () => ({ data: [], error: null }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const page1 = await fetchFriendsActivityFeed('user-me', { limit: 1, offset: 0 });
    expect(page1.ok).toBe(true);
    expect(page1.hasMore).toBe(true);
    expect(page1.items).toHaveLength(1);
    expect(page1.items[0]?.registroId).toBe('journey-j-1');
    expect(page1.items[0]?.canReact).toBe(false);

    const page2 = await fetchFriendsActivityFeed('user-me', { limit: 1, offset: 1 });
    expect(page2.ok).toBe(true);
    expect(page2.hasMore).toBe(false);
    expect(page2.items).toHaveLength(1);
    expect(page2.items[0]?.registroId).toBe('journey-j-2');
  });
});
