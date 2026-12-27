import type { LibraryEntry } from '@/lib/library-schemas';
import {
  buildPeriodSummary,
  formatRatingPtBr,
  formatShortDayMonthPtBr,
  formatTypeCountsLine,
  getMondayStartOfWeek,
  getSundayEndOfWeek,
  resolveSummaryPeriodWindow,
  summaryPeriodQuerySchema,
} from '@/lib/summary';

function makeEntry(overrides: Partial<LibraryEntry>): LibraryEntry {
  return {
    jornadaId: 'j-default',
    itemId: 'i-default',
    tipo: 'livro',
    titulo: 'Item de teste',
    capaPath: null,
    coverUrl: null,
    total: 200,
    unidade: 'paginas',
    status: 'concluido',
    nota: null,
    privado: false,
    inicio: null,
    inicioPrecisao: 'desconhecida',
    fim: '2026-12-24',
    fimPrecisao: 'dia',
    createdAt: '2026-12-01T12:00:00Z',
    updatedAt: '2026-12-24T12:00:00Z',
    latestProgress: null,
    ...overrides,
  };
}

describe('lib/summary — resumos por semana (segunda a domingo), mês e ano', () => {
  // Domingo, 27 de dezembro de 2026 -> semana: Seg 21 dez a Dom 27 dez 2026
  const refSunday = new Date(2026, 11, 27, 15, 0, 0);

  it('calcula semana de segunda a domingo inclusive quando referência é domingo e na virada de ano', () => {
    const monday = getMondayStartOfWeek(refSunday);
    const sunday = getSundayEndOfWeek(refSunday);
    expect(monday.getFullYear()).toBe(2026);
    expect(monday.getMonth()).toBe(11);
    expect(monday.getDate()).toBe(21);
    expect(sunday.getDate()).toBe(27);

    const currentWeek = resolveSummaryPeriodWindow('semana', 0, refSunday);
    expect(currentWeek.label).toBe('Seg, 21 dez — Dom, 27 dez 2026');
    expect(currentWeek.subtitle).toBe('Segunda a domingo');
    expect(currentWeek.isCurrent).toBe(true);

    // Quarta, 30 de dezembro de 2026 -> semana cruza para 2027 (Seg 28 dez 2026 — Dom 3 jan 2027)
    const crossYearRef = new Date(2026, 11, 30, 12, 0, 0);
    const crossWeek = resolveSummaryPeriodWindow('semana', 0, crossYearRef);
    expect(crossWeek.label).toBe('Seg, 28 dez 2026 — Dom, 3 jan 2027');

    // Mês e ano com offset negativo
    const prevMonth = resolveSummaryPeriodWindow('mes', -1, refSunday);
    expect(prevMonth.label).toBe('Novembro de 2026');
    expect(prevMonth.isCurrent).toBe(false);

    const prevYear = resolveSummaryPeriodWindow('ano', -1, refSunday);
    expect(prevYear.label).toBe('2025');
    expect(prevYear.isCurrent).toBe(false);
  });

  it('respeita regras de precisão (dia, mes, ano, desconhecida) e separa concluídos, desistidos e notas', () => {
    const entries: LibraryEntry[] = [
      // Concluído na semana atual (precisão dia)
      makeEntry({
        jornadaId: 'j-1',
        tipo: 'serie',
        titulo: 'Ruptura',
        status: 'concluido',
        nota: 5,
        fim: '2026-12-24',
        fimPrecisao: 'dia',
      }),
      // Desistido na semana atual (sem nota)
      makeEntry({
        jornadaId: 'j-2',
        tipo: 'livro',
        titulo: 'Grande Sertão',
        status: 'desistido',
        nota: null,
        fim: '2026-12-21',
        fimPrecisao: 'dia',
      }),
      // Concluído no mesmo mês, mas fora da semana atual (domingo anterior = 20/12)
      makeEntry({
        jornadaId: 'j-3',
        tipo: 'filme',
        titulo: 'Cidade de Deus',
        status: 'concluido',
        nota: 4,
        fim: '2026-12-20',
        fimPrecisao: 'dia',
      }),
      // Concluído com precisão mês (entra no Mês e no Ano, NÃO entra na Semana)
      makeEntry({
        jornadaId: 'j-4',
        tipo: 'jogo',
        titulo: 'Hollow Knight',
        status: 'concluido',
        nota: 4.5,
        fim: '2026-12-01',
        fimPrecisao: 'mes',
      }),
      // Concluído com precisão ano (entra SÓ no Ano e NÃO infla Janeiro no gráfico mensal)
      makeEntry({
        jornadaId: 'j-5',
        tipo: 'curso',
        titulo: 'TypeScript na Prática',
        status: 'concluido',
        nota: 3.5,
        fim: '2026-01-01',
        fimPrecisao: 'ano',
      }),
      // Concluído sem data (não entra em períodos, mas entra em undatedClosedCount)
      makeEntry({
        jornadaId: 'j-6',
        tipo: 'livro',
        titulo: 'Sem Data',
        status: 'concluido',
        nota: 5,
        fim: null,
        fimPrecisao: 'desconhecida',
      }),
      // Em andamento não entra no resumo
      makeEntry({
        jornadaId: 'j-7',
        tipo: 'livro',
        titulo: 'Torto Arado',
        status: 'em_andamento',
        nota: 5,
        fim: '2026-12-25',
        fimPrecisao: 'dia',
      }),
    ];

    // 1. Semana (Seg 21 dez — Dom 27 dez): j-1 e j-2 apenas
    const week = buildPeriodSummary(entries, 'semana', 0, refSunday);
    expect(week.completedCount).toBe(1);
    expect(week.droppedCount).toBe(1);
    expect(week.totalCount).toBe(2);
    expect(week.ratedCount).toBe(1);
    expect(week.averageRating).toBe(5);
    expect(week.undatedClosedCount).toBe(1);
    expect(week.entries.map((e) => e.jornadaId)).toEqual(['j-1', 'j-2']);

    // 2. Mês (Dezembro de 2026): j-1, j-2, j-3, j-4
    const month = buildPeriodSummary(entries, 'mes', 0, refSunday);
    expect(month.completedCount).toBe(3);
    expect(month.droppedCount).toBe(1);
    expect(month.totalCount).toBe(4);
    expect(month.ratedCount).toBe(3);
    expect(month.averageRating).toBe(4.5); // (5 + 4 + 4.5) / 3 = 4.5
    expect(month.ratedEntries.map((e) => e.jornadaId)).toEqual([
      'j-1',
      'j-4',
      'j-3',
    ]);
    expect(formatTypeCountsLine(month.typeCounts)).toBe(
      '1 Livro · 1 Filme · 1 Série · 1 Jogo'
    );

    // 3. Ano (2026): j-1..j-5 (5 itens), mas Janeiro no gráfico mensal fica com 0
    // porque j-5 tem fimPrecisao = 'ano'
    const year = buildPeriodSummary(entries, 'ano', 0, refSunday);
    expect(year.completedCount).toBe(4);
    expect(year.droppedCount).toBe(1);
    expect(year.totalCount).toBe(5);
    expect(year.ratedCount).toBe(4);
    expect(year.averageRating).toBe(4.3); // (5 + 4 + 4.5 + 3.5) / 4 = 4.25 -> 4.3
    expect(year.monthlyBuckets[0]?.count).toBe(0); // Janeiro sem inflação
    expect(year.monthlyBuckets[11]?.count).toBe(4); // Dezembro com 4 itens
    expect(year.monthlyBuckets[11]?.isCurrentMonth).toBe(true);
    expect(year.ratingDistribution).toEqual({
      five: 1,
      fourHalf: 1,
      four: 1,
      threeHalfOrLess: 1,
    });
  });

  it('valida parâmetros de consulta com Zod e formata notas e datas curtas em pt-BR', () => {
    expect(
      summaryPeriodQuerySchema.safeParse({
        granularity: 'semana',
        offset: -2,
        statusFilter: 'concluido',
      }).success
    ).toBe(true);

    // Offset positivo (futuro) é rejeitado pelo schema Zod
    expect(
      summaryPeriodQuerySchema.safeParse({
        granularity: 'mes',
        offset: 1,
        statusFilter: 'todos',
      }).success
    ).toBe(false);

    expect(formatRatingPtBr(4.5)).toBe('4,5');
    expect(formatRatingPtBr(5)).toBe('5,0');
    expect(formatShortDayMonthPtBr('2026-12-24')).toBe('24/12');
    expect(formatShortDayMonthPtBr(null)).toBeNull();
  });
});
