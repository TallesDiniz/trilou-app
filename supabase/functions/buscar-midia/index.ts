import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 dias
const UPSTREAM_TIMEOUT_MS = 8000;
const MAX_RESULTS = 8;

const ALLOWED_COVER_HOSTS = new Set([
  'image.tmdb.org',
  'books.google.com',
  'books.googleusercontent.com',
  'covers.openlibrary.org',
  'media.rawg.io',
]);

type CatalogFonte = 'tmdb' | 'google_books' | 'open_library' | 'rawg';
type CatalogMediaType = 'livro' | 'filme' | 'serie' | 'jogo';
type CatalogUnidade = 'paginas' | 'episodios' | 'visto' | 'horas';

interface CatalogItemPayload {
  fonte: CatalogFonte;
  externalId: string;
  tipo: CatalogMediaType;
  titulo: string;
  subtitulo: string | null;
  ano: number | null;
  capaUrl: string | null;
  totalSugerido: number | null;
  unidadeSugerida: CatalogUnidade;
  criadorTexto: string | null;
  duracaoMinutos: number | null;
}

class UpstreamError extends Error {
  readonly code: 'rate_limited' | 'upstream_error';
  constructor(code: 'rate_limited' | 'upstream_error', message: string) {
    super(message);
    this.code = code;
  }
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function sanitizeExternalCoverUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let candidate = raw.trim();
  if (!candidate) return null;

  // Google Books costuma retornar thumbnail em http://
  if (
    candidate.startsWith('http://books.google.com/') ||
    candidate.startsWith('http://books.googleusercontent.com/')
  ) {
    candidate = `https://${candidate.slice('http://'.length)}`;
  }

  if (candidate.length > 2048 || /\s/.test(candidate)) return null;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_COVER_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractYear(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isInteger(raw) && raw >= 1800 && raw <= 2100) {
    return raw;
  }
  if (typeof raw !== 'string') return null;
  const match = /\b(18\d{2}|19\d{2}|20\d{2}|2100)\b/.exec(raw);
  if (!match) return null;
  return Number(match[1]);
}

function toPositiveInteger(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const rounded = Math.round(raw);
  return rounded > 0 && rounded <= 100000 ? rounded : null;
}

function trimText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen).trim();
}

async function fetchJsonWithTimeout(
  url: string,
  headers?: Record<string, string>
): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    throw new UpstreamError(
      'upstream_error',
      'Tempo esgotado ao consultar o catálogo externo. Você pode preencher manualmente.'
    );
  }

  if (response.status === 429) {
    throw new UpstreamError(
      'rate_limited',
      'Limite temporário de consultas atingido. Tente novamente em instantes ou preencha manualmente.'
    );
  }

  if (!response.ok) {
    throw new UpstreamError(
      'upstream_error',
      'Não foi possível consultar o catálogo externo agora. Você pode preencher manualmente.'
    );
  }

  try {
    const data = await response.json();
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  } catch {
    throw new UpstreamError(
      'upstream_error',
      'Resposta inválida do catálogo externo. Você pode preencher manualmente.'
    );
  }
}

function buildTmdbRequest(
  path: string,
  apiKey: string,
  params?: Record<string, string>
): { url: string; headers: Record<string, string> } {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  url.searchParams.set('language', 'pt-BR');
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, v);
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (apiKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else {
    url.searchParams.set('api_key', apiKey);
  }

  return { url: url.toString(), headers };
}

function isMediaType(value: unknown): value is CatalogMediaType {
  return (
    value === 'livro' ||
    value === 'filme' ||
    value === 'serie' ||
    value === 'jogo'
  );
}

function isFonte(value: unknown): value is CatalogFonte {
  return (
    value === 'tmdb' ||
    value === 'google_books' ||
    value === 'open_library' ||
    value === 'rawg'
  );
}

