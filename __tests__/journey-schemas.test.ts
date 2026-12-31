import {
  buildItemMetadataSchema,
  buildProgressRecordSchema,
  computeJourneyProgress,
  computeNextCycleNumber,
  formatCycleChipLabel,
  formatPrecisionDatePtBr,
  formatRecordDeltaLabel,
  formatRecordPrimaryLabel,
  formatRelativeUpdatePtBr,
  getCycleDisplayNumbers,
  getReconsumeActionLabel,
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
      expect(ok.data.dateIso).toBe('2026-12-26');
      expect(ok.data.temporada).toBeNull();
      expect(ok.data.episodio).toBeNull();
    }

    const metaSerie = buildItemMetadataSchema('serie');
    expect(metaSerie.safeParse({ criadorTexto: '  Dan Erickson  ', duracaoMinutosText: '50' }).success).toBe(true);
    expect(metaSerie.safeParse({ criadorTexto: '', duracaoMinutosText: '0' }).success).toBe(false);
    expect(metaSerie.safeParse({ criadorTexto: 'a'.repeat(161), duracaoMinutosText: '' }).success).toBe(false);
    const metaLivro = buildItemMetadataSchema('livro').safeParse({
      criadorTexto: 'Frank Herbert',
      duracaoMinutosText: '999', // ignorado em livros
    });
    expect(metaLivro.success).toBe(true);
    if (metaLivro.success) {
      expect(metaLivro.data).toEqual({
        criadorTexto: 'Frank Herbert',
        duracaoMinutos: null,
      });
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

    // Troca de temporada (T1 Ep. 10 -> T2 Ep. 1) acumula progresso sem queda negativa
    const nextSeasonSchema = buildProgressRecordSchema({
      tipo: 'serie',
      unidade: 'episodios',
      previousValorAtual: 10,
      previousTemporada: 1,
      previousEpisodio: 10,
      now: fixedNow,
    });
    const t2Ep1 = nextSeasonSchema.safeParse({
      temporadaText: '2',
      episodioText: '1',
      dataText: '27/12/2026',
    });
    expect(t2Ep1.success).toBe(true);
    if (t2Ep1.success) {
      expect(t2Ep1.data.temporada).toBe(2);
      expect(t2Ep1.data.episodio).toBe(1);
      expect(t2Ep1.data.valorAtual).toBe(11);
      expect(t2Ep1.data.avanco).toBe(1);
    }

    // Avanço dentro da T2 (T2 Ep. 1 acumulado 11 -> T2 Ep. 4 acumulado 14, +3)
    const sameT2Schema = buildProgressRecordSchema({
      tipo: 'serie',
      unidade: 'episodios',
      previousValorAtual: 11,
      previousTemporada: 2,
      previousEpisodio: 1,
      now: fixedNow,
    });
    const t2Ep4 = sameT2Schema.safeParse({
      temporadaText: '2',
      episodioText: '4',
      dataText: '27/12/2026',
    });
    expect(t2Ep4.success).toBe(true);
    if (t2Ep4.success) {
      expect(t2Ep4.data.valorAtual).toBe(14);
      expect(t2Ep4.data.avanco).toBe(3);
    }

    // Filme com data passada preserva dateIso exato
    const movieSchema = buildProgressRecordSchema({
      tipo: 'filme',
      unidade: 'visto',
      previousValorAtual: null,
      now: fixedNow,
    });
    const movieOk = movieSchema.safeParse({ dataText: '10/12/2026' });
    expect(movieOk.success).toBe(true);
    if (movieOk.success) {
      expect(movieOk.data.dateIso).toBe('2026-12-10');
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
        tipo: 'serie',
        total: 20,
        unidade: 'episodios',
        status: 'em_andamento',
        latest: {
          valorAtual: 11,
          temporada: 2,
          episodio: 1,
          data: '2026-12-26T12:00:00Z',
        },
      })
    ).toEqual({
      percent: 55,
      currentValue: 11,
      label: 'T2 · Ep. 1 (11 de 20) · 55%',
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
    expect(
      formatRecordDeltaLabel({ ...rec, avanco: 1 }, 'curso', 'modulos')
    ).toBe('+1 mód.');
  });

  it('helpers de ciclos / reconsumo (Reler, Reassistir, Rejogar, Refazer curso)', () => {
    expect(getReconsumeActionLabel('livro')).toBe('Reler');
    expect(getReconsumeActionLabel('filme')).toBe('Reassistir');
    expect(getReconsumeActionLabel('serie')).toBe('Reassistir');
    expect(getReconsumeActionLabel('jogo')).toBe('Rejogar');
    expect(getReconsumeActionLabel('curso')).toBe('Refazer curso');

    expect(computeNextCycleNumber([])).toBe(1);
    expect(computeNextCycleNumber([{ numeroCiclo: 1 }])).toBe(2);
    // Ciclos legados com default 1 duplicado: [1, 1] -> próximo é 3
    expect(
      computeNextCycleNumber([{ numeroCiclo: 1 }, { numeroCiclo: 1 }])
    ).toBe(3);
    expect(
      computeNextCycleNumber([{ numeroCiclo: 1 }, { numeroCiclo: 4 }])
    ).toBe(5);

    expect(
      formatCycleChipLabel({
        jornadaId: 'j1',
        numeroCiclo: 1,
        status: 'concluido',
        nota: 4,
        inicio: '2025-01-01',
        inicioPrecisao: 'ano',
        fim: '2025-06-15',
        fimPrecisao: 'dia',
      })
    ).toBe('1ª vez · 2025');

    expect(
      formatCycleChipLabel({
        jornadaId: 'j2',
        numeroCiclo: 2,
        status: 'em_andamento',
        nota: null,
        inicio: null,
        inicioPrecisao: 'desconhecida',
        fim: null,
        fimPrecisao: 'desconhecida',
      })
    ).toBe('2ª vez');

    // Fallback de fim com precisão desconhecida para inicio válido
    expect(
      formatCycleChipLabel({
        jornadaId: 'j3',
        numeroCiclo: 3,
        status: 'concluido',
        nota: 4,
        inicio: '2024-05-01',
        inicioPrecisao: 'mes',
        fim: '2026-01-01',
        fimPrecisao: 'desconhecida',
      })
    ).toBe('3ª vez · 2024');

    // Números de exibição diferenciam jornadas legadas com numero_ciclo = 1 duplicado
    expect(getCycleDisplayNumbers([{ numeroCiclo: 1 }, { numeroCiclo: 3 }])).toEqual([
      1, 3,
    ]);
    expect(getCycleDisplayNumbers([{ numeroCiclo: 1 }, { numeroCiclo: 1 }])).toEqual([
      1, 2,
    ]);
  });
});
