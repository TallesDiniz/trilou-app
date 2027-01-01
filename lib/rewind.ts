import { Platform, Share } from 'react-native';

import { computeUserBadges, type BadgeEvaluation } from './badges';
import { formatDurationMinutesPtBr } from './catalog-schemas';
import {
  ITEM_TIPO_MAP,
  ITEM_TIPOS,
  type ItemTipo,
  type LibraryEntry,
} from './library-schemas';
import {
  buildPeriodSummary,
  formatRatingPtBr,
  type PeriodSummaryData,
} from './summary';

export type RewindGranularity = 'mes' | 'ano';

export interface PeriodVolumeHighlight {
  readonly id: 'pages' | 'movie_time' | 'episodes' | 'game_hours';
  readonly label: string;
  readonly valueText: string;
}

export interface PeriodVolumeStats {
  readonly totalPagesRead: number;
  readonly totalMovieMinutes: number;
  readonly totalEpisodes: number;
  readonly totalGameHours: number;
  readonly highlights: readonly PeriodVolumeHighlight[];
}

export interface RewindTopType {
  readonly tipo: ItemTipo;
  readonly labelSingular: string;
  readonly labelPlural: string;
  readonly count: number;
}

export interface RewindTopWork {
  readonly jornadaId: string;
  readonly tipo: ItemTipo;
  readonly titulo: string;
  readonly nota: number;
  readonly coverUrl: string | null;
  readonly criadorTexto: string | null;
}

export type RewindSlideKind =
  | 'intro'
  | 'top_type'
  | 'top_work'
  | 'volume'
  | 'badges'
  | 'outro';

export interface RewindData {
  readonly granularity: RewindGranularity;
  readonly periodLabel: string;
  readonly year: number;
  readonly completedCount: number;
  readonly droppedCount: number;
  readonly previousCompletedCount: number;
  readonly completedDelta: number;
  readonly averageRating: number | null;
  readonly topType: RewindTopType | null;
  readonly topRatedWork: RewindTopWork | null;
  readonly volumeStats: PeriodVolumeStats;
  readonly unlockedBadges: readonly BadgeEvaluation[];
  readonly slides: readonly RewindSlideKind[];
  readonly shareText: string;
}

