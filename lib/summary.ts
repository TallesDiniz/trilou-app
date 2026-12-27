import { z } from 'zod';

import {
  ITEM_TIPOS,
  type ItemTipo,
  type LibraryEntry,
} from './library-schemas';

export type SummaryGranularity = 'semana' | 'mes' | 'ano';
export type SummaryStatusFilter = 'todos' | 'concluido' | 'desistido';

export const SUMMARY_GRANULARITY_OPTIONS: readonly {
  readonly key: SummaryGranularity;
  readonly label: string;
}[] = [
  { key: 'semana', label: 'Semana' },
  { key: 'mes', label: 'Mês' },
  { key: 'ano', label: 'Ano' },
] as const;

export const SUMMARY_STATUS_FILTER_OPTIONS: readonly {
  readonly key: SummaryStatusFilter;
  readonly label: string;
}[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'concluido', label: 'Concluídos' },
  { key: 'desistido', label: 'Desistidos' },
] as const;

export const SUMMARY_MIN_OFFSET = -120;

export const summaryPeriodQuerySchema = z.object({
  granularity: z.enum(['semana', 'mes', 'ano']).default('mes'),
  offset: z.number().int().min(SUMMARY_MIN_OFFSET).max(0).default(0),
  statusFilter: z.enum(['todos', 'concluido', 'desistido']).default('todos'),
});

export type SummaryPeriodQuery = z.infer<typeof summaryPeriodQuerySchema>;

export interface SummaryPeriodWindow {
  readonly granularity: SummaryGranularity;
  readonly offset: number;
  readonly label: string;
  readonly subtitle: string | null;
  readonly isCurrent: boolean;
  readonly year: number;
  readonly month: number | null;
  readonly weekStart: Date | null;
  readonly weekEnd: Date | null;
}

export interface SummaryMonthBucket {
  readonly month: number; // 1..12
  readonly initial: string;
  readonly fullName: string;
  readonly count: number;
  readonly isCurrentMonth: boolean;
}

export interface SummaryTypeCount {
  readonly tipo: ItemTipo;
  readonly labelSingular: string;
  readonly labelPlural: string;
  readonly count: number;
}

export interface SummaryRatingDistribution {
  readonly five: number; // 5,0
  readonly fourHalf: number; // 4,5
  readonly four: number; // 4,0
  readonly threeHalfOrLess: number; // <= 3,5
}

export interface PeriodSummaryData {
  readonly window: SummaryPeriodWindow;
  readonly entries: readonly LibraryEntry[];
  readonly completedEntries: readonly LibraryEntry[];
  readonly droppedEntries: readonly LibraryEntry[];
  readonly ratedEntries: readonly LibraryEntry[];
  readonly completedCount: number;
  readonly droppedCount: number;
  readonly totalCount: number;
  readonly ratedCount: number;
  readonly averageRating: number | null;
  readonly typeCounts: readonly SummaryTypeCount[];
  readonly monthlyBuckets: readonly SummaryMonthBucket[];
  readonly ratingDistribution: SummaryRatingDistribution;
  readonly undatedClosedCount: number;
}

const FULL_MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

const SHORT_MONTHS_PT_LOWER = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

const MONTH_INITIALS_PT = [
  'J',
  'F',
  'M',
  'A',
  'M',
  'J',
  'J',
  'A',
  'S',
  'O',
  'N',
  'D',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseIsoDateParts(
  isoDate: string | null
): { readonly year: number; readonly month: number; readonly day: number } | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  return { year, month, day };
}

/**
 * Retorna a segunda-feira 00:00:00 (horário local) da semana que contém `ref`.
 * Conforme docs/telas.md: semana de segunda a domingo.
 */
export function getMondayStartOfWeek(ref: Date): Date {
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  const dayFromMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dayFromMonday);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function getSundayEndOfWeek(ref: Date): Date {
  const monday = getMondayStartOfWeek(ref);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return sunday;
}

export function formatRatingPtBr(value: number): string {
  return value.toFixed(1).replace('.', ',');
}

export function formatShortDayMonthPtBr(isoDate: string | null): string | null {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return null;
  return `${pad2(parts.day)}/${pad2(parts.month)}`;
}

