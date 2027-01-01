import { z } from 'zod';

import { validateItemRichMetadata } from './catalog-schemas';
import {
  isValidHalfStepRating,
  parsePrecisionDate,
  type DataPrecisao,
  type ItemTipo,
  type ItemUnidade,
  type LatestProgressSummary,
} from './library-schemas';
import type { StatusKey } from './theme-tokens';

export interface ProgressRecord {
  readonly id: string;
  readonly jornadaId: string;
  readonly data: string;
  readonly valorAtual: number | null;
  readonly avanco: number | null;
  readonly temporada: number | null;
  readonly episodio: number | null;
  readonly createdAt: string;
}

export interface JourneyCycleSummary {
  readonly jornadaId: string;
  readonly numeroCiclo: number;
  readonly status: StatusKey;
  readonly nota: number | null;
  readonly inicio: string | null;
  readonly inicioPrecisao: DataPrecisao;
  readonly fim: string | null;
  readonly fimPrecisao: DataPrecisao;
}

export interface JourneyAuthorSummary {
  readonly id: string;
  readonly nome: string;
  readonly username: string;
  readonly publico: boolean;
  readonly avatarPreset?: string | null;
  readonly avatarUrl?: string | null;
}

export interface JourneyRecordReactionSummary {
  readonly counts: Readonly<
    Record<'curtir' | 'aplaudir' | 'surpresa' | 'fogo', number>
  >;
  readonly myReaction: 'curtir' | 'aplaudir' | 'surpresa' | 'fogo' | null;
}