function isValidExternalIdForSource(fonte: CatalogFonte, id: string): boolean {
  if (fonte === 'tmdb' || fonte === 'rawg') {
    return /^\d{1,20}$/.test(id);
  }
  if (fonte === 'google_books') {
    return /^[a-zA-Z0-9_-]{1,64}$/.test(id);
  }
  // open_library: Work ID (ex.: OL12345W)
  return /^OL\d{1,20}[A-Z]$/i.test(id);
}

function isFonteCompatibleWithTipo(fonte: CatalogFonte, tipo: CatalogMediaType): boolean {
  if (fonte === 'tmdb') return tipo === 'filme' || tipo === 'serie';
  if (fonte === 'google_books' || fonte === 'open_library') return tipo === 'livro';
  if (fonte === 'rawg') return tipo === 'jogo';
  return false;
}

const TMDB_POSTER_PATH_REGEX = /^\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i;

function buildTmdbPosterUrl(rawPosterPath: unknown): string | null {
  if (typeof rawPosterPath !== 'string') return null;
  const trimmed = rawPosterPath.trim();
  if (!TMDB_POSTER_PATH_REGEX.test(trimmed)) return null;
  return sanitizeExternalCoverUrl(`https://image.tmdb.org/t/p/w500${trimmed}`);
}

function toPositiveDurationMinutes(raw: unknown): number | null {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return null;
  const rounded = Math.round(raw);
  return rounded > 0 && rounded <= 10000 ? rounded : null;
}

function joinUniqueNames(names: readonly unknown[], maxCount = 2): string | null {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of names) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(trimmed);
    if (unique.length >= maxCount) break;
  }
  return unique.length > 0 ? trimText(unique.join(', '), 160) : null;
}

function extractTmdbSeriesEpisodeMinutes(raw: unknown): number | null {
  if (!Array.isArray(raw)) return null;
  const valid = raw
    .map(toPositiveDurationMinutes)
    .filter((n): n is number => n !== null);
  if (valid.length === 0) return null;
  const avg = Math.round(valid.reduce((sum, n) => sum + n, 0) / valid.length);
  return toPositiveDurationMinutes(avg);
}

function extractTmdbCreator(
  tipo: 'filme' | 'serie',
  rec: Record<string, unknown>
): string | null {
  const credits =
    rec.credits && typeof rec.credits === 'object'
      ? (rec.credits as Record<string, unknown>)
      : null;
  const crew = Array.isArray(credits?.crew) ? credits.crew : [];

  if (tipo === 'filme') {
    const directors = crew
      .filter(
        (m): m is Record<string, unknown> =>
          Boolean(m && typeof m === 'object' && (m as Record<string, unknown>).job === 'Director')
      )
      .map((m) => m.name);
    return joinUniqueNames(directors, 2);
  }

  // Série: prioriza created_by; fallback para Executive Producer / Director em credits.crew
  const createdBy = Array.isArray(rec.created_by)
    ? rec.created_by
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
        .map((c) => c.name)
    : [];
  const fromCreatedBy = joinUniqueNames(createdBy, 2);
  if (fromCreatedBy) return fromCreatedBy;

  const execProducers = crew
    .filter(
      (m): m is Record<string, unknown> =>
        Boolean(m && typeof m === 'object' && (m as Record<string, unknown>).job === 'Executive Producer')
    )
    .map((m) => m.name);
  const directors = crew
    .filter(
      (m): m is Record<string, unknown> =>
        Boolean(m && typeof m === 'object' && (m as Record<string, unknown>).job === 'Director')
    )
    .map((m) => m.name);
  return joinUniqueNames([...execProducers, ...directors], 2);
}

function hasRichMetadataKeys(payload: unknown, tipo: CatalogMediaType): boolean {
  if (!payload || typeof payload !== 'object') return false;
  if (tipo === 'jogo') return true;
  const obj = payload as Record<string, unknown>;
  return (
    Object.prototype.hasOwnProperty.call(obj, 'criadorTexto') &&
    Object.prototype.hasOwnProperty.call(obj, 'duracaoMinutos')
  );
}