export function resolveSummaryPeriodWindow(
  granularity: SummaryGranularity,
  offset = 0,
  referenceDate: Date = new Date()
): SummaryPeriodWindow {
  const safeOffset = Math.max(SUMMARY_MIN_OFFSET, Math.min(0, Math.trunc(offset)));

  if (granularity === 'semana') {
    const baseMonday = getMondayStartOfWeek(referenceDate);
    const weekStart = new Date(baseMonday);
    weekStart.setDate(baseMonday.getDate() + safeOffset * 7);
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    const startMonth = SHORT_MONTHS_PT_LOWER[weekStart.getMonth()] ?? '';
    const endMonth = SHORT_MONTHS_PT_LOWER[weekEnd.getMonth()] ?? '';
    const crossesYear = weekStart.getFullYear() !== weekEnd.getFullYear();

    const label = crossesYear
      ? `Seg, ${weekStart.getDate()} ${startMonth} ${weekStart.getFullYear()} — Dom, ${weekEnd.getDate()} ${endMonth} ${weekEnd.getFullYear()}`
      : `Seg, ${weekStart.getDate()} ${startMonth} — Dom, ${weekEnd.getDate()} ${endMonth} ${weekEnd.getFullYear()}`;

    return {
      granularity,
      offset: safeOffset,
      label,
      subtitle: 'Segunda a domingo',
      isCurrent: safeOffset === 0,
      year: weekEnd.getFullYear(),
      month: weekEnd.getMonth() + 1,
      weekStart,
      weekEnd,
    };
  }

  if (granularity === 'mes') {
    const target = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() + safeOffset,
      1
    );
    const year = target.getFullYear();
    const monthIndex = target.getMonth();
    const monthName = FULL_MONTHS_PT[monthIndex] ?? '';

    return {
      granularity,
      offset: safeOffset,
      label: `${monthName} de ${year}`,
      subtitle: null,
      isCurrent: safeOffset === 0,
      year,
      month: monthIndex + 1,
      weekStart: null,
      weekEnd: null,
    };
  }

  const year = referenceDate.getFullYear() + safeOffset;
  return {
    granularity: 'ano',
    offset: safeOffset,
    label: String(year),
    subtitle: null,
    isCurrent: safeOffset === 0,
    year,
    month: null,
    weekStart: null,
    weekEnd: null,
  };
}

export function isClosedSummaryStatus(
  status: LibraryEntry['status']
): status is 'concluido' | 'desistido' {
  return status === 'concluido' || status === 'desistido';
}

export function matchesSummaryPeriod(
  entry: LibraryEntry,
  window: SummaryPeriodWindow
): boolean {
  if (!isClosedSummaryStatus(entry.status)) {
    return false;
  }

  if (!entry.fim || entry.fimPrecisao === 'desconhecida') {
    return false;
  }

  const parts = parseIsoDateParts(entry.fim);
  if (!parts) {
    return false;
  }

  if (window.granularity === 'ano') {
    return parts.year === window.year;
  }

  if (window.granularity === 'mes') {
    if (entry.fimPrecisao === 'ano') {
      return false;
    }
    return parts.year === window.year && parts.month === window.month;
  }

  // Semana (segunda a domingo): exige precisão de dia
  if (entry.fimPrecisao !== 'dia' || !window.weekStart || !window.weekEnd) {
    return false;
  }

  const entryMidday = new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0);
  return entryMidday >= window.weekStart && entryMidday <= window.weekEnd;
}

function compareSummaryEntries(a: LibraryEntry, b: LibraryEntry): number {
  // Concluídos aparecem antes de desistidos
  if (a.status !== b.status) {
    return a.status === 'concluido' ? -1 : 1;
  }
  // Data de encerramento mais recente primeiro
  const fimA = a.fim ?? '';
  const fimB = b.fim ?? '';
  if (fimA !== fimB) {
    return fimB.localeCompare(fimA);
  }
  // Nota maior primeiro
  const notaA = a.nota ?? -1;
  const notaB = b.nota ?? -1;
  if (notaA !== notaB) {
    return notaB - notaA;
  }
  return b.updatedAt.localeCompare(a.updatedAt);
}

