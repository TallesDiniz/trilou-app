import { Linking, Platform, Share } from 'react-native';

import { computeUserBadges, type BadgeEvaluation } from './badges';
import { formatDurationMinutesPtBr } from './catalog-schemas';
import {
  ITEM_TIPO_MAP,
  ITEM_TIPOS,
  type ItemTipo,
  type ItemUnidade,
  type LibraryEntry,
} from './library-schemas';
import {
  buildRewindCardFilename,
  downloadBlobAsPng,
  downloadRewindStoryPng,
  generateRewindStoryPngBlob,
} from './rewind-card-image';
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

export interface RewindTypeBreakdownItem {
  readonly tipo: ItemTipo;
  readonly labelSingular: string;
  readonly labelPlural: string;
  readonly count: number;
  readonly color: string;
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
  readonly total: number | null;
  readonly unidade: ItemUnidade | null;
  readonly duracaoMinutos: number | null;
  readonly fim: string | null;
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
  readonly typeBreakdown: readonly RewindTypeBreakdownItem[];
  readonly topType: RewindTopType | null;
  readonly topRatedWork: RewindTopWork | null;
  readonly volumeStats: PeriodVolumeStats;
  readonly unlockedBadges: readonly BadgeEvaluation[];
  readonly slides: readonly RewindSlideKind[];
  readonly shareText: string;
}

const TIPO_ACCENT_COLORS: Readonly<Record<ItemTipo, string>> = {
  livro: '#F2B53A',
  filme: '#E06C88',
  serie: '#4FA886',
  jogo: '#5B8FD9',
  curso: '#B48CE2',
};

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

function buildTypeBreakdown(
  completedEntries: readonly LibraryEntry[]
): readonly RewindTypeBreakdownItem[] {
  const counts = new Map<ItemTipo, number>();
  for (const entry of completedEntries) {
    if (entry.status !== 'concluido') continue;
    counts.set(entry.tipo, (counts.get(entry.tipo) ?? 0) + 1);
  }

  const items: RewindTypeBreakdownItem[] = [];
  for (const tipoMeta of ITEM_TIPOS) {
    const count = counts.get(tipoMeta.key) ?? 0;
    if (count > 0) {
      items.push({
        tipo: tipoMeta.key,
        labelSingular: tipoMeta.label,
        labelPlural: tipoMeta.pluralLabel,
        count,
        color: TIPO_ACCENT_COLORS[tipoMeta.key],
      });
    }
  }

  // Ordena por contagem decrescente mantendo ordem fixa de ITEM_TIPOS no empate
  items.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return (
      ITEM_TIPOS.findIndex((t) => t.key === a.tipo) -
      ITEM_TIPOS.findIndex((t) => t.key === b.tipo)
    );
  });

  return items;
}

function pickTopCompletedType(
  breakdown: readonly RewindTypeBreakdownItem[]
): RewindTopType | null {
  const best = breakdown[0];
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
    total: best.total ?? null,
    unidade: best.unidade,
    duracaoMinutos: best.duracaoMinutos ?? null,
    fim: best.fim ?? null,
  };
}

export function buildSummaryShareText(
  summary: PeriodSummaryData,
  volumeStats: PeriodVolumeStats
): string {
  const lines: string[] = [
    `Meu Rewind no Trilou — ${summary.window.label}`,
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
  const typeBreakdown = buildTypeBreakdown(completedEntries);
  const topType = pickTopCompletedType(typeBreakdown);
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
    typeBreakdown,
    topType,
    topRatedWork,
    volumeStats,
    unlockedBadges,
    slides,
    shareText,
  };
}

export type RewindShareChannel =
  | 'instagram'
  | 'whatsapp'
  | 'facebook'
  | 'x'
  | 'download'
  | 'copy'
  | 'native';

export interface ShareTextResult {
  readonly ok: boolean;
  readonly mode?: 'shared' | 'copied' | 'downloaded' | 'opened';
  readonly message?: string;
  readonly error?: string;
}

function getAppPublicUrl(): string {
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.location?.origin
  ) {
    return window.location.origin;
  }
  return 'https://trilou.app';
}

