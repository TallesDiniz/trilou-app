import { z } from 'zod';

import {
  CATALOG_FONTES,
  isAllowedExternalCoverUrl,
  validateItemRichMetadata,
  type CatalogFonte,
} from './catalog-schemas';
import type { StatusKey } from './theme-tokens';

export type ItemTipo = 'livro' | 'filme' | 'serie' | 'jogo' | 'curso';

export type ItemUnidade =
  | 'paginas'
  | 'porcentagem'
  | 'episodios'
  | 'visto'
  | 'horas'
  | 'modulos';

export type DataPrecisao = 'dia' | 'mes' | 'ano' | 'desconhecida';

export type LibraryPeriod =
  | 'todos'
  | 'semana'
  | 'mes'
  | 'ano'
  | 'ano_passado';

export const COVER_MAX_BYTES = 2 * 1024 * 1024; // 2 MB conforme docs/dados.md

export const ALLOWED_COVER_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedCoverMimeType = (typeof ALLOWED_COVER_MIME_TYPES)[number];

export interface ItemTipoMeta {
  readonly key: ItemTipo;
  readonly label: string;
  readonly pluralLabel: string;
  readonly defaultUnit: ItemUnidade;
  readonly allowedUnits: readonly ItemUnidade[];
}

export const ITEM_TIPOS: readonly ItemTipoMeta[] = [
  {
    key: 'livro',
    label: 'Livro',
    pluralLabel: 'Livros',
    defaultUnit: 'paginas',
    allowedUnits: ['paginas', 'porcentagem'],
  },
  {
    key: 'filme',
    label: 'Filme',
    pluralLabel: 'Filmes',
    defaultUnit: 'visto',
    allowedUnits: ['visto'],
  },
  {
    key: 'serie',
    label: 'Série',
    pluralLabel: 'Séries',
    defaultUnit: 'episodios',
    allowedUnits: ['episodios'],
  },
  {
    key: 'jogo',
    label: 'Jogo',
    pluralLabel: 'Jogos',
    defaultUnit: 'horas',
    allowedUnits: ['horas'],
  },
  {
    key: 'curso',
    label: 'Curso',
    pluralLabel: 'Cursos',
    defaultUnit: 'modulos',
    allowedUnits: ['modulos'],
  },
] as const;

export const ITEM_TIPO_MAP: Record<ItemTipo, ItemTipoMeta> = {
  livro: ITEM_TIPOS[0]!,
  filme: ITEM_TIPOS[1]!,
  serie: ITEM_TIPOS[2]!,
  jogo: ITEM_TIPOS[3]!,
  curso: ITEM_TIPOS[4]!,
};

export const UNIDADE_LABELS: Record<
  ItemUnidade,
  { readonly label: string; readonly shortLabel: string; readonly placeholder: string }
> = {
  paginas: { label: 'Páginas', shortLabel: 'pág.', placeholder: 'Ex.: 320' },
  porcentagem: { label: '%', shortLabel: '%', placeholder: 'Ex.: 100' },
  episodios: { label: 'Episódios', shortLabel: 'ep.', placeholder: 'Ex.: 10' },
  visto: { label: 'Visto', shortLabel: 'visto', placeholder: '' },
  horas: { label: 'Horas', shortLabel: 'h', placeholder: 'Ex.: 40' },
  modulos: { label: 'Módulos', shortLabel: 'mód.', placeholder: 'Ex.: 12' },
};

export const DATA_PRECISAO_OPTIONS: readonly {
  readonly key: DataPrecisao;
  readonly label: string;
}[] = [
  { key: 'dia', label: 'Dia' },
  { key: 'mes', label: 'Mês' },
  { key: 'ano', label: 'Ano' },
  { key: 'desconhecida', label: 'Sem data' },
];

export const LIBRARY_PERIOD_OPTIONS: readonly {
  readonly key: LibraryPeriod;
  readonly label: string;
}[] = [
  { key: 'todos', label: 'Todos os períodos' },
  { key: 'semana', label: 'Esta semana' },
  { key: 'mes', label: 'Este mês' },
  { key: 'ano', label: 'Este ano' },
  { key: 'ano_passado', label: 'Ano passado' },
];

export const COMPACT_STATUS_LABELS: Record<StatusKey, string> = {
  em_andamento: 'Andamento',
  concluido: 'Concluído',
  quero_consumir: 'Quero',
  pausado: 'Pausado',
  desistido: 'Desistido',
};

