import { z } from 'zod';

import type { ItemTipo, ItemUnidade } from './library-schemas';

export type CatalogFonte = 'tmdb' | 'google_books' | 'open_library' | 'rawg';
export type CatalogMediaType = Exclude<ItemTipo, 'curso'>;
export type CatalogUnidade = Extract<
  ItemUnidade,
  'paginas' | 'episodios' | 'visto' | 'horas'
>;

export const CATALOG_MIN_QUERY_LENGTH = 2;
export const CATALOG_AUTO_DEBOUNCE_MIN_LENGTH = 3;
export const CATALOG_DEBOUNCE_MS = 450;
export const EXTERNAL_COVER_MAX_LENGTH = 2048;
export const ITEM_CREATOR_MAX_LENGTH = 160;
export const ITEM_DURATION_MAX_MINUTES = 10000;

export interface CreatorFieldMeta {
  readonly label: string;
  readonly placeholder: string;
}

export function getCreatorFieldMeta(tipo: ItemTipo): CreatorFieldMeta | null {
  switch (tipo) {
    case 'livro':
      return { label: 'Autor', placeholder: 'Ex.: Frank Herbert' };
    case 'filme':
      return { label: 'Diretor', placeholder: 'Ex.: Denis Villeneuve' };
    case 'serie':
      return {
        label: 'Diretor / Produtor',
        placeholder: 'Ex.: Dan Erickson',
      };
    case 'curso':
      return {
        label: 'Instrutor / Plataforma',
        placeholder: 'Ex.: Alura, Rocketseat...',
      };
    case 'jogo':
      return null;
  }
}

export function supportsDurationField(tipo: ItemTipo): boolean {
  return tipo === 'filme' || tipo === 'serie';
}

export function formatDurationMinutesPtBr(
  minutes: number | null | undefined,
  tipo: ItemTipo
): string | null {
  if (
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    return null;
  }
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  const formatted =
    hours > 0
      ? mins > 0
        ? `${hours}h ${mins}min`
        : `${hours}h`
      : `${mins}min`;

  if (tipo === 'serie') {
    return `~${formatted}/ep.`;
  }
  return formatted;
}

/**
 * Validação compartilhada de criador_texto e duracao_minutosText
 * entre Adicionar (library-schemas) e Detalhe (journey-schemas).
 */
export function validateItemRichMetadata(
  tipo: ItemTipo,
  criadorTexto: string,
  duracaoMinutosText: string
): {
  readonly criadorError?: string;
  readonly duracaoError?: string;
  readonly criadorTexto: string | null;
  readonly duracaoMinutos: number | null;
} {
  const trimmedCriador = criadorTexto.trim();
  const criadorError =
    trimmedCriador.length > ITEM_CREATOR_MAX_LENGTH
      ? `Use no máximo ${ITEM_CREATOR_MAX_LENGTH} caracteres.`
      : undefined;

  let duracaoError: string | undefined;
  let duracaoMinutos: number | null = null;
  const trimmedDuracao = duracaoMinutosText.trim();
  if (supportsDurationField(tipo) && trimmedDuracao.length > 0) {
    if (!/^\d+$/.test(trimmedDuracao)) {
      duracaoError = 'Informe a duração em minutos (número inteiro positivo).';
    } else {
      const parsedDur = Number(trimmedDuracao);
      if (
        !Number.isSafeInteger(parsedDur) ||
        parsedDur < 1 ||
        parsedDur > ITEM_DURATION_MAX_MINUTES
      ) {
        duracaoError = `Informe uma duração entre 1 e ${ITEM_DURATION_MAX_MINUTES} minutos.`;
      } else {
        duracaoMinutos = parsedDur;
      }
    }
  }

  return {
    criadorError,
    duracaoError,
    criadorTexto: trimmedCriador.length > 0 ? trimmedCriador : null,
    duracaoMinutos,
  };
}

export const ALLOWED_EXTERNAL_COVER_HOSTS = new Set<string>([
  'image.tmdb.org',
  'books.google.com',
  'books.googleusercontent.com',
  'covers.openlibrary.org',
  'media.rawg.io',
]);

export const CATALOG_FONTES = [
  'tmdb',
  'google_books',
  'open_library',
  'rawg',
] as const;

export const CATALOG_MEDIA_TYPES = [
  'livro',
  'filme',
  'serie',
  'jogo',
] as const;