async function searchTmdb(
  tipo: 'filme' | 'serie',
  query: string,
  apiKey: string
): Promise<CatalogItemPayload[]> {
  const endpoint = tipo === 'filme' ? '/search/movie' : '/search/tv';
  const req = buildTmdbRequest(endpoint, apiKey, {
    query,
    include_adult: 'false',
    page: '1',
  });
  const data = await fetchJsonWithTimeout(req.url, req.headers);
  const rawResults = Array.isArray(data.results) ? data.results : [];

  const items: CatalogItemPayload[] = [];
  for (const row of rawResults) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;
    const id =
      typeof rec.id === 'number' && Number.isSafeInteger(rec.id) && rec.id > 0
        ? String(rec.id)
        : '';
    const titulo = trimText(tipo === 'filme' ? rec.title : rec.name, 200);
    if (!id || !titulo) continue;

    const originalTitle = trimText(
      tipo === 'filme' ? rec.original_title : rec.original_name,
      160
    );
    const capaUrl = buildTmdbPosterUrl(rec.poster_path);

    items.push({
      fonte: 'tmdb',
      externalId: id,
      tipo,
      titulo,
      subtitulo:
        originalTitle && originalTitle.toLowerCase() !== titulo.toLowerCase()
          ? originalTitle
          : null,
      ano: extractYear(tipo === 'filme' ? rec.release_date : rec.first_air_date),
      capaUrl,
      totalSugerido: null,
      unidadeSugerida: tipo === 'filme' ? 'visto' : 'episodios',
      criadorTexto: null,
      duracaoMinutos: null,
    });

    if (items.length >= MAX_RESULTS) break;
  }

  return items;
}

async function fetchTmdbDetail(
  tipo: 'filme' | 'serie',
  externalId: string,
  apiKey: string
): Promise<CatalogItemPayload> {
  const endpoint = tipo === 'filme' ? `/movie/${externalId}` : `/tv/${externalId}`;
  const req = buildTmdbRequest(endpoint, apiKey, {
    append_to_response: 'credits',
  });
  const rec = await fetchJsonWithTimeout(req.url, req.headers);

  const titulo = trimText(tipo === 'filme' ? rec.title : rec.name, 200);
  if (!titulo) {
    throw new UpstreamError('upstream_error', 'Obra não encontrada no TMDB.');
  }

  const originalTitle = trimText(
    tipo === 'filme' ? rec.original_title : rec.original_name,
    160
  );
  const capaUrl = buildTmdbPosterUrl(rec.poster_path);

  return {
    fonte: 'tmdb',
    externalId,
    tipo,
    titulo,
    subtitulo:
      originalTitle && originalTitle.toLowerCase() !== titulo.toLowerCase()
        ? originalTitle
        : null,
    ano: extractYear(tipo === 'filme' ? rec.release_date : rec.first_air_date),
    capaUrl,
    totalSugerido:
      tipo === 'serie' ? toPositiveInteger(rec.number_of_episodes) : null,
    unidadeSugerida: tipo === 'filme' ? 'visto' : 'episodios',
    criadorTexto: extractTmdbCreator(tipo, rec),
    duracaoMinutos:
      tipo === 'filme'
        ? toPositiveDurationMinutes(rec.runtime)
        : extractTmdbSeriesEpisodeMinutes(rec.episode_run_time),
  };
}