function compareRatedEntries(a: LibraryEntry, b: LibraryEntry): number {
  const notaA = a.nota ?? -1;
  const notaB = b.nota ?? -1;
  if (notaA !== notaB) {
    return notaB - notaA;
  }
  const fimA = a.fim ?? '';
  const fimB = b.fim ?? '';
  if (fimA !== fimB) {
    return fimB.localeCompare(fimA);
  }
  return a.titulo.localeCompare(b.titulo, 'pt-BR');
}

export function buildPeriodSummary(
  allEntries: readonly LibraryEntry[],
  granularity: SummaryGranularity,
  offset = 0,
  referenceDate: Date = new Date()
): PeriodSummaryData {
  const window = resolveSummaryPeriodWindow(granularity, offset, referenceDate);

  const undatedClosedCount = allEntries.filter(
    (entry) =>
      isClosedSummaryStatus(entry.status) &&
      (!entry.fim || entry.fimPrecisao === 'desconhecida')
  ).length;

  const periodEntries = allEntries
    .filter((entry) => matchesSummaryPeriod(entry, window))
    .sort(compareSummaryEntries);

  const completedEntries = periodEntries.filter(
    (entry) => entry.status === 'concluido'
  );
  const droppedEntries = periodEntries.filter(
    (entry) => entry.status === 'desistido'
  );

  const ratedEntries = periodEntries
    .filter((entry) => entry.nota !== null)
    .sort(compareRatedEntries);

  const ratedCount = ratedEntries.length;
  const averageRating =
    ratedCount > 0
      ? Math.round(
          (ratedEntries.reduce((acc, entry) => acc + (entry.nota ?? 0), 0) /
            ratedCount) *
            10
        ) / 10
      : null;

  const typeCountMap = new Map<ItemTipo, number>();
  for (const entry of periodEntries) {
    typeCountMap.set(entry.tipo, (typeCountMap.get(entry.tipo) ?? 0) + 1);
  }

  const typeCounts: SummaryTypeCount[] = ITEM_TIPOS.map((opt) => ({
    tipo: opt.key,
    labelSingular: opt.label,
    labelPlural: opt.pluralLabel,
    count: typeCountMap.get(opt.key) ?? 0,
  })).filter((item) => item.count > 0);

  // Barras mensais (Jan..Dez) para o resumo anual — ignora itens com fimPrecisao === 'ano'
  // para não inflar artificialmente Janeiro (armazenado como YYYY-01-01 no banco).
  const monthCounts = Array.from({ length: 12 }, () => 0);
  if (window.granularity === 'ano') {
    for (const entry of periodEntries) {
      if (entry.fimPrecisao === 'dia' || entry.fimPrecisao === 'mes') {
        const parts = parseIsoDateParts(entry.fim);
        if (parts && parts.year === window.year) {
          monthCounts[parts.month - 1] =
            (monthCounts[parts.month - 1] ?? 0) + 1;
        }
      }
    }
  }

  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth() + 1;

  const monthlyBuckets: SummaryMonthBucket[] = monthCounts.map((count, idx) => ({
    month: idx + 1,
    initial: MONTH_INITIALS_PT[idx] ?? '',
    fullName: FULL_MONTHS_PT[idx] ?? '',
    count,
    isCurrentMonth: window.year === currentYear && idx + 1 === currentMonth,
  }));

  let five = 0;
  let fourHalf = 0;
  let four = 0;
  let threeHalfOrLess = 0;

  for (const entry of ratedEntries) {
    const n = entry.nota;
    if (n === null) continue;
    if (n >= 5) {
      five += 1;
    } else if (n >= 4.5) {
      fourHalf += 1;
    } else if (n >= 4) {
      four += 1;
    } else {
      threeHalfOrLess += 1;
    }
  }

  return {
    window,
    entries: periodEntries,
    completedEntries,
    droppedEntries,
    ratedEntries,
    completedCount: completedEntries.length,
    droppedCount: droppedEntries.length,
    totalCount: periodEntries.length,
    ratedCount,
    averageRating,
    typeCounts,
    monthlyBuckets,
    ratingDistribution: {
      five,
      fourHalf,
      four,
      threeHalfOrLess,
    },
    undatedClosedCount,
  };
}

export function formatTypeCountsLine(
  typeCounts: readonly SummaryTypeCount[]
): string {
  return typeCounts
    .map(
      (item) =>
        `${item.count} ${item.count === 1 ? item.labelSingular : item.labelPlural}`
    )
    .join(' · ');
}
