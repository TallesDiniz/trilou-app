import { Platform } from 'react-native';

import { resolveItemCoverUrl, type CatalogFonte } from './catalog-schemas';
import {
  COVER_MAX_BYTES,
  getCoverExtensionForMime,
  validateCoverCandidate,
  type AllowedCoverMimeType,
  type DataPrecisao,
  type ItemTipo,
  type ItemUnidade,
  type LibraryEntry,
  type ValidatedCreateItemPayload,
} from './library-schemas';
import { compressCoverBlobIfNeeded } from './image-compression';
import {
  getCachedSignedUrl,
  setCachedSignedUrl,
} from './signed-url-cache';
import { getSupabaseClient } from './supabase';
import type { StatusKey } from './theme-tokens';

export interface SelectedCoverAsset {
  readonly uri: string;
  readonly mimeType: AllowedCoverMimeType;
  readonly extension: 'jpg' | 'png' | 'webp';
  readonly fileName: string;
  readonly fileSize?: number | null;
  readonly webFile?: File | null;
}

export interface CreateItemActionResult {
  readonly ok: boolean;
  readonly itemId?: string;
  readonly jornadaId?: string;
  readonly error?: string;
}

export interface FetchLibraryResult {
  readonly ok: boolean;
  readonly entries: LibraryEntry[];
  readonly error?: string;
}

// Pub/sub leve para sincronizar a aba Biblioteca imediatamente após salvar em Adicionar
type LibraryChangeListener = () => void;
const libraryListeners = new Set<LibraryChangeListener>();

export function subscribeLibraryChanged(
  listener: LibraryChangeListener
): () => void {
  libraryListeners.add(listener);
  return () => {
    libraryListeners.delete(listener);
  };
}

export function notifyLibraryChanged(): void {
  for (const listener of libraryListeners) {
    listener();
  }
}

function mapLibraryErrorMessage(
  error: { message?: string; code?: string } | null | undefined
): string {
  const message = (error?.message ?? '').toLowerCase();
  const code = (error?.code ?? '').toLowerCase();

  if (
    message.includes('network') ||
    message.includes('failed to fetch') ||
    message.includes('fetch')
  ) {
    return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
  }

  if (
    message.includes('payload too large') ||
    message.includes('file size') ||
    message.includes('exceeded the maximum allowed size')
  ) {
    return 'A imagem da capa excede o limite de 2 MB.';
  }

  if (message.includes('mime') || message.includes('content type')) {
    return 'Formato de capa não aceito. Use JPG, PNG ou WebP.';
  }

  if (code === '42501' || message.includes('row-level security')) {
    return 'Sem permissão para salvar este item. Entre novamente na sua conta.';
  }

  return 'Não foi possível salvar o item. Verifique sua conexão e tente novamente.';
}

async function resolveCoverUploadBody(cover: SelectedCoverAsset): Promise<
  | { readonly ok: true; readonly body: Blob | ArrayBuffer; readonly size: number }
  | { readonly ok: false; readonly error: string }
> {
  if (Platform.OS === 'web' && cover.webFile) {
    if (cover.webFile.size > COVER_MAX_BYTES) {
      return { ok: false, error: 'A imagem deve ter no máximo 2 MB.' };
    }
    return { ok: true, body: cover.webFile, size: cover.webFile.size };
  }

  try {
    const response = await fetch(cover.uri);
    if (!response.ok) {
      return {
        ok: false,
        error: 'Não foi possível ler a imagem selecionada. Escolha outro arquivo.',
      };
    }

    if (Platform.OS === 'web') {
      const blob = await response.blob();
      if (blob.size > COVER_MAX_BYTES) {
        return { ok: false, error: 'A imagem deve ter no máximo 2 MB.' };
      }
      return { ok: true, body: blob, size: blob.size };
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > COVER_MAX_BYTES) {
      return { ok: false, error: 'A imagem deve ter no máximo 2 MB.' };
    }
    return { ok: true, body: buffer, size: buffer.byteLength };
  } catch {
    return {
      ok: false,
      error: 'Não foi possível ler a imagem selecionada. Tente novamente.',
    };
  }
}