function mapGoogleBookVolume(rec: Record<string, unknown>): CatalogItemPayload | null {
  const id = trimText(rec.id, 64);
  const info =
    rec.volumeInfo && typeof rec.volumeInfo === 'object'
      ? (rec.volumeInfo as Record<string, unknown>)
      : null;
  if (!id || !info) return null;

  const titulo = trimText(info.title, 200);
  if (!titulo) return null;

  const authors = Array.isArray(info.authors)
    ? info.authors.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
    : [];
  const subtitulo = authors.length > 0 ? trimText(authors.slice(0, 2).join(', '), 160) : null;

  const imageLinks =
    info.imageLinks && typeof info.imageLinks === 'object'
      ? (info.imageLinks as Record<string, unknown>)
      : null;
  const rawThumb =
    (typeof imageLinks?.thumbnail === 'string' && imageLinks.thumbnail) ||
    (typeof imageLinks?.smallThumbnail === 'string' && imageLinks.smallThumbnail) ||
    null;

  let cleanedThumb = rawThumb;
  if (cleanedThumb) {
    try {
      const parsedThumb = new URL(cleanedThumb);
      if (parsedThumb.searchParams.get('edge') === 'curl') {
        parsedThumb.searchParams.delete('edge');
      }
      cleanedThumb = parsedThumb.toString();
    } catch {
      cleanedThumb = rawThumb;
    }
  }

  return {
    fonte: 'google_books',
    externalId: id,
    tipo: 'livro',
    titulo,
    subtitulo,
    ano: extractYear(info.publishedDate),
    capaUrl: sanitizeExternalCoverUrl(cleanedThumb),
    totalSugerido: toPositiveInteger(info.pageCount),
    unidadeSugerida: 'paginas',
    criadorTexto: subtitulo,
    duracaoMinutos: null,
  };
}

async function searchGoogleBooks(
  query: string,
  optionalKey?: string
): Promise<CatalogItemPayload[]> {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', query);
  url.searchParams.set('maxResults', String(MAX_RESULTS));
  url.searchParams.set('printType', 'books');
  if (optionalKey) {
    url.searchParams.set('key', optionalKey);
  }

  const data = await fetchJsonWithTimeout(url.toString(), {
    Accept: 'application/json',
  });
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: CatalogItemPayload[] = [];
  for (const row of rawItems) {
    if (!row || typeof row !== 'object') continue;
    const mapped = mapGoogleBookVolume(row as Record<string, unknown>);
    if (mapped) {
      items.push(mapped);
    }
    if (items.length >= MAX_RESULTS) break;
  }
  return items;
}

async function fetchGoogleBookDetail(
  externalId: string,
  optionalKey?: string
): Promise<CatalogItemPayload> {
  const url = new URL(
    `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(externalId)}`
  );
  if (optionalKey) {
    url.searchParams.set('key', optionalKey);
  }
  const rec = await fetchJsonWithTimeout(url.toString(), {
    Accept: 'application/json',
  });
  const mapped = mapGoogleBookVolume(rec);
  if (!mapped) {
    throw new UpstreamError('upstream_error', 'Livro não encontrado no Google Books.');
  }
  return mapped;
}

async function searchOpenLibrary(query: string): Promise<CatalogItemPayload[]> {
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(MAX_RESULTS));
  url.searchParams.set(
    'fields',
    'key,title,author_name,first_publish_year,number_of_pages_median,cover_i'
  );

  const data = await fetchJsonWithTimeout(url.toString(), {
    Accept: 'application/json',
  });
  const docs = Array.isArray(data.docs) ? data.docs : [];
  const items: CatalogItemPayload[] = [];
  for (const row of docs) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;
    const rawKey = typeof rec.key === 'string' ? rec.key : '';
    const externalId = rawKey.replace(/^\/works\//, '').trim().toUpperCase();
    const titulo = trimText(rec.title, 200);
    if (!/^OL\d{1,20}[A-Z]$/i.test(externalId) || !titulo) continue;

    const authors = Array.isArray(rec.author_name)
      ? rec.author_name.filter((a): a is string => typeof a === 'string' && a.trim().length > 0)
      : [];
    const coverId = toPositiveInteger(rec.cover_i);
    const capaUrl = coverId
      ? sanitizeExternalCoverUrl(
          `https://covers.openlibrary.org/b/id/${coverId}-M.jpg?default=false`
        )
      : null;

    const olAuthors =
      authors.length > 0 ? trimText(authors.slice(0, 2).join(', '), 160) : null;

    items.push({
      fonte: 'open_library',
      externalId,
      tipo: 'livro',
      titulo,
      subtitulo: olAuthors,
      ano: extractYear(rec.first_publish_year),
      capaUrl,
      totalSugerido: toPositiveInteger(rec.number_of_pages_median),
      unidadeSugerida: 'paginas',
      criadorTexto: olAuthors,
      duracaoMinutos: null,
    });
    if (items.length >= MAX_RESULTS) break;
  }

  // Prioriza livros com capa mantendo a ordem relativa da Open Library dentro de cada grupo
  return [
    ...items.filter((item) => item.capaUrl !== null),
    ...items.filter((item) => item.capaUrl === null),
  ];
}