export interface JourneyDetail {
  readonly jornadaId: string;
  readonly itemId: string;
  readonly isOwner?: boolean;
  readonly ownerId?: string;
  readonly author?: JourneyAuthorSummary | null;
  readonly reactionsByRecordId?: Readonly<
    Record<string, JourneyRecordReactionSummary>
  >;
  readonly tipo: ItemTipo;
  readonly titulo: string;
  readonly capaPath: string | null;
  readonly coverUrl: string | null;
  readonly criadorTexto: string | null;
  readonly duracaoMinutos: number | null;
  readonly total: number | null;
  readonly unidade: ItemUnidade | null;
  readonly status: StatusKey;
  readonly nota: number | null;
  readonly numeroCiclo: number;
  readonly ciclos: readonly JourneyCycleSummary[];
  readonly privado: boolean;
  readonly comentarioPublico: boolean;
  readonly inicio: string | null;
  readonly inicioPrecisao: DataPrecisao;
  readonly fim: string | null;
  readonly fimPrecisao: DataPrecisao;
  readonly comentarioTexto: string;
  readonly registros: readonly ProgressRecord[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ProgressComputation {
  readonly percent: number | null;
  readonly currentValue: number | null;
  readonly label: string;
}

const SHORT_MONTHS_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function formatNumberPtBr(value: number): string {
  return Number.isInteger(value)
    ? String(value)
    : String(round2(value)).replace('.', ',');
}

export function formatTodayPtBr(now: Date = new Date()): string {
  return `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;
}

export function formatTodayIsoDate(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function splitIsoDateForInputs(isoDate: string | null): {
  readonly dia: string;
  readonly mes: string;
  readonly ano: string;
} {
  if (!isoDate) {
    return { dia: '', mes: '', ano: '' };
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) {
    return { dia: '', mes: '', ano: '' };
  }
  return {
    ano: match[1] ?? '',
    mes: String(Number(match[2])),
    dia: String(Number(match[3])),
  };
}

export function formatPrecisionDatePtBr(
  isoDate: string | null,
  precisao: DataPrecisao
): string | null {
  if (!isoDate || precisao === 'desconhecida') {
    return null;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) {
    return null;
  }
  const year = match[1]!;
  const month = Number(match[2]);
  const day = match[3]!;

  if (precisao === 'ano') {
    return year;
  }
  if (precisao === 'mes') {
    const monthName = SHORT_MONTHS_PT[month - 1];
    return monthName ? `${monthName} ${year}` : year;
  }
  return `${day}/${pad2(month)}/${year}`;
}

export function formatTimestampToPtBrDate(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatRelativeUpdatePtBr(
  isoTimestamp: string,
  now: Date = new Date()
): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return 'Atualizado recentemente';
  }
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfDate.getTime()) / (24 * 60 * 60 * 1000)
  );

  if (diffDays <= 0) return 'Atualizado hoje';
  if (diffDays === 1) return 'Atualizado ontem';
  return `Atualizado há ${diffDays} dias`;
}

export function getUserInitials(nome?: string | null): string {
  const parts = (nome ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TR';
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

export function parsePtBrRecordDate(
  raw: string,
  now: Date = new Date()
):
  | {
      readonly ok: true;
      readonly isoTimestamp: string;
      readonly isoDate: string;
    }
  | { readonly ok: false; readonly error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: true,
      isoTimestamp: now.toISOString(),
      isoDate: formatTodayIsoDate(now),
    };
  }

  let year: number;
  let month: number;
  let day: number;

  const brMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);

  if (brMatch) {
    day = Number(brMatch[1]);
    month = Number(brMatch[2]);
    year = Number(brMatch[3]);
  } else if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    return {
      ok: false,
      error: 'Use o formato DD/MM/AAAA (ex.: 27/12/2026).',
    };
  }

  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return { ok: false, error: 'Informe uma data válida no calendário.' };
  }

  const check = new Date(year, month - 1, day, 12, 0, 0);
  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return { ok: false, error: 'Informe uma data válida no calendário.' };
  }

  return {
    ok: true,
    isoTimestamp: check.toISOString(),
    isoDate: `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`,
  };
}

export function getProgressFieldLabel(
  tipo: ItemTipo,
  unidade: ItemUnidade | null
): { readonly label: string; readonly placeholder: string; readonly unitPlural: string } {
  if (unidade === 'porcentagem') {
    return { label: 'Progresso (%)', placeholder: 'Ex.: 65', unitPlural: '%' };
  }
  switch (tipo) {
    case 'livro':
      return {
        label: 'Página atual',
        placeholder: 'Ex.: 182',
        unitPlural: 'páginas',
      };
    case 'serie':
      return {
        label: 'Episódio atual',
        placeholder: 'Ex.: 5',
        unitPlural: 'episódios',
      };
    case 'jogo':
      return {
        label: 'Horas jogadas',
        placeholder: 'Ex.: 18',
        unitPlural: 'horas',
      };
    case 'curso':
      return {
        label: 'Módulo atual',
        placeholder: 'Ex.: 6',
        unitPlural: 'módulos',
      };
    case 'filme':
      return { label: 'Progresso', placeholder: '', unitPlural: 'visto' };
  }
}

export function computeJourneyProgress(params: {
  readonly tipo: ItemTipo;
  readonly total: number | null;
  readonly unidade: ItemUnidade | null;
  readonly status: StatusKey;
  readonly latest: LatestProgressSummary | null | undefined;
}): ProgressComputation {
  const { tipo, total, unidade, status, latest } = params;
  const fieldMeta = getProgressFieldLabel(tipo, unidade);

  if (unidade === 'porcentagem') {
    const val = latest?.valorAtual ?? (status === 'concluido' ? 100 : null);
    if (val === null) {
      return {
        percent: null,
        currentValue: null,
        label: 'Sem progresso registrado',
      };
    }
    const clamped = Math.max(0, Math.min(100, Math.round(val)));
    return {
      percent: clamped,
      currentValue: val,
      label: `${formatNumberPtBr(val)}%`,
    };
  }

  if (tipo === 'filme') {
    if (status === 'concluido' || (latest?.valorAtual ?? 0) > 0) {
      return { percent: 100, currentValue: 1, label: 'Filme assistido' };
    }
    return {
      percent: null,
      currentValue: null,
      label: 'Ainda não marcado como visto',
    };
  }

  if (tipo === 'serie') {
    const ep = latest?.episodio ?? latest?.valorAtual ?? null;
    const progressVal = latest?.valorAtual ?? latest?.episodio ?? null;
    const temp = latest?.temporada ?? null;
    if (ep === null || progressVal === null) {
      if (status === 'concluido' && total && total > 0) {
        return {
          percent: 100,
          currentValue: total,
          label: `${formatNumberPtBr(total)} de ${formatNumberPtBr(total)} episódios · 100%`,
        };
      }
      return {
        percent: null,
        currentValue: null,
        label:
          total && total > 0
            ? `0 de ${formatNumberPtBr(total)} episódios`
            : 'Sem progresso registrado',
      };
    }

    const prefix = temp
      ? `T${temp} · Ep. ${formatNumberPtBr(ep)}`
      : `Ep. ${formatNumberPtBr(ep)}`;
    if (total && total > 0) {
      const pct = Math.max(
        0,
        Math.min(100, Math.round((progressVal / total) * 100))
      );
      const countText =
        progressVal !== ep
          ? `${prefix} (${formatNumberPtBr(progressVal)} de ${formatNumberPtBr(total)})`
          : `${prefix} de ${formatNumberPtBr(total)}`;
      return {
        percent: pct,
        currentValue: progressVal,
        label: `${countText} · ${pct}%`,
      };
    }
    return { percent: null, currentValue: progressVal, label: prefix };
  }

  const currentVal = latest?.valorAtual ?? null;
  if (currentVal === null) {
    if (status === 'concluido' && total && total > 0) {
      return {
        percent: 100,
        currentValue: total,
        label: `${formatNumberPtBr(total)} de ${formatNumberPtBr(total)} ${fieldMeta.unitPlural} · 100%`,
      };
    }
    return {
      percent: null,
      currentValue: null,
      label:
        total && total > 0
          ? `0 de ${formatNumberPtBr(total)} ${fieldMeta.unitPlural}`
          : 'Sem progresso registrado',
    };
  }

  if (total && total > 0) {
    const pct = Math.max(
      0,
      Math.min(100, Math.round((currentVal / total) * 100))
    );
    return {
      percent: pct,
      currentValue: currentVal,
      label: `${formatNumberPtBr(currentVal)} de ${formatNumberPtBr(total)} ${fieldMeta.unitPlural} · ${pct}%`,
    };
  }

  return {
    percent: null,
    currentValue: currentVal,
    label: `${formatNumberPtBr(currentVal)} ${fieldMeta.unitPlural}`,
  };
}

export function formatRecordPrimaryLabel(
  record: ProgressRecord,
  tipo: ItemTipo,
  unidade: ItemUnidade | null
): string {
  if (tipo === 'filme') {
    return 'Marcado como visto';
  }
  if (tipo === 'serie') {
    const parts: string[] = [];
    if (record.temporada !== null) parts.push(`T${record.temporada}`);
    if (record.episodio !== null) parts.push(`Ep. ${record.episodio}`);
    else if (record.valorAtual !== null) {
      parts.push(`Ep. ${formatNumberPtBr(record.valorAtual)}`);
    }
    return parts.length > 0 ? parts.join(' · ') : 'Registro de progresso';
  }
  if (record.valorAtual === null) {
    return 'Registro de progresso';
  }
  const formatted = formatNumberPtBr(record.valorAtual);
  if (unidade === 'porcentagem') return `${formatted}%`;
  switch (tipo) {
    case 'livro':
      return `Página ${formatted}`;
    case 'jogo':
      return `${formatted} h`;
    case 'curso':
      return `Módulo ${formatted}`;
  }
}

export function formatRecordDeltaLabel(
  record: ProgressRecord,
  tipo: ItemTipo,
  unidade: ItemUnidade | null
): string | null {
  if (record.avanco === null || record.avanco <= 0 || tipo === 'filme') {
    return null;
  }
  const formatted = formatNumberPtBr(record.avanco);
  if (unidade === 'porcentagem') return `+${formatted}%`;
  switch (tipo) {
    case 'livro':
      return `+${formatted} ${record.avanco === 1 ? 'página' : 'páginas'}`;
    case 'serie':
      return `+${formatted} ep.`;
    case 'jogo':
      return `+${formatted} h`;
    case 'curso':
      return `+${formatted} mód.`;
  }
}

export interface ProgressRecordFormInput {
  readonly tipo: ItemTipo;
  readonly unidade: ItemUnidade | null;
  readonly valorAtualText: string;
  readonly temporadaText?: string;
  readonly episodioText?: string;
  readonly dataText: string;
  readonly previousValorAtual?: number | null;
  readonly now?: Date;
}

export interface ValidatedProgressRecord {
  readonly data: string;
  readonly dateIso: string;
  readonly valorAtual: number | null;
  readonly avanco: number | null;
  readonly temporada: number | null;
  readonly episodio: number | null;
}

export type ProgressRecordField =
  | 'valorAtualText'
  | 'temporadaText'
  | 'episodioText'
  | 'dataText';

export function buildProgressRecordSchema(context: {
  readonly tipo: ItemTipo;
  readonly unidade: ItemUnidade | null;
  readonly previousValorAtual: number | null;
  readonly previousTemporada?: number | null;
  readonly previousEpisodio?: number | null;
  readonly now?: Date;
}) {
  return z
    .object({
      valorAtualText: z.string().optional().default(''),
      temporadaText: z.string().optional().default(''),
      episodioText: z.string().optional().default(''),
      dataText: z.string().optional().default(''),
    })
    .superRefine((data, ctx) => {
      const parsedDate = parsePtBrRecordDate(data.dataText, context.now);
      if (!parsedDate.ok) {
        ctx.addIssue({
          code: 'custom',
          path: ['dataText'],
          message: parsedDate.error,
        });
      }

      if (context.tipo === 'filme') {
        return;
      }

      if (context.tipo === 'serie') {
        const tempTrim = data.temporadaText.trim();
        const epTrim = data.episodioText.trim();

        if (tempTrim.length > 0) {
          const t = Number(tempTrim);
          if (!Number.isInteger(t) || t < 1 || t > 999) {
            ctx.addIssue({
              code: 'custom',
              path: ['temporadaText'],
              message: 'Informe uma temporada válida (número inteiro >= 1).',
            });
          }
        }

        if (!epTrim) {
          ctx.addIssue({
            code: 'custom',
            path: ['episodioText'],
            message: 'Informe o episódio atual.',
          });
        } else {
          const ep = Number(epTrim);
          if (!Number.isInteger(ep) || ep < 1 || ep > 99999) {
            ctx.addIssue({
              code: 'custom',
              path: ['episodioText'],
              message: 'Informe um episódio válido (número inteiro >= 1).',
            });
          }
        }
        return;
      }

      const trimmedVal = data.valorAtualText.trim();
      if (!trimmedVal) {
        ctx.addIssue({
          code: 'custom',
          path: ['valorAtualText'],
          message: 'Informe o progresso atual.',
        });
        return;
      }

      const normalized = trimmedVal.replace(',', '.');
      if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
        ctx.addIssue({
          code: 'custom',
          path: ['valorAtualText'],
          message: 'Informe um número válido maior ou igual a zero.',
        });
        return;
      }

      const num = Number(normalized);
      if (!Number.isFinite(num) || num < 0 || num > 99999999) {
        ctx.addIssue({
          code: 'custom',
          path: ['valorAtualText'],
          message: 'Informe um valor válido.',
        });
        return;
      }

      if (context.unidade === 'porcentagem' && num > 100) {
        ctx.addIssue({
          code: 'custom',
          path: ['valorAtualText'],
          message: 'A porcentagem deve estar entre 0 e 100.',
        });
      }
    })
    .transform((data): ValidatedProgressRecord => {
      const parsedDate = parsePtBrRecordDate(data.dataText, context.now);
      const isoTimestamp = parsedDate.ok
        ? parsedDate.isoTimestamp
        : (context.now ?? new Date()).toISOString();
      const dateIso = parsedDate.ok
        ? parsedDate.isoDate
        : formatTodayIsoDate(context.now);

      if (context.tipo === 'filme') {
        return {
          data: isoTimestamp,
          dateIso,
          valorAtual: 1,
          avanco: 1,
          temporada: null,
          episodio: null,
        };
      }

      if (context.tipo === 'serie') {
        const tempTrim = data.temporadaText.trim();
        const temporada = tempTrim.length > 0 ? Number(tempTrim) : null;
        const episodio = Number(data.episodioText.trim());
        const prevTotal = context.previousValorAtual;
        const prevTemp = context.previousTemporada ?? null;
        const prevEp = context.previousEpisodio ?? null;

        let valorAtual: number;
        let avanco: number;

        if (prevTotal !== null && temporada !== null && prevTemp !== null) {
          if (temporada > prevTemp) {
            // Avanço para nova temporada: acumula episódios assistidos no total da série
            avanco = episodio;
            valorAtual = round2(prevTotal + episodio);
          } else if (temporada === prevTemp) {
            const baseEp = prevEp ?? prevTotal;
            const delta = round2(episodio - baseEp);
            avanco = Math.max(0, delta);
            valorAtual = Math.max(0, round2(prevTotal + delta));
          } else {
            avanco = 0;
            valorAtual = episodio;
          }
        } else {
          avanco =
            prevTotal !== null
              ? Math.max(0, round2(episodio - prevTotal))
              : episodio;
          valorAtual = episodio;
        }

        return {
          data: isoTimestamp,
          dateIso,
          valorAtual,
          avanco,
          temporada,
          episodio,
        };
      }

      const valorAtual = round2(
        Number(data.valorAtualText.trim().replace(',', '.'))
      );
      const avanco =
        context.previousValorAtual !== null
          ? Math.max(0, round2(valorAtual - context.previousValorAtual))
          : valorAtual;

      return {
        data: isoTimestamp,
        dateIso,
        valorAtual,
        avanco,
        temporada: null,
        episodio: null,
      };
    });
}

export type JourneyReviewField = 'nota' | 'comentarioTexto' | 'fimData';

export const journeyReviewSchema = z
  .object({
    nota: z.number().nullable(),
    comentarioTexto: z
      .string()
      .max(5000, 'O comentário pode ter no máximo 5.000 caracteres.'),
    privado: z.boolean(),
    comentarioPublico: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.nota !== null && !isValidHalfStepRating(data.nota)) {
      ctx.addIssue({
        code: 'custom',
        path: ['nota'],
        message: 'A nota deve estar entre 0,5 e 5,0 em passos de 0,5.',
      });
    }
  })
  .transform((data) => ({
    nota: data.nota,
    comentarioTexto: data.comentarioTexto.trim(),
    privado: data.privado,
    comentarioPublico: data.comentarioPublico,
  }));

export const journeyEndDateSchema = z
  .object({
    fimPrecisao: z.enum(['dia', 'mes', 'ano', 'desconhecida']),
    fimDia: z.string().optional().default(''),
    fimMes: z.string().optional().default(''),
    fimAno: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    const parsed = parsePrecisionDate({
      precisao: data.fimPrecisao,
      dia: data.fimDia,
      mes: data.fimMes,
      ano: data.fimAno,
    });
    if (!parsed.ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['fimData'],
        message: parsed.error,
      });
    }
  })
  .transform((data) => {
    const parsed = parsePrecisionDate({
      precisao: data.fimPrecisao,
      dia: data.fimDia,
      mes: data.fimMes,
      ano: data.fimAno,
    });
    return {
      fim: parsed.ok ? parsed.date : null,
      fimPrecisao: data.fimPrecisao,
    };
  });

export const DELETE_ACCOUNT_CONFIRMATION_WORD = 'EXCLUIR';

export function isDeleteConfirmationValid(value: string): boolean {
  return value.trim().toUpperCase() === DELETE_ACCOUNT_CONFIRMATION_WORD;
}

export function getReconsumeActionLabel(tipo: ItemTipo): string {
  switch (tipo) {
    case 'livro':
      return 'Reler';
    case 'filme':
    case 'serie':
      return 'Reassistir';
    case 'jogo':
      return 'Rejogar';
    case 'curso':
      return 'Refazer curso';
  }
}

export function computeNextCycleNumber(
  ciclos: readonly { readonly numeroCiclo: number }[]
): number {
  return Math.max(ciclos.length, ...ciclos.map((c) => c.numeroCiclo), 0) + 1;
}

export function getCycleDisplayNumbers(
  ciclos: readonly { readonly numeroCiclo: number }[]
): readonly number[] {
  const seen = new Set<number>();
  let hasDuplicate = false;
  for (const c of ciclos) {
    if (seen.has(c.numeroCiclo)) {
      hasDuplicate = true;
      break;
    }
    seen.add(c.numeroCiclo);
  }
  if (!hasDuplicate) {
    return ciclos.map((c) => c.numeroCiclo);
  }
  return ciclos.map((_, index) => index + 1);
}

export function formatCycleChipLabel(
  ciclo: JourneyCycleSummary,
  displayNumber?: number
): string {
  const base = `${displayNumber ?? ciclo.numeroCiclo}ª vez`;
  const fimYear =
    ciclo.fim && ciclo.fimPrecisao !== 'desconhecida'
      ? /^(\d{4})/.exec(ciclo.fim)?.[1]
      : undefined;
  const inicioYear =
    ciclo.inicio && ciclo.inicioPrecisao !== 'desconhecida'
      ? /^(\d{4})/.exec(ciclo.inicio)?.[1]
      : undefined;
  const year = fimYear ?? inicioYear;
  return year ? `${base} · ${year}` : base;
}

export type ItemMetadataField = 'criadorTexto' | 'duracaoMinutosText';

export function buildItemMetadataSchema(tipo: ItemTipo) {
  return z
    .object({
      criadorTexto: z.string().optional().default(''),
      duracaoMinutosText: z.string().optional().default(''),
    })
    .superRefine((data, ctx) => {
      const richMeta = validateItemRichMetadata(
        tipo,
        data.criadorTexto,
        data.duracaoMinutosText
      );
      if (richMeta.criadorError) {
        ctx.addIssue({
          code: 'custom',
          path: ['criadorTexto'],
          message: richMeta.criadorError,
        });
      }
      if (richMeta.duracaoError) {
        ctx.addIssue({
          code: 'custom',
          path: ['duracaoMinutosText'],
          message: richMeta.duracaoError,
        });
      }
    })
    .transform((data) => {
      const richMeta = validateItemRichMetadata(
        tipo,
        data.criadorTexto,
        data.duracaoMinutosText
      );
      return {
        criadorTexto: richMeta.criadorTexto,
        duracaoMinutos: richMeta.duracaoMinutos,
      };
    });
}