export function getAllowedUnitsForTipo(tipo: ItemTipo): readonly ItemUnidade[] {
  return ITEM_TIPO_MAP[tipo].allowedUnits;
}

export function isUnitCompatibleWithTipo(
  tipo: ItemTipo,
  unidade: ItemUnidade
): boolean {
  return ITEM_TIPO_MAP[tipo].allowedUnits.includes(unidade);
}

export function normalizeCoverMimeType(
  rawMime?: string | null,
  fileName?: string | null
): AllowedCoverMimeType | null {
  const lowerMime = (rawMime ?? '').trim().toLowerCase();
  if (lowerMime.length > 0) {
    if (lowerMime === 'image/jpeg' || lowerMime === 'image/jpg') {
      return 'image/jpeg';
    }
    if (lowerMime === 'image/png') {
      return 'image/png';
    }
    if (lowerMime === 'image/webp') {
      return 'image/webp';
    }
    return null;
  }

  const trimmedName = (fileName ?? '').trim();
  const dataUriMatch = /^data:(image\/[a-z0-9.+-]+);/i.exec(trimmedName);
  if (dataUriMatch?.[1]) {
    return normalizeCoverMimeType(dataUriMatch[1], null);
  }

  const withoutQuery = trimmedName.split(/[?#]/)[0] ?? '';
  const dotIndex = withoutQuery.lastIndexOf('.');
  if (dotIndex < 0) {
    return null;
  }
  const ext = withoutQuery.slice(dotIndex + 1).toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';

  return null;
}

export function getCoverExtensionForMime(
  mime: AllowedCoverMimeType
): 'jpg' | 'png' | 'webp' {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
  }
}

export interface CoverCandidate {
  readonly uri: string;
  readonly mimeType?: string | null;
  readonly fileName?: string | null;
  readonly fileSize?: number | null;
}

export type CoverValidationResult =
  | {
      readonly ok: true;
      readonly mimeType: AllowedCoverMimeType;
      readonly extension: 'jpg' | 'png' | 'webp';
    }
  | { readonly ok: false; readonly error: string };

export function validateCoverCandidate(
  candidate: CoverCandidate
): CoverValidationResult {
  const normalizedMime = normalizeCoverMimeType(
    candidate.mimeType,
    candidate.fileName ?? candidate.uri
  );

  if (!normalizedMime) {
    return {
      ok: false,
      error: 'Formato inválido. Envie uma imagem JPG, PNG ou WebP.',
    };
  }

  if (
    typeof candidate.fileSize === 'number' &&
    candidate.fileSize > COVER_MAX_BYTES
  ) {
    return {
      ok: false,
      error: 'A imagem deve ter no máximo 2 MB.',
    };
  }

  return {
    ok: true,
    mimeType: normalizedMime,
    extension: getCoverExtensionForMime(normalizedMime),
  };
}

export function formatFileSizePtBr(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function formatRatingPtBr(nota: number): string {
  return nota.toFixed(1).replace('.', ',');
}

export function isValidHalfStepRating(nota: number): boolean {
  if (!Number.isFinite(nota)) return false;
  if (nota < 0.5 || nota > 5) return false;
  return Math.round(nota * 10) % 5 === 0 && Math.abs(nota * 10 - Math.round(nota * 10)) < 1e-6;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isRealCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function parsePrecisionDate(input: {
  readonly precisao: DataPrecisao;
  readonly dia?: string;
  readonly mes?: string;
  readonly ano?: string;
}): { readonly ok: true; readonly date: string | null } | { readonly ok: false; readonly error: string } {
  if (input.precisao === 'desconhecida') {
    return { ok: true, date: null };
  }

  const anoNum = Number((input.ano ?? '').trim());
  if (!Number.isInteger(anoNum) || anoNum < 1900 || anoNum > 2100) {
    return {
      ok: false,
      error: 'Informe um ano válido entre 1900 e 2100.',
    };
  }

  if (input.precisao === 'ano') {
    return { ok: true, date: `${anoNum}-01-01` };
  }

  const mesNum = Number((input.mes ?? '').trim());
  if (!Number.isInteger(mesNum) || mesNum < 1 || mesNum > 12) {
    return {
      ok: false,
      error: 'Informe um mês válido (1 a 12).',
    };
  }

  if (input.precisao === 'mes') {
    return { ok: true, date: `${anoNum}-${pad2(mesNum)}-01` };
  }

  const diaNum = Number((input.dia ?? '').trim());
  if (
    !Number.isInteger(diaNum) ||
    !isRealCalendarDate(anoNum, mesNum, diaNum)
  ) {
    return {
      ok: false,
      error: 'Informe uma data válida no calendário.',
    };
  }

  return { ok: true, date: `${anoNum}-${pad2(mesNum)}-${pad2(diaNum)}` };
}

const itemTipoSchema = z.enum(['livro', 'filme', 'serie', 'jogo', 'curso']);
const statusSchema = z.enum([
  'quero_consumir',
  'em_andamento',
  'pausado',
  'concluido',
  'desistido',
]);
const unidadeSchema = z.enum([
  'paginas',
  'porcentagem',
  'episodios',
  'visto',
  'horas',
  'modulos',
]);
const precisaoSchema = z.enum(['dia', 'mes', 'ano', 'desconhecida']);
const fonteExternaSchema = z.enum(CATALOG_FONTES);

export interface CreateItemFormValues {
  readonly tipo: ItemTipo;
  readonly titulo: string;
  readonly status: StatusKey;
  readonly totalText?: string;
  readonly unidade?: ItemUnidade | null;
  readonly inicioPrecisao?: DataPrecisao;
  readonly inicioDia?: string;
  readonly inicioMes?: string;
  readonly inicioAno?: string;
  readonly nota?: number | null;
  readonly privado?: boolean;
  readonly fonteExterna?: CatalogFonte | null;
  readonly externalId?: string | null;
  readonly capaExternaUrl?: string | null;
  readonly criadorTexto?: string;
  readonly duracaoMinutosText?: string;
}

export interface ValidatedCreateItemPayload {
  readonly tipo: ItemTipo;
  readonly titulo: string;
  readonly status: StatusKey;
  readonly total: number | null;
  readonly unidade: ItemUnidade | null;
  readonly inicio: string | null;
  readonly inicioPrecisao: DataPrecisao;
  readonly nota: number | null;
  readonly privado: boolean;
  readonly fonteExterna: CatalogFonte | null;
  readonly externalId: string | null;
  readonly capaExternaUrl: string | null;
  readonly criadorTexto: string | null;
  readonly duracaoMinutos: number | null;
}

export const createItemFormSchema = z
  .object({
    tipo: itemTipoSchema,
    titulo: z
      .string()
      .trim()
      .min(1, 'Informe o título do item.')
      .max(200, 'O título pode ter no máximo 200 caracteres.'),
    status: statusSchema,
    totalText: z.string().optional().default(''),
    unidade: unidadeSchema.nullable().optional().default(null),
    inicioPrecisao: precisaoSchema.optional().default('desconhecida'),
    inicioDia: z.string().optional().default(''),
    inicioMes: z.string().optional().default(''),
    inicioAno: z.string().optional().default(''),
    nota: z.number().nullable().optional().default(null),
    privado: z.boolean().optional().default(false),
    fonteExterna: fonteExternaSchema.nullable().optional().default(null),
    externalId: z.string().nullable().optional().default(null),
    capaExternaUrl: z.string().nullable().optional().default(null),
    criadorTexto: z.string().optional().default(''),
    duracaoMinutosText: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    const trimmedTotal = data.totalText.trim();
    if (trimmedTotal.length > 0) {
      const normalized = trimmedTotal.replace(',', '.');
      if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
        ctx.addIssue({
          code: 'custom',
          path: ['totalText'],
          message: 'Informe um número positivo válido (ex.: 320).',
        });
      } else {
        const parsed = Number(normalized);
        if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 99999999) {
          ctx.addIssue({
            code: 'custom',
            path: ['totalText'],
            message: 'O total deve ser maior que zero.',
          });
        }
      }
    }

    if (data.unidade && !isUnitCompatibleWithTipo(data.tipo, data.unidade)) {
      ctx.addIssue({
        code: 'custom',
        path: ['unidade'],
        message: 'A unidade escolhida não é compatível com o tipo do item.',
      });
    }

    const parsedDate = parsePrecisionDate({
      precisao: data.inicioPrecisao,
      dia: data.inicioDia,
      mes: data.inicioMes,
      ano: data.inicioAno,
    });
    if (!parsedDate.ok) {
      ctx.addIssue({
        code: 'custom',
        path: ['inicioData'],
        message: parsedDate.error,
      });
    }

    if (data.nota !== null && !isValidHalfStepRating(data.nota)) {
      ctx.addIssue({
        code: 'custom',
        path: ['nota'],
        message: 'A nota deve estar entre 0,5 e 5,0 em passos de 0,5.',
      });
    }

    const trimmedExternalId = (data.externalId ?? '').trim();
    const hasFonte = data.fonteExterna !== null;
    const hasExternalId = trimmedExternalId.length > 0;

    if (hasFonte !== hasExternalId) {
      ctx.addIssue({
        code: 'custom',
        path: ['capa'],
        message: 'Os dados da fonte externa estão incompletos.',
      });
    }

    const trimmedCapaExterna = (data.capaExternaUrl ?? '').trim();
    if (trimmedCapaExterna.length > 0) {
      if (!isAllowedExternalCoverUrl(trimmedCapaExterna)) {
        ctx.addIssue({
          code: 'custom',
          path: ['capa'],
          message: 'A URL da capa externa deve usar uma fonte HTTPS permitida.',
        });
      } else if (!hasFonte || !hasExternalId) {
        ctx.addIssue({
          code: 'custom',
          path: ['capa'],
          message: 'Capa externa exige identificação da fonte.',
        });
      }
    }

    const richMeta = validateItemRichMetadata(
      data.tipo,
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
  .transform((data): ValidatedCreateItemPayload => {
    const trimmedTotal = data.totalText.trim();
    const total =
      trimmedTotal.length > 0
        ? Number(trimmedTotal.replace(',', '.'))
        : null;

    const unidade: ItemUnidade | null =
      data.unidade ??
      (total !== null ? ITEM_TIPO_MAP[data.tipo].defaultUnit : null);

    const parsedDate = parsePrecisionDate({
      precisao: data.inicioPrecisao,
      dia: data.inicioDia,
      mes: data.inicioMes,
      ano: data.inicioAno,
    });

    const trimmedExternalId = (data.externalId ?? '').trim();
    const trimmedCapaExterna = (data.capaExternaUrl ?? '').trim();
    const hasPair = data.fonteExterna !== null && trimmedExternalId.length > 0;
    const richMeta = validateItemRichMetadata(
      data.tipo,
      data.criadorTexto,
      data.duracaoMinutosText
    );

    return {
      tipo: data.tipo,
      titulo: data.titulo,
      status: data.status,
      total,
      unidade,
      inicio: parsedDate.ok ? parsedDate.date : null,
      inicioPrecisao: data.inicioPrecisao,
      nota: data.nota,
      privado: data.privado,
      fonteExterna: hasPair ? data.fonteExterna : null,
      externalId: hasPair ? trimmedExternalId : null,
      capaExternaUrl:
        hasPair && trimmedCapaExterna.length > 0 ? trimmedCapaExterna : null,
      criadorTexto: richMeta.criadorTexto,
      duracaoMinutos: richMeta.duracaoMinutos,
    };
  });

export type CreateItemField =
  | 'tipo'
  | 'titulo'
  | 'status'
  | 'totalText'
  | 'unidade'
  | 'inicioData'
  | 'nota'
  | 'capa'
  | 'criadorTexto'
  | 'duracaoMinutosText';

export interface LatestProgressSummary {
  readonly valorAtual: number | null;
  readonly temporada: number | null;
  readonly episodio: number | null;
  readonly data: string;
}

export interface LibraryEntry {
  readonly jornadaId: string;
  readonly itemId: string;
  readonly tipo: ItemTipo;
  readonly titulo: string;
  readonly capaPath: string | null;
  readonly coverUrl: string | null;
  readonly fonteExterna?: CatalogFonte | null;
  readonly externalId?: string | null;
  readonly capaExternaUrl?: string | null;
  readonly criadorTexto?: string | null;
  readonly duracaoMinutos?: number | null;
  readonly total: number | null;
  readonly unidade: ItemUnidade | null;
  readonly status: StatusKey;
  readonly nota: number | null;
  readonly privado: boolean;
  readonly inicio: string | null;
  readonly inicioPrecisao: DataPrecisao;
  readonly fim: string | null;
  readonly fimPrecisao: DataPrecisao;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly latestProgress?: LatestProgressSummary | null;
}

export interface LibraryFilters {
  readonly tipo: 'todos' | ItemTipo;
  readonly status: 'todos' | StatusKey;
  readonly periodo: LibraryPeriod;
  readonly busca: string;
}

export const DEFAULT_LIBRARY_FILTERS: LibraryFilters = {
  tipo: 'todos',
  status: 'todos',
  periodo: 'todos',
  busca: '',
};

function normalizeSearchText(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseIsoDateParts(
  isoDate: string
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  return { year, month, day };
}

function getMondayStartOfWeek(ref: Date): Date {
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  // Segunda-feira = 0, Domingo = 6 (conforme docs/telas.md: semana de segunda a domingo)
  const dayFromMonday = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dayFromMonday);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getSundayEndOfWeek(ref: Date): Date {
  const monday = getMondayStartOfWeek(ref);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  return sunday;
}

function getEntryReferenceDate(entry: LibraryEntry): {
  readonly source: 'date' | 'timestamp';
  readonly iso: string;
  readonly precisao: DataPrecisao;
} {
  if (entry.fim && entry.fimPrecisao !== 'desconhecida') {
    return { source: 'date', iso: entry.fim, precisao: entry.fimPrecisao };
  }
  if (entry.inicio && entry.inicioPrecisao !== 'desconhecida') {
    return { source: 'date', iso: entry.inicio, precisao: entry.inicioPrecisao };
  }
  return { source: 'timestamp', iso: entry.createdAt, precisao: 'dia' };
}

function resolveEntryDateParts(ref: {
  readonly source: 'date' | 'timestamp';
  readonly iso: string;
}): { year: number; month: number; day: number } | null {
  if (ref.source === 'date') {
    return parseIsoDateParts(ref.iso);
  }
  const timestamp = new Date(ref.iso);
  if (Number.isNaN(timestamp.getTime())) {
    return null;
  }
  return {
    year: timestamp.getFullYear(),
    month: timestamp.getMonth() + 1,
    day: timestamp.getDate(),
  };
}

export function matchesLibraryPeriod(
  entry: LibraryEntry,
  periodo: LibraryPeriod,
  referenceDate: Date = new Date()
): boolean {
  if (periodo === 'todos') {
    return true;
  }

  const ref = getEntryReferenceDate(entry);
  const parts = resolveEntryDateParts(ref);
  if (!parts) {
    return false;
  }

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;

  if (periodo === 'ano') {
    return parts.year === refYear;
  }

  if (periodo === 'ano_passado') {
    return parts.year === refYear - 1;
  }

  if (periodo === 'mes') {
    if (ref.precisao === 'ano') {
      return false;
    }
    return parts.year === refYear && parts.month === refMonth;
  }

  // periodo === 'semana' (segunda a domingo)
  if (ref.precisao !== 'dia') {
    return false;
  }

  const entryDate = new Date(parts.year, parts.month - 1, parts.day, 12, 0, 0);
  const weekStart = getMondayStartOfWeek(referenceDate);
  const weekEnd = getSundayEndOfWeek(referenceDate);
  return entryDate >= weekStart && entryDate <= weekEnd;
}

export function filterLibraryEntries(
  entries: readonly LibraryEntry[],
  filters: LibraryFilters,
  referenceDate: Date = new Date()
): LibraryEntry[] {
  const normalizedQuery = normalizeSearchText(filters.busca);

  return entries.filter((entry) => {
    if (filters.tipo !== 'todos' && entry.tipo !== filters.tipo) {
      return false;
    }
    if (filters.status !== 'todos' && entry.status !== filters.status) {
      return false;
    }
    if (!matchesLibraryPeriod(entry, filters.periodo, referenceDate)) {
      return false;
    }
    if (
      normalizedQuery.length > 0 &&
      !normalizeSearchText(entry.titulo).includes(normalizedQuery)
    ) {
      return false;
    }
    return true;
  });
}

export function hasActiveLibraryFilters(filters: LibraryFilters): boolean {
  return (
    filters.tipo !== 'todos' ||
    filters.status !== 'todos' ||
    filters.periodo !== 'todos' ||
    filters.busca.trim().length > 0
  );
}
