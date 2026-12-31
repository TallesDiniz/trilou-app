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