export const CATALOG_SOURCE_LABELS: Record<CatalogFonte, string> = {
  tmdb: 'TMDB',
  google_books: 'Google Books',
  open_library: 'Open Library',
  rawg: 'RAWG',
};

export const TMDB_ATTRIBUTION = {
  label: 'TMDB',
  text: 'Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.',
  url: 'https://www.themoviedb.org',
} as const;

export const RAWG_ATTRIBUTION = {
  prefix: 'Dados de jogos fornecidos por ',
  label: 'RAWG',
  url: 'https://rawg.io',
} as const;

export function isCatalogMediaType(tipo: ItemTipo): tipo is CatalogMediaType {
  return tipo !== 'curso';
}

export function isAllowedExternalCoverUrl(raw: string | null | undefined): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > EXTERNAL_COVER_MAX_LENGTH || /\s/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return ALLOWED_EXTERNAL_COVER_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function isHttpsExternalCoverUrl(raw: string | null | undefined): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= EXTERNAL_COVER_MAX_LENGTH &&
    /^https:\/\/\S+$/.test(trimmed)
  );
}

/**
 * Regra única de prioridade de capa:
 * 1. Capa própria do usuário (URL assinada de `itens.capa`)
 * 2. Capa externa HTTPS validada (`itens.capa_externa_url`)
 * 3. `null` (placeholder editorial)
 */
export function resolveItemCoverUrl(
  signedOwnCoverUrl: string | null | undefined,
  externalCoverUrl: string | null | undefined
): string | null {
  if (signedOwnCoverUrl && signedOwnCoverUrl.trim().length > 0) {
    return signedOwnCoverUrl;
  }
  if (externalCoverUrl && isAllowedExternalCoverUrl(externalCoverUrl)) {
    return externalCoverUrl.trim();
  }
  return null;
}

export const catalogFonteSchema = z.enum(CATALOG_FONTES);
export const catalogMediaTypeSchema = z.enum(CATALOG_MEDIA_TYPES);
export const catalogUnidadeSchema = z.enum([
  'paginas',
  'episodios',
  'visto',
  'horas',
]);

export const catalogItemSchema = z.object({
  fonte: catalogFonteSchema,
  externalId: z.string().trim().min(1).max(200),
  tipo: catalogMediaTypeSchema,
  titulo: z.string().trim().min(1).max(200),
  subtitulo: z.string().trim().max(160).nullable().optional().default(null),
  ano: z.number().int().min(1800).max(2100).nullable().optional().default(null),
  capaUrl: z
    .string()
    .nullable()
    .optional()
    .transform((val) => (val && isAllowedExternalCoverUrl(val) ? val.trim() : null)),
  totalSugerido: z
    .number()
    .int()
    .positive()
    .max(100000)
    .nullable()
    .optional()
    .default(null),
  unidadeSugerida: catalogUnidadeSchema,
  criadorTexto: z
    .string()
    .trim()
    .max(ITEM_CREATOR_MAX_LENGTH)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null))
    .default(null),
  duracaoMinutos: z
    .number()
    .int()
    .positive()
    .max(ITEM_DURATION_MAX_MINUTES)
    .nullable()
    .optional()
    .default(null),
});

export type CatalogItem = z.infer<typeof catalogItemSchema>;

export const catalogSearchQuerySchema = z
  .string()
  .trim()
  .min(
    CATALOG_MIN_QUERY_LENGTH,
    `Digite pelo menos ${CATALOG_MIN_QUERY_LENGTH} caracteres para buscar.`
  )
  .max(120, 'A busca pode ter no máximo 120 caracteres.');

export const catalogSearchResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    results: z.array(catalogItemSchema),
    sourceStatus: z.enum(['ok', 'missing_key']).optional().default('ok'),
    message: z.string().optional(),
  }),
  z.object({
    ok: z.literal(false),
    code: z.enum(['rate_limited', 'upstream_error', 'missing_key']).optional(),
    error: z.string(),
  }),
]);

export const catalogDetailResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    item: catalogItemSchema,
    cached: z.boolean().optional(),
  }),
  z.object({
    ok: z.literal(false),
    code: z.enum(['rate_limited', 'upstream_error', 'missing_key']).optional(),
    error: z.string(),
  }),
]);
