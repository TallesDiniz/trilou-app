import {
  buildProgressRecordSchema,
  computeJourneyProgress,
  formatPrecisionDatePtBr,
  formatRecordDeltaLabel,
  formatRecordPrimaryLabel,
  formatRelativeUpdatePtBr,
  getUserInitials,
  isDeleteConfirmationValid,
  journeyEndDateSchema,
  journeyReviewSchema,
  parsePtBrRecordDate,
} from '@/lib/journey-schemas';

describe('Validação Zod — Progresso, encerramento e avaliação (lib/journey-schemas)', () => {
  const fixedNow = new Date(2026, 11, 27, 12, 0, 0);

  it('valida progresso de livro, calcula avanço e normaliza data DD/MM/AAAA', () => {
    const schema = buildProgressRecordSchema({
      tipo: 'livro',
      unidade: 'paginas',
      previousValorAtual: 148,
      now: fixedNow,
    });

    const ok = schema.safeParse({
      valorAtualText: '182',
      dataText: '26/12/2026',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.valorAtual).toBe(182);
      expect(ok.data.avanco).toBe(34);
      expect(ok.data.temporada).toBeNull();
      expect(ok.data.episodio).toBeNull();
    }

    const badDate = parsePtBrRecordDate('31/02/2026', fixedNow);
    expect(badDate.ok).toBe(false);

    const badValue = schema.safeParse({
      valorAtualText: '',
      dataText: '27/12/2026',
    });
    expect(badValue.success).toBe(false);
  });

  it('valida progresso de série (temporada e episódio) e limita porcentagem a 0..100', () => {
    const serieSchema = buildProgressRecordSchema({
      tipo: 'serie',
      unidade: 'episodios',
      previousValorAtual: 4,
      now: fixedNow,
    });

    const okSerie = serieSchema.safeParse({
      temporadaText: '2',
      episodioText: '5',
      dataText: '27/12/2026',
    });
    expect(okSerie.success).toBe(true);
    if (okSerie.success) {
      expect(okSerie.data.temporada).toBe(2);
      expect(okSerie.data.episodio).toBe(5);
      expect(okSerie.data.valorAtual).toBe(5);
      expect(okSerie.data.avanco).toBe(1);
    }

    const pctSchema = buildProgressRecordSchema({
      tipo: 'livro',
      unidade: 'porcentagem',
      previousValorAtual: 40,
      now: fixedNow,
    });
    expect(
      pctSchema.safeParse({ valorAtualText: '120', dataText: '27/12/2026' })
        .success
    ).toBe(false);
  });

  it('calcula percentual e rótulos de progresso corretamente para livro, série e filme', () => {
    expect(
      computeJourneyProgress({
        tipo: 'livro',
        total: 264,
        unidade: 'paginas',
        status: 'em_andamento',
        latest: {
          valorAtual: 182,
          temporada: null,
          episodio: null,
          data: '2026-12-26T12:00:00Z',
        },
      })
    ).toEqual({
      percent: 69,
      currentValue: 182,
      label: '182 de 264 páginas · 69%',
    });

    expect(
      computeJourneyProgress({
        tipo: 'serie',
        total: 10,
        unidade: 'episodios',
        status: 'em_andamento',
        latest: {
          valorAtual: 5,
          temporada: 2,
          episodio: 5,
          data: '2026-12-26T12:00:00Z',
        },
      })
    ).toEqual({
      percent: 50,
      currentValue: 5,
      label: 'T2 · Ep. 5 de 10 · 50%',
    });

    expect(
      computeJourneyProgress({
        tipo: 'filme',
        total: null,
        unidade: 'visto',
        status: 'concluido',
        latest: null,
      })
    ).toEqual({
      percent: 100,
      currentValue: 1,
      label: 'Filme assistido',
    });
  });

  it('valida avaliação (nota passo 0,5), data de fim por precisão, confirmação LGPD e formatação de histórico', () => {
    expect(
      journeyReviewSchema.safeParse({
        nota: 4.5,
        comentarioTexto: '  Excelente leitura.  ',
        privado: false,
        comentarioPublico: true,
      }).success
    ).toBe(true);

    expect(
      journeyReviewSchema.safeParse({
        nota: 4.3,
        comentarioTexto: '',
        privado: false,
        comentarioPublico: true,
      }).success
    ).toBe(false);

    const fimMes = journeyEndDateSchema.safeParse({
      fimPrecisao: 'mes',
      fimMes: '12',
      fimAno: '2026',
    });
    expect(fimMes.success).toBe(true);
    if (fimMes.success) {
      expect(fimMes.data).toEqual({ fim: '2026-12-01', fimPrecisao: 'mes' });
    }

    expect(formatPrecisionDatePtBr('2026-03-01', 'mes')).toBe('Mar 2026');
    expect(formatPrecisionDatePtBr('2026-12-24', 'dia')).toBe('24/12/2026');
    expect(formatPrecisionDatePtBr('2026-01-01', 'ano')).toBe('2026');

    expect(
      formatRelativeUpdatePtBr(new Date(2026, 11, 27, 8, 0, 0).toISOString(), fixedNow)
    ).toBe('Atualizado hoje');
    expect(
      formatRelativeUpdatePtBr(new Date(2026, 11, 26, 22, 0, 0).toISOString(), fixedNow)
    ).toBe('Atualizado ontem');
    expect(
      formatRelativeUpdatePtBr(new Date(2026, 11, 24, 10, 0, 0).toISOString(), fixedNow)
    ).toBe('Atualizado há 3 dias');

    expect(getUserInitials('Camila Rocha')).toBe('CR');
    expect(isDeleteConfirmationValid(' excluir ')).toBe(true);
    expect(isDeleteConfirmationValid('APAGAR')).toBe(false);

    const rec = {
      id: 'r1',
      jornadaId: 'j1',
      data: '2026-12-26T12:00:00Z',
      valorAtual: 182,
      avanco: 34,
      temporada: null,
      episodio: null,
      createdAt: '2026-12-26T12:00:00Z',
    };
    expect(formatRecordPrimaryLabel(rec, 'livro', 'paginas')).toBe('Página 182');
    expect(formatRecordDeltaLabel(rec, 'livro', 'paginas')).toBe('+34 páginas');
  });
});
