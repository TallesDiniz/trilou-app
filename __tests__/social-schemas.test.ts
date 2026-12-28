import {
  applyOptimisticReaction,
  buildInviteLink,
  computeActivityProgressPercent,
  formatActivityTimestampPtBr,
  formatFriendProgressSentence,
  hasMinimumSearchChars,
  reactionTypeSchema,
  sanitizePostgrestIlikeTerm,
  socialSearchSchema,
  summarizeReactions,
  usernameParamSchema,
} from '@/lib/social-schemas';

describe('lib/social-schemas — validação Zod, busca segura, link de convite e atividade', () => {
  it('valida busca social, remove @ inicial e escapa curingas/delimitadores PostgREST', () => {
    expect(socialSearchSchema.safeParse('  @camila  ')).toEqual({
      success: true,
      data: 'camila',
    });
    expect(socialSearchSchema.safeParse('a').success).toBe(false);
    expect(socialSearchSchema.safeParse('@').success).toBe(false);

    expect(sanitizePostgrestIlikeTerm('ana_100%,test(a)')).toBe(
      'ana\\_100\\% test a'
    );
    expect(sanitizePostgrestIlikeTerm('**')).toBe('');
    expect(hasMinimumSearchChars(sanitizePostgrestIlikeTerm('**'))).toBe(false);
    expect(hasMinimumSearchChars(sanitizePostgrestIlikeTerm('*a'))).toBe(false);
    expect(hasMinimumSearchChars(sanitizePostgrestIlikeTerm('*%'))).toBe(false);
    expect(sanitizePostgrestIlikeTerm('*camila*')).toBe('camila');
    expect(hasMinimumSearchChars(sanitizePostgrestIlikeTerm('*camila*'))).toBe(
      true
    );
  });

  it('valida parâmetro de username e monta link de convite padronizado', () => {
    expect(usernameParamSchema.safeParse('@Camila_Rocha')).toEqual({
      success: true,
      data: 'camila_rocha',
    });
    expect(usernameParamSchema.safeParse('ab').success).toBe(false);
    expect(usernameParamSchema.safeParse('user!bad').success).toBe(false);

    expect(buildInviteLink('@CamilaRocha', 'http://localhost:8081/')).toEqual({
      url: 'http://localhost:8081/u/camilarocha',
      display: 'localhost:8081/u/camilarocha',
    });

    expect(buildInviteLink('camilarocha')).toEqual({
      url: 'https://trilou.app/u/camilarocha',
      display: 'trilou.app/u/camilarocha',
    });
  });

  it('formata sentenças de progresso recente de amigos para livro, série e filme', () => {
    expect(
      formatFriendProgressSentence({
        tipo: 'livro',
        unidade: 'paginas',
        total: 264,
        valorAtual: 182,
        avanco: 34,
        temporada: null,
        episodio: null,
        data: '2026-12-27T12:00:00Z',
      })
    ).toBe('Avançou para página 182 de 264 (+34 páginas)');

    expect(
      formatFriendProgressSentence({
        tipo: 'serie',
        unidade: 'episodios',
        total: 10,
        valorAtual: 5,
        avanco: 1,
        temporada: 2,
        episodio: 5,
        data: '2026-12-27T12:00:00Z',
      })
    ).toBe('Assistiu T2 · Ep. 5 (+1 ep.)');

    expect(
      formatFriendProgressSentence({
        tipo: 'filme',
        unidade: 'visto',
        total: null,
        valorAtual: 1,
        avanco: 1,
        temporada: null,
        episodio: null,
        data: '2026-12-27T12:00:00Z',
      })
    ).toBe('Marcou o filme como visto');
  });

  it('valida tipos de reação, agrega contagens, alterna/troca reação otimista e calcula tempo/progresso', () => {
    expect(reactionTypeSchema.safeParse('curtir').success).toBe(true);
    expect(reactionTypeSchema.safeParse('fogo').success).toBe(true);
    expect(reactionTypeSchema.safeParse('invalida').success).toBe(false);

    const summary = summarizeReactions(
      [
        { usuario_id: 'u-1', tipo: 'curtir' },
        { usuario_id: 'u-2', tipo: 'curtir' },
        { usuario_id: 'u-3', tipo: 'fogo' },
        { usuario_id: 'u-4', tipo: 'desconhecida' },
      ],
      'u-1'
    );
    expect(summary).toEqual({
      counts: { curtir: 2, aplaudir: 0, surpresa: 0, fogo: 1 },
      myReaction: 'curtir',
    });

    // Troca de curtir para fogo mantém 1 reação por usuário
    const switched = applyOptimisticReaction(summary, 'fogo');
    expect(switched.action).toBe('upsert');
    expect(switched.nextSummary).toEqual({
      counts: { curtir: 1, aplaudir: 0, surpresa: 0, fogo: 2 },
      myReaction: 'fogo',
    });

    // Tocar novamente na reação ativa remove a reação
    const removed = applyOptimisticReaction(switched.nextSummary, 'fogo');
    expect(removed.action).toBe('remove');
    expect(removed.nextSummary).toEqual({
      counts: { curtir: 1, aplaudir: 0, surpresa: 0, fogo: 1 },
      myReaction: null,
    });

    expect(
      computeActivityProgressPercent({
        tipo: 'livro',
        status: 'em_andamento',
        unidade: 'paginas',
        total: 264,
        valorAtual: 182,
        temporada: null,
        episodio: null,
        data: '2026-12-27T12:00:00Z',
      })
    ).toBe(69);

    expect(
      computeActivityProgressPercent({
        tipo: 'livro',
        status: 'concluido',
        unidade: 'paginas',
        total: 264,
        valorAtual: 264,
        temporada: null,
        episodio: null,
        data: '2026-12-27T12:00:00Z',
      })
    ).toBeNull();

    const now = new Date('2026-12-27T15:00:00Z');
    expect(formatActivityTimestampPtBr('2026-12-27T14:40:00Z', now)).toBe(
      'há 20 min'
    );
    expect(formatActivityTimestampPtBr('2026-12-27T12:00:00Z', now)).toBe(
      'há 3 h'
    );
    expect(formatActivityTimestampPtBr('2026-12-26T12:00:00Z', now)).toBe(
      'ontem'
    );
    expect(formatActivityTimestampPtBr('2026-12-10T12:00:00Z', now)).toBe(
      '10/12/2026'
    );
  });
});