export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildTwitterShareUrl(text: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

export function buildFacebookShareUrl(url: string, quote: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    url
  )}&quote=${encodeURIComponent(quote)}`;
}

async function copyTextSafe(text: string): Promise<boolean> {
  if (
    Platform.OS === 'web' &&
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function openExternalUrl(url: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      // Pela spec WHATWG HTML, `noopener` faz `window.open` retornar `null`
      // mesmo quando a nova aba abre com sucesso; por isso não fazemos fallback
      // para `Linking.openURL` na web (evita abrir 2 abas duplicadas).
      window.open(url, '_blank', 'noopener,noreferrer');
      return true;
    } catch {
      return false;
    }
  }
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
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
        return {
          ok: true,
          mode: 'shared',
          message: 'Resumo compartilhado.',
        };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return { ok: false };
        }
      }
    }

    if (await copyTextSafe(text)) {
      return {
        ok: true,
        mode: 'copied',
        message: 'Resumo copiado para a área de transferência.',
      };
    }

    return {
      ok: false,
      error: 'Não foi possível copiar o resumo automaticamente.',
    };
  }

  try {
    await Share.share({ title, message: text });
    return { ok: true, mode: 'shared', message: 'Resumo compartilhado.' };
  } catch {
    return {
      ok: false,
      error: 'Não foi possível compartilhar o resumo agora.',
    };
  }
}

/**
 * Compartilha o Rewind para canais sociais reais (Instagram Stories, WhatsApp,
 * Facebook, X, Download PNG 9:16, Copiar texto ou Web Share nativo com imagem).
 */
export async function shareRewindToChannel(
  channel: RewindShareChannel,
  data: RewindData,
  username?: string | null
): Promise<ShareTextResult> {
  const title = `Trilou Rewind · ${data.periodLabel}`;
  const textWithUrl = `${data.shareText}\n${getAppPublicUrl()}`;

  if (channel === 'copy') {
    const copied = await copyTextSafe(data.shareText);
    if (copied) {
      return {
        ok: true,
        mode: 'copied',
        message: 'Texto do Rewind copiado para colar onde quiser.',
      };
    }
    return shareRewindText(title, data.shareText);
  }

  if (channel === 'download') {
    const result = await downloadRewindStoryPng(data, username);
    if (!result.ok) {
      return {
        ok: false,
        error: result.error ?? 'Não foi possível baixar o card do Rewind.',
      };
    }
    return {
      ok: true,
      mode: 'downloaded',
      message: 'Card Stories 9:16 salvo em PNG. Pronto para postar!',
    };
  }

  if (channel === 'whatsapp') {
    const opened = await openExternalUrl(buildWhatsAppShareUrl(textWithUrl));
    if (opened) {
      return {
        ok: true,
        mode: 'opened',
        message: 'Abrindo WhatsApp com seu Rewind pronto.',
      };
    }
    return shareRewindText(title, textWithUrl);
  }

  if (channel === 'x') {
    const opened = await openExternalUrl(buildTwitterShareUrl(textWithUrl));
    if (opened) {
      return {
        ok: true,
        mode: 'opened',
        message: 'Abrindo X com seu Rewind pronto.',
      };
    }
    return shareRewindText(title, textWithUrl);
  }

  if (channel === 'facebook') {
    await copyTextSafe(data.shareText);
    const opened = await openExternalUrl(
      buildFacebookShareUrl(getAppPublicUrl(), data.shareText)
    );
    if (opened) {
      return {
        ok: true,
        mode: 'opened',
        message: 'Abrindo Facebook (legenda também copiada).',
      };
    }
    return shareRewindText(title, textWithUrl);
  }

  // Instagram Stories ou compartilhamento nativo com imagem PNG 9:16
  // Gera o Blob uma única vez e reutiliza tanto para Web Share Level 2 quanto para download.
  if (Platform.OS === 'web') {
    const pngBlob = await generateRewindStoryPngBlob(data, username);
    const fileName = buildRewindCardFilename(data);

    if (
      pngBlob &&
      typeof File !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function'
    ) {
      const pngFile = new File([pngBlob], fileName, { type: 'image/png' });
      try {
        if (navigator.canShare({ files: [pngFile] })) {
          await navigator.share({
            title,
            text: data.shareText,
            files: [pngFile],
          });
          return {
            ok: true,
            mode: 'shared',
            message: 'Card Stories compartilhado!',
          };
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return { ok: false };
        }
      }
    }

    if (pngBlob) {
      const downloaded = downloadBlobAsPng(pngBlob, fileName);
      const copied = await copyTextSafe(data.shareText);
      if (downloaded.ok) {
        return {
          ok: true,
          mode: 'downloaded',
          message:
            channel === 'instagram'
              ? copied
                ? 'Card 9:16 baixado e legenda copiada! Publique no Instagram Stories.'
                : 'Card 9:16 baixado! Suba a imagem no Instagram Stories.'
              : 'Card 9:16 baixado e pronto para compartilhar.',
        };
      }
    }
  }

  return shareRewindText(title, textWithUrl);
}