function formatIntegerPtBr(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Soma apenas métricas reais presentes nas obras concluídas do período.
 * Sem estimativas inventadas: só entram métricas com valor positivo real.
 */
export function computePeriodVolumeStats(
  completedEntries: readonly LibraryEntry[]
): PeriodVolumeStats {
  let totalPagesRead = 0;
  let totalMovieMinutes = 0;
  let totalEpisodes = 0;
  let totalGameHours = 0;

  for (const entry of completedEntries) {
    if (entry.status !== 'concluido') continue;

    if (
      entry.tipo === 'livro' &&
      entry.unidade === 'paginas' &&
      typeof entry.total === 'number' &&
      entry.total > 0
    ) {
      totalPagesRead += entry.total;
    }

    if (
      entry.tipo === 'filme' &&
      typeof entry.duracaoMinutos === 'number' &&
      entry.duracaoMinutos > 0
    ) {
      totalMovieMinutes += entry.duracaoMinutos;
    }

    if (
      entry.tipo === 'serie' &&
      entry.unidade === 'episodios' &&
      typeof entry.total === 'number' &&
      entry.total > 0
    ) {
      totalEpisodes += entry.total;
    }

    if (
      entry.tipo === 'jogo' &&
      entry.unidade === 'horas' &&
      typeof entry.total === 'number' &&
      entry.total > 0
    ) {
      totalGameHours += entry.total;
    }
  }

  const highlights: PeriodVolumeHighlight[] = [];
  if (totalPagesRead > 0) {
    highlights.push({
      id: 'pages',
      label: 'Páginas lidas',
      valueText: `${formatIntegerPtBr(totalPagesRead)} págs.`,
    });
  }
  if (totalMovieMinutes > 0) {
    const formattedDuration = formatDurationMinutesPtBr(
      totalMovieMinutes,
      'filme'
    );
    if (formattedDuration) {
      highlights.push({
        id: 'movie_time',
        label: 'Tempo em filmes',
        valueText: formattedDuration,
      });
    }
  }
  if (totalEpisodes > 0) {
    highlights.push({
      id: 'episodes',
      label: 'Episódios concluídos',
      valueText: `${formatIntegerPtBr(totalEpisodes)} ep.`,
    });
  }
  if (totalGameHours > 0) {
    highlights.push({
      id: 'game_hours',
      label: 'Horas jogadas',
      valueText: `${formatIntegerPtBr(totalGameHours)}h`,
    });
  }

  return {
    totalPagesRead,
    totalMovieMinutes,
    totalEpisodes,
    totalGameHours,
    highlights,
  };
}

function pickTopCompletedType(
  completedEntries: readonly LibraryEntry[]
): RewindTopType | null {
  const counts = new Map<ItemTipo, number>();
  for (const entry of completedEntries) {
    if (entry.status !== 'concluido') continue;
    counts.set(entry.tipo, (counts.get(entry.tipo) ?? 0) + 1);
  }

  let best: { tipo: ItemTipo; count: number } | null = null;
  for (const tipoMeta of ITEM_TIPOS) {
    const count = counts.get(tipoMeta.key) ?? 0;
    if (count > 0 && (!best || count > best.count)) {
      best = { tipo: tipoMeta.key, count };
    }
  }

  if (!best) return null;
  const meta = ITEM_TIPO_MAP[best.tipo];
  return {
    tipo: best.tipo,
    labelSingular: meta.label,
    labelPlural: meta.pluralLabel,
    count: best.count,
  };
}

function pickTopRatedWork(
  completedEntries: readonly LibraryEntry[]
): RewindTopWork | null {
  const rated = completedEntries.filter(
    (entry): entry is LibraryEntry & { readonly nota: number } =>
      entry.status === 'concluido' && typeof entry.nota === 'number'
  );
  if (rated.length === 0) return null;

  const sorted = [...rated].sort((a, b) => {
    if (b.nota !== a.nota) return b.nota - a.nota;
    const fimA = a.fim ?? '';
    const fimB = b.fim ?? '';
    if (fimB !== fimA) return fimB.localeCompare(fimA);
    return a.titulo.localeCompare(b.titulo, 'pt-BR');
  });

  const best = sorted[0]!;
  return {
    jornadaId: best.jornadaId,
    tipo: best.tipo,
    titulo: best.titulo,
    nota: best.nota,
    coverUrl: best.coverUrl,
    criadorTexto: best.criadorTexto ?? null,
  };
}

export function buildSummaryShareText(
  summary: PeriodSummaryData,
  volumeStats: PeriodVolumeStats
): string {
  const lines: string[] = [
    `Meu resumo no Trilou — ${summary.window.label}`,
    `Concluídos: ${summary.completedCount}${
      summary.averageRating !== null
        ? ` · Nota média: ${formatRatingPtBr(summary.averageRating)}/5`
        : ''
    }`,
  ];

  if (volumeStats.highlights.length > 0) {
    lines.push(
      volumeStats.highlights
        .map((h) => `${h.label}: ${h.valueText}`)
        .join(' · ')
    );
  }

  const topWork = pickTopRatedWork(summary.completedEntries);
  if (topWork) {
    lines.push(
      `Destaque: ${topWork.titulo} (${formatRatingPtBr(topWork.nota)}★)`
    );
  }

  return lines.join('\n');
}

/**
 * Monta os dados puros e determinísticos do Rewind (Mensal ou Anual).
 * Respeita rigorosamente `fim` + `fimPrecisao` via `buildPeriodSummary`.
 */
export function buildRewindData(
  entries: readonly LibraryEntry[],
  params: {
    readonly granularity: RewindGranularity;
    readonly offset: number;
    readonly now?: Date;
  }
): RewindData {
  const now = params.now ?? new Date();
  const currentSummary = buildPeriodSummary(
    entries,
    params.granularity,
    params.offset,
    now
  );
  const previousSummary = buildPeriodSummary(
    entries,
    params.granularity,
    params.offset - 1,
    now
  );

  const completedEntries = currentSummary.completedEntries;
  const volumeStats = computePeriodVolumeStats(completedEntries);
  const topType = pickTopCompletedType(completedEntries);
  const topRatedWork = pickTopRatedWork(completedEntries);
  const unlockedBadges = computeUserBadges(
    entries,
    currentSummary.window.year
  ).badges.filter((badge) => badge.unlocked);

  const slides: RewindSlideKind[] = ['intro'];
  if (topType) slides.push('top_type');
  if (topRatedWork) slides.push('top_work');
  if (volumeStats.highlights.length > 0) slides.push('volume');
  if (unlockedBadges.length > 0) slides.push('badges');
  slides.push('outro');

  const shareText = buildSummaryShareText(currentSummary, volumeStats);

  return {
    granularity: params.granularity,
    periodLabel: currentSummary.window.label,
    year: currentSummary.window.year,
    completedCount: currentSummary.completedCount,
    droppedCount: currentSummary.droppedCount,
    previousCompletedCount: previousSummary.completedCount,
    completedDelta:
      currentSummary.completedCount - previousSummary.completedCount,
    averageRating: currentSummary.averageRating,
    topType,
    topRatedWork,
    volumeStats,
    unlockedBadges,
    slides,
    shareText,
  };
}

export interface ShareTextResult {
  readonly ok: boolean;
  readonly mode?: 'shared' | 'copied';
  readonly error?: string;
}

export async function shareRewindText(
  title: string,
  text: string
): Promise<ShareTextResult> {
  if (Platform.OS === 'web') {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({ title, text });
        return { ok: true, mode: 'shared' };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return { ok: false };
        }
        // Continua para fallback de cópia
      }
    }

    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      try {
        await navigator.clipboard.writeText(text);
        return { ok: true, mode: 'copied' };
      } catch {
        // Continua para erro amigável
      }
    }

    return {
      ok: false,
      error: 'Não foi possível copiar o resumo automaticamente.',
    };
  }

  try {
    await Share.share({ title, message: text });
    return { ok: true, mode: 'shared' };
  } catch {
    return {
      ok: false,
      error: 'Não foi possível compartilhar o resumo agora.',
    };
  }
}