export async function createItemWithJourney(params: {
  readonly userId: string;
  readonly payload: ValidatedCreateItemPayload;
  readonly cover?: SelectedCoverAsset | null;
  readonly onUploadProgress?: (stage: 'uploading' | 'saving') => void;
}): Promise<CreateItemActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  // Validação defensiva da capa antes de gravar no banco
  let coverUploadBody: Blob | ArrayBuffer | null = null;
  let coverExt: 'jpg' | 'png' | 'webp' | null = null;
  let coverMime: AllowedCoverMimeType | null = null;

  if (params.cover) {
    const check = validateCoverCandidate(params.cover);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }
    const resolved = await resolveCoverUploadBody(params.cover);
    if (!resolved.ok) {
      return { ok: false, error: resolved.error };
    }
    if (Platform.OS === 'web' && resolved.body instanceof Blob) {
      const compressed = await compressCoverBlobIfNeeded(
        resolved.body,
        check.mimeType
      );
      coverUploadBody = compressed.blob;
      coverMime = compressed.mimeType;
      coverExt = compressed.extension;
    } else {
      coverUploadBody = resolved.body;
      coverMime = check.mimeType;
      coverExt = getCoverExtensionForMime(check.mimeType);
    }
  }

  params.onUploadProgress?.('saving');

  const { data: createdItem, error: itemError } = await supabase
    .from('itens')
    .insert({
      criado_por: params.userId,
      tipo: params.payload.tipo,
      titulo: params.payload.titulo,
      total: params.payload.total,
      unidade: params.payload.unidade,
      capa: null,
      fonte_externa: params.payload.fonteExterna ?? null,
      external_id: params.payload.externalId ?? null,
      capa_externa_url: params.payload.capaExternaUrl ?? null,
      criador_texto: params.payload.criadorTexto ?? null,
      duracao_minutos: params.payload.duracaoMinutos ?? null,
    })
    .select('id')
    .single();

  if (itemError || !createdItem) {
    return {
      ok: false,
      error: mapLibraryErrorMessage(itemError),
    };
  }

  let uploadedCoverPath: string | null = null;

  if (coverUploadBody && coverExt && coverMime) {
    params.onUploadProgress?.('uploading');
    const storagePath = `${params.userId}/${createdItem.id}.${coverExt}`;

    const { error: uploadError } = await supabase.storage
      .from('capas')
      .upload(storagePath, coverUploadBody, {
        contentType: coverMime,
        upsert: true,
      });

    if (uploadError) {
      await supabase.from('itens').delete().eq('id', createdItem.id);
      return {
        ok: false,
        error: mapLibraryErrorMessage(uploadError),
      };
    }

    uploadedCoverPath = storagePath;

    const { error: updateCapaError } = await supabase
      .from('itens')
      .update({ capa: storagePath })
      .eq('id', createdItem.id);

    if (updateCapaError) {
      await supabase.storage.from('capas').remove([storagePath]);
      await supabase.from('itens').delete().eq('id', createdItem.id);
      return {
        ok: false,
        error: mapLibraryErrorMessage(updateCapaError),
      };
    }
  }

  params.onUploadProgress?.('saving');

  const { data: createdJornada, error: jornadaError } = await supabase
    .from('jornadas')
    .insert({
      usuario_id: params.userId,
      item_id: createdItem.id,
      status: params.payload.status,
      nota: params.payload.nota,
      privado: params.payload.privado,
      inicio: params.payload.inicio,
      inicio_precisao: params.payload.inicioPrecisao,
    })
    .select('id')
    .single();

  if (jornadaError || !createdJornada) {
    if (uploadedCoverPath) {
      await supabase.storage.from('capas').remove([uploadedCoverPath]);
    }
    await supabase.from('itens').delete().eq('id', createdItem.id);
    return {
      ok: false,
      error: mapLibraryErrorMessage(jornadaError),
    };
  }

  notifyLibraryChanged();

  return {
    ok: true,
    itemId: createdItem.id,
    jornadaId: createdJornada.id,
  };
}

interface JornadaWithItemRow {
  readonly id: string;
  readonly item_id: string;
  readonly status: string;
  readonly nota: number | null;
  readonly privado: boolean;
  readonly inicio: string | null;
  readonly inicio_precisao: string;
  readonly fim: string | null;
  readonly fim_precisao: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly item: {
    readonly id: string;
    readonly tipo: string;
    readonly titulo: string;
    readonly capa: string | null;
    readonly capa_externa_url?: string | null;
    readonly fonte_externa?: string | null;
    readonly external_id?: string | null;
    readonly criador_texto?: string | null;
    readonly duracao_minutos?: number | null;
    readonly total: number | null;
    readonly unidade: string | null;
  } | null;
  readonly registros?:
    | {
        readonly valor_atual: number | null;
        readonly temporada: number | null;
        readonly episodio: number | null;
        readonly data: string;
        readonly created_at: string;
      }[]
    | null;
}