async function fetchOpenLibraryDetail(
  externalId: string
): Promise<CatalogItemPayload> {
  const workData = await fetchJsonWithTimeout(
    `https://openlibrary.org/works/${encodeURIComponent(externalId)}.json`,
    { Accept: 'application/json' }
  );
  const titulo = trimText(workData.title, 200);
  if (!titulo) {
    throw new UpstreamError('upstream_error', 'Livro não encontrado na Open Library.');
  }

  const covers = Array.isArray(workData.covers) ? workData.covers : [];
  const firstCoverId = covers.map(toPositiveInteger).find((id) => id !== null) ?? null;
  const capaUrl = firstCoverId
    ? sanitizeExternalCoverUrl(
        `https://covers.openlibrary.org/b/id/${firstCoverId}-M.jpg?default=false`
      )
    : null;

  return {
    fonte: 'open_library',
    externalId,
    tipo: 'livro',
    titulo,
    subtitulo: null,
    ano: extractYear(workData.first_publish_date),
    capaUrl,
    totalSugerido: null,
    unidadeSugerida: 'paginas',
    criadorTexto: null,
    duracaoMinutos: null,
  };
}

async function searchRawg(
  query: string,
  apiKey: string
): Promise<CatalogItemPayload[]> {
  const url = new URL('https://api.rawg.io/api/games');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('search', query);
  url.searchParams.set('page_size', String(MAX_RESULTS));

  const data = await fetchJsonWithTimeout(url.toString(), {
    Accept: 'application/json',
  });
  const rawResults = Array.isArray(data.results) ? data.results : [];
  const items: CatalogItemPayload[] = [];
  for (const row of rawResults) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;
    const id =
      typeof rec.id === 'number' && Number.isSafeInteger(rec.id) && rec.id > 0
        ? String(rec.id)
        : '';
    const titulo = trimText(rec.name, 200);
    if (!id || !titulo) continue;

    const genres = Array.isArray(rec.genres)
      ? rec.genres
          .map((g) =>
            g && typeof g === 'object' ? trimText((g as Record<string, unknown>).name, 40) : ''
          )
          .filter(Boolean)
      : [];

    items.push({
      fonte: 'rawg',
      externalId: id,
      tipo: 'jogo',
      titulo,
      subtitulo: genres.length > 0 ? genres.slice(0, 2).join(', ') : null,
      ano: extractYear(rec.released),
      capaUrl: sanitizeExternalCoverUrl(rec.background_image),
      totalSugerido: toPositiveInteger(rec.playtime),
      unidadeSugerida: 'horas',
      criadorTexto: null,
      duracaoMinutos: null,
    });
    if (items.length >= MAX_RESULTS) break;
  }

  return items;
}