function pickLatestProgress(
  registros: JornadaWithItemRow['registros']
): LibraryEntry['latestProgress'] {
  if (!registros || registros.length === 0) return null;
  let latest = registros[0]!;
  for (let i = 1; i < registros.length; i += 1) {
    const candidate = registros[i]!;
    const latestKey = `${latest.data}|${latest.created_at}`;
    const candidateKey = `${candidate.data}|${candidate.created_at}`;
    if (candidateKey > latestKey) {
      latest = candidate;
    }
  }
  return {
    valorAtual: latest.valor_atual,
    temporada: latest.temporada,
    episodio: latest.episodio,
    data: latest.data,
  };
}

export interface FetchUserLibraryOptions {
  readonly status?: StatusKey;
  readonly statuses?: readonly StatusKey[];
  readonly includeProgress?: boolean;
}

export async function fetchUserLibrary(
  userId: string,
  options?: FetchUserLibraryOptions
): Promise<FetchLibraryResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      entries: [],
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const includeProgress = options?.includeProgress ?? true;
  const selectColumns = includeProgress
    ? 'id, item_id, status, nota, privado, inicio, inicio_precisao, fim, fim_precisao, created_at, updated_at, item:itens!jornadas_item_dono_fkey(id, tipo, titulo, capa, capa_externa_url, fonte_externa, external_id, criador_texto, duracao_minutos, total, unidade), registros(valor_atual, temporada, episodio, data, created_at)'
    : 'id, item_id, status, nota, privado, inicio, inicio_precisao, fim, fim_precisao, created_at, updated_at, item:itens!jornadas_item_dono_fkey(id, tipo, titulo, capa, capa_externa_url, fonte_externa, external_id, criador_texto, duracao_minutos, total, unidade)';

  let query = supabase
    .from('jornadas')
    .select(selectColumns)
    .eq('usuario_id', userId);

  if (options?.status) {
    query = query.eq('status', options.status);
  } else if (options?.statuses && options.statuses.length > 0) {
    query = query.in('status', [...options.statuses]);
  }

  const { data, error } = await query.order('updated_at', { ascending: false });

  if (error) {
    return {
      ok: false,
      entries: [],
      error: 'Não foi possível carregar sua biblioteca. Verifique sua conexão e tente novamente.',
    };
  }

  const rows = (data ?? []) as unknown as JornadaWithItemRow[];
  const validRows = rows.filter(
    (row): row is JornadaWithItemRow & { item: NonNullable<JornadaWithItemRow['item']> } =>
      row.item !== null
  );

  // Gera URLs assinadas em lote para capas no bucket privado `capas`
  const uniquePaths = Array.from(
    new Set(
      validRows
        .map((row) => row.item.capa)
        .filter((path): path is string => typeof path === 'string' && path.length > 0)
    )
  );

  const signedUrlMap = new Map<string, string>();
  const missingPaths: string[] = [];
  for (const path of uniquePaths) {
    const cached = getCachedSignedUrl('capas', path);
    if (cached) {
      signedUrlMap.set(path, cached);
    } else {
      missingPaths.push(path);
    }
  }

  if (missingPaths.length > 0) {
    const { data: signedList } = await supabase.storage
      .from('capas')
      .createSignedUrls(missingPaths, 3600);

    if (signedList) {
      for (const item of signedList) {
        if (item.path && item.signedUrl) {
          setCachedSignedUrl('capas', item.path, item.signedUrl);
          signedUrlMap.set(item.path, item.signedUrl);
        }
      }
    }
  }

  const entries: LibraryEntry[] = validRows.map((row) => ({
    jornadaId: row.id,
    itemId: row.item.id,
    tipo: row.item.tipo as ItemTipo,
    titulo: row.item.titulo,
    capaPath: row.item.capa,
    coverUrl: resolveItemCoverUrl(
      row.item.capa ? (signedUrlMap.get(row.item.capa) ?? null) : null,
      row.item.capa_externa_url ?? null
    ),
    fonteExterna: (row.item.fonte_externa as CatalogFonte | null) ?? null,
    externalId: row.item.external_id ?? null,
    capaExternaUrl: row.item.capa_externa_url ?? null,
    criadorTexto: row.item.criador_texto ?? null,
    duracaoMinutos: row.item.duracao_minutos ?? null,
    total: row.item.total,
    unidade: (row.item.unidade as ItemUnidade | null) ?? null,
    status: row.status as StatusKey,
    nota: row.nota,
    privado: row.privado,
    inicio: row.inicio,
    inicioPrecisao: row.inicio_precisao as DataPrecisao,
    fim: row.fim,
    fimPrecisao: row.fim_precisao as DataPrecisao,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    latestProgress: pickLatestProgress(row.registros),
  }));

  return {
    ok: true,
    entries,
  };
}