async function fetchRawgDetail(
  externalId: string,
  apiKey: string
): Promise<CatalogItemPayload> {
  const url = new URL(`https://api.rawg.io/api/games/${encodeURIComponent(externalId)}`);
  url.searchParams.set('key', apiKey);

  const rec = await fetchJsonWithTimeout(url.toString(), {
    Accept: 'application/json',
  });
  const titulo = trimText(rec.name, 200);
  if (!titulo) {
    throw new UpstreamError('upstream_error', 'Jogo não encontrado no RAWG.');
  }

  const genres = Array.isArray(rec.genres)
    ? rec.genres
        .map((g) =>
          g && typeof g === 'object' ? trimText((g as Record<string, unknown>).name, 40) : ''
        )
        .filter(Boolean)
    : [];

  return {
    fonte: 'rawg',
    externalId,
    tipo: 'jogo',
    titulo,
    subtitulo: genres.length > 0 ? genres.slice(0, 2).join(', ') : null,
    ano: extractYear(rec.released),
    capaUrl: sanitizeExternalCoverUrl(rec.background_image),
    totalSugerido: toPositiveInteger(rec.playtime),
    unidadeSugerida: 'horas',
    criadorTexto: null,
    duracaoMinutos: null,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Método não permitido.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { ok: false, error: 'Configuração interna do servidor incompleta.' },
      500
    );
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return jsonResponse({ ok: false, error: 'Sessão ausente ou inválida.' }, 401);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const {
    data: { user },
    error: userError,
  } = await adminClient.auth.getUser(token);

  if (userError || !user) {
    return jsonResponse({ ok: false, error: 'Não autenticado.' }, 401);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object') {
      return jsonResponse({ ok: false, error: 'Corpo da requisição inválido.' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const action = body.action;

  if (action === 'search') {
    const tipo = body.tipo;
    const rawQuery = typeof body.query === 'string' ? body.query.trim() : '';
    if (!isMediaType(tipo)) {
      return jsonResponse({ ok: false, error: 'Tipo de mídia inválido.' }, 400);
    }
    if (rawQuery.length < 2 || rawQuery.length > 120) {
      return jsonResponse(
        { ok: false, error: 'Digite entre 2 e 120 caracteres para buscar.' },
        400
      );
    }

    try {
      if (tipo === 'filme' || tipo === 'serie') {
        const tmdbKey = Deno.env.get('TMDB_API_KEY')?.trim();
        if (!tmdbKey) {
          return jsonResponse({
            ok: true,
            results: [],
            sourceStatus: 'missing_key',
            message:
              'Busca automática de filmes e séries ainda não configurada. Você pode cadastrar manualmente.',
          });
        }
        const results = await searchTmdb(tipo, rawQuery, tmdbKey);
        return jsonResponse({ ok: true, results, sourceStatus: 'ok' });
      }

      if (tipo === 'jogo') {
        const rawgKey = Deno.env.get('RAWG_API_KEY')?.trim();
        if (!rawgKey) {
          return jsonResponse({
            ok: true,
            results: [],
            sourceStatus: 'missing_key',
            message:
              'Busca automática de jogos ainda não configurada. Você pode cadastrar manualmente.',
          });
        }
        const results = await searchRawg(rawQuery, rawgKey);
        return jsonResponse({ ok: true, results, sourceStatus: 'ok' });
      }

      // Livros: Google Books + fallback automático para Open Library
      const googleBooksKey = Deno.env.get('GOOGLE_BOOKS_API_KEY')?.trim();
      let results: CatalogItemPayload[] = [];
      let googleFailed: UpstreamError | null = null;

      try {
        results = await searchGoogleBooks(rawQuery, googleBooksKey || undefined);
      } catch (err) {
        googleFailed =
          err instanceof UpstreamError
            ? err
            : new UpstreamError(
                'upstream_error',
                'Não foi possível consultar o catálogo de livros.'
              );
      }

      if (results.length === 0) {
        try {
          results = await searchOpenLibrary(rawQuery);
        } catch (err) {
          if (googleFailed) {
            throw err instanceof UpstreamError ? err : googleFailed;
          }
          throw err;
        }
      }

      return jsonResponse({ ok: true, results, sourceStatus: 'ok' });
    } catch (err) {
      if (err instanceof UpstreamError) {
        return jsonResponse({ ok: false, code: err.code, error: err.message });
      }
      return jsonResponse({
        ok: false,
        code: 'upstream_error',
        error: 'Não foi possível consultar o catálogo agora. Você pode preencher manualmente.',
      });
    }
  }

  if (action === 'detail') {
    const fonte = body.fonte;
    const tipo = body.tipo;
    const rawExternalId =
      typeof body.externalId === 'string' ? body.externalId.trim() : '';
    const externalId =
      fonte === 'open_library' ? rawExternalId.toUpperCase() : rawExternalId;

    if (
      !isFonte(fonte) ||
      !isMediaType(tipo) ||
      !isFonteCompatibleWithTipo(fonte, tipo) ||
      !isValidExternalIdForSource(fonte, externalId)
    ) {
      return jsonResponse({ ok: false, error: 'Identificador de catálogo inválido.' }, 400);
    }

    // 1. Consulta cache lazy (TTL de 30 dias)
    const { data: cachedRow } = await adminClient
      .from('catalogo_cache')
      .select('payload_json, atualizado_em')
      .eq('fonte', fonte)
      .eq('external_id', externalId)
      .eq('tipo', tipo)
      .maybeSingle();

    if (cachedRow?.payload_json && cachedRow.atualizado_em) {
      const updatedAtMs = Date.parse(cachedRow.atualizado_em);
      const isFresh =
        Number.isFinite(updatedAtMs) && Date.now() - updatedAtMs < CACHE_TTL_MS;
      if (isFresh && hasRichMetadataKeys(cachedRow.payload_json, tipo)) {
        return jsonResponse({
          ok: true,
          item: cachedRow.payload_json,
          cached: true,
        });
      }
    }

    // 2. Busca detalhe na fonte externa
    try {
      let item: CatalogItemPayload;
      if (fonte === 'tmdb') {
        const tmdbKey = Deno.env.get('TMDB_API_KEY')?.trim();
        if (!tmdbKey) {
          return jsonResponse({
            ok: false,
            code: 'missing_key',
            error:
              'Busca automática de filmes e séries ainda não configurada.',
          });
        }
        item = await fetchTmdbDetail(tipo as 'filme' | 'serie', externalId, tmdbKey);
      } else if (fonte === 'rawg') {
        const rawgKey = Deno.env.get('RAWG_API_KEY')?.trim();
        if (!rawgKey) {
          return jsonResponse({
            ok: false,
            code: 'missing_key',
            error: 'Busca automática de jogos ainda não configurada.',
          });
        }
        item = await fetchRawgDetail(externalId, rawgKey);
      } else if (fonte === 'google_books') {
        const googleBooksKey = Deno.env.get('GOOGLE_BOOKS_API_KEY')?.trim();
        item = await fetchGoogleBookDetail(externalId, googleBooksKey || undefined);
      } else {
        item = await fetchOpenLibraryDetail(externalId);
      }

      // 3. Atualiza cache leve (somente campos normalizados mínimos)
      await adminClient.from('catalogo_cache').upsert(
        {
          fonte,
          external_id: externalId,
          tipo,
          payload_json: item,
          atualizado_em: new Date().toISOString(),
        },
        { onConflict: 'fonte,external_id,tipo' }
      );

      return jsonResponse({ ok: true, item, cached: false });
    } catch (err) {
      if (err instanceof UpstreamError) {
        return jsonResponse({ ok: false, code: err.code, error: err.message });
      }
      return jsonResponse({
        ok: false,
        code: 'upstream_error',
        error: 'Não foi possível carregar os detalhes do catálogo.',
      });
    }
  }

  return jsonResponse({ ok: false, error: 'Ação inválida.' }, 400);
});
