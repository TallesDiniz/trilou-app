import { resolveItemCoverUrl } from './catalog-schemas';
import {
  computeNextCycleNumber,
  formatTodayIsoDate,
  type JourneyAuthorSummary,
  type JourneyCycleSummary,
  type JourneyDetail,
  type JourneyRecordReactionSummary,
  type ProgressRecord,
  type ValidatedProgressRecord,
} from './journey-schemas';
import { notifyLibraryChanged } from './library';
import type {
  DataPrecisao,
  ItemTipo,
  ItemUnidade,
} from './library-schemas';
import { createSignedAvatarUrl } from './profile';
import {
  getCachedSignedUrl,
  invalidateCachedSignedUrl,
  setCachedSignedUrl,
} from './signed-url-cache';
import {
  createEmptyReactionSummary,
  summarizeReactions,
} from './social-schemas';
import { getSupabaseClient } from './supabase';
import type { StatusKey } from './theme-tokens';

export interface JourneyActionResult {
  readonly ok: boolean;
  readonly error?: string;
}

export interface StartReconsumeResult extends JourneyActionResult {
  readonly jornadaId?: string;
  readonly numeroCiclo?: number;
}

export type DeleteJourneyScope = 'cycle' | 'item';

export interface DeleteJourneyResult extends JourneyActionResult {
  readonly deletedScope?: DeleteJourneyScope;
  readonly nextJornadaId?: string | null;
}

export interface FetchJourneyDetailResult {
  readonly ok: boolean;
  readonly detail: JourneyDetail | null;
  readonly notFound?: boolean;
  readonly error?: string;
}

interface RawJourneyRow {
  readonly id: string;
  readonly usuario_id: string;
  readonly item_id: string;
  readonly status: string;
  readonly nota: number | null;
  readonly numero_ciclo: number;
  readonly privado: boolean;
  readonly comentario_publico: boolean;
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
    readonly criador_texto?: string | null;
    readonly duracao_minutos?: number | null;
    readonly total: number | null;
    readonly unidade: string | null;
  } | null;
}

interface RawCycleRow {
  readonly id: string;
  readonly numero_ciclo: number;
  readonly status: string;
  readonly nota: number | null;
  readonly inicio: string | null;
  readonly inicio_precisao: string;
  readonly fim: string | null;
  readonly fim_precisao: string;
  readonly created_at: string;
}

interface RawRecordRow {
  readonly id: string;
  readonly jornada_id: string;
  readonly data: string;
  readonly valor_atual: number | null;
  readonly avanco: number | null;
  readonly temporada: number | null;
  readonly episodio: number | null;
  readonly created_at: string;
}

function mapJourneyError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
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

  if (code === '42501' || message.includes('row-level security')) {
    return 'Sem permissão para alterar esta jornada. Entre novamente na sua conta.';
  }

  return fallback;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchJourneyDetail(
  userId: string,
  jornadaId: string
): Promise<FetchJourneyDetailResult> {
  if (!UUID_REGEX.test(jornadaId)) {
    return {
      ok: false,
      detail: null,
      notFound: true,
      error: 'Jornada não encontrada.',
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      detail: null,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const [jornadaRes, comentarioRes, registrosRes] = await Promise.all([
    supabase
      .from('jornadas')
      .select(
        'id, usuario_id, item_id, status, nota, numero_ciclo, privado, comentario_publico, inicio, inicio_precisao, fim, fim_precisao, created_at, updated_at, item:itens!jornadas_item_dono_fkey(id, tipo, titulo, capa, capa_externa_url, criador_texto, duracao_minutos, total, unidade)'
      )
      .eq('id', jornadaId)
      .maybeSingle(),
    supabase
      .from('comentarios')
      .select('jornada_id, texto')
      .eq('jornada_id', jornadaId)
      .maybeSingle(),
    supabase
      .from('registros')
      .select(
        'id, jornada_id, data, valor_atual, avanco, temporada, episodio, created_at'
      )
      .eq('jornada_id', jornadaId)
      .order('data', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (jornadaRes.error) {
    return {
      ok: false,
      detail: null,
      error: mapJourneyError(
        jornadaRes.error,
        'Não foi possível carregar os detalhes da jornada.'
      ),
    };
  }

  const row = jornadaRes.data as unknown as RawJourneyRow | null;
  if (!row || !row.item) {
    return {
      ok: false,
      detail: null,
      notFound: true,
      error: 'Jornada não encontrada.',
    };
  }

  if (comentarioRes.error || registrosRes.error) {
    return {
      ok: false,
      detail: null,
      error: mapJourneyError(
        comentarioRes.error ?? registrosRes.error,
        'Não foi possível carregar o histórico desta jornada.'
      ),
    };
  }

  const isOwner = row.usuario_id === userId;
  const cachedCoverUrl = row.item.capa
    ? getCachedSignedUrl('capas', row.item.capa)
    : null;

  const rawRecords = (registrosRes.data ?? []) as RawRecordRow[];
  const recordIds = rawRecords.map((rec) => rec.id);

  const [ciclosRes, signedRes, authorRes, reactionsRes] = await Promise.all([
    isOwner
      ? supabase
          .from('jornadas')
          .select(
            'id, numero_ciclo, status, nota, inicio, inicio_precisao, fim, fim_precisao, created_at'
          )
          .eq('usuario_id', userId)
          .eq('item_id', row.item_id)
          .order('numero_ciclo', { ascending: true })
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    row.item.capa && !cachedCoverUrl
      ? supabase.storage.from('capas').createSignedUrl(row.item.capa, 3600)
      : Promise.resolve({ data: null }),
    !isOwner
      ? supabase
          .from('perfis')
          .select('id, nome, username, publico, avatar_preset, avatar_url')
          .eq('id', row.usuario_id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    !isOwner && recordIds.length > 0
      ? supabase
          .from('reacoes')
          .select('registro_id, usuario_id, tipo')
          .in('registro_id', recordIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (ciclosRes.error) {
    return {
      ok: false,
      detail: null,
      error: mapJourneyError(
        ciclosRes.error,
        'Não foi possível carregar os ciclos desta jornada.'
      ),
    };
  }

  const signedCoverUrl = cachedCoverUrl ?? signedRes.data?.signedUrl ?? null;
  if (row.item.capa && !cachedCoverUrl && signedRes.data?.signedUrl) {
    setCachedSignedUrl('capas', row.item.capa, signedRes.data.signedUrl);
  }

  const coverUrl: string | null = resolveItemCoverUrl(
    signedCoverUrl,
    row.item.capa_externa_url ?? null
  );

  let author: JourneyAuthorSummary | null = null;
  if (!isOwner && authorRes.data) {
    const rawAuthor = authorRes.data as {
      id: string;
      nome: string;
      username: string;
      publico: boolean;
      avatar_preset?: string | null;
      avatar_url?: string | null;
    };
    const signedAuthorAvatar = await createSignedAvatarUrl(
      rawAuthor.avatar_url
    );
    author = {
      id: rawAuthor.id,
      nome: rawAuthor.nome,
      username: rawAuthor.username,
      publico: rawAuthor.publico,
      avatarPreset: rawAuthor.avatar_preset ?? null,
      avatarUrl: signedAuthorAvatar,
    };
  }

  const reactionsByRecordId: Record<string, JourneyRecordReactionSummary> = {};
  if (!isOwner) {
    const rawReactions = (reactionsRes.data ?? []) as {
      registro_id: string;
      usuario_id: string;
      tipo: string;
    }[];
    const grouped = new Map<
      string,
      { readonly usuario_id: string; readonly tipo: string }[]
    >();
    for (const reaction of rawReactions) {
      const list = grouped.get(reaction.registro_id);
      if (list) {
        list.push({ usuario_id: reaction.usuario_id, tipo: reaction.tipo });
      } else {
        grouped.set(reaction.registro_id, [
          { usuario_id: reaction.usuario_id, tipo: reaction.tipo },
        ]);
      }
    }
    for (const recId of recordIds) {
      const rows = grouped.get(recId);
      reactionsByRecordId[recId] =
        rows && rows.length > 0
          ? summarizeReactions(rows, userId)
          : createEmptyReactionSummary();
    }
  }

  const registros: ProgressRecord[] = rawRecords.map((rec) => ({
    id: rec.id,
    jornadaId: rec.jornada_id,
    data: rec.data,
    valorAtual: rec.valor_atual,
    avanco: rec.avanco,
    temporada: rec.temporada,
    episodio: rec.episodio,
    createdAt: rec.created_at,
  }));

  const rawCycles = (ciclosRes.data ?? []) as RawCycleRow[];
  const ciclos: JourneyCycleSummary[] = rawCycles.map((c) => ({
    jornadaId: c.id,
    numeroCiclo: c.numero_ciclo,
    status: c.status as StatusKey,
    nota: c.nota,
    inicio: c.inicio,
    inicioPrecisao: c.inicio_precisao as DataPrecisao,
    fim: c.fim,
    fimPrecisao: c.fim_precisao as DataPrecisao,
  }));

  return {
    ok: true,
    detail: {
      jornadaId: row.id,
      itemId: row.item.id,
      isOwner,
      ownerId: row.usuario_id,
      author,
      reactionsByRecordId: isOwner ? undefined : reactionsByRecordId,
      tipo: row.item.tipo as ItemTipo,
      titulo: row.item.titulo,
      capaPath: row.item.capa,
      coverUrl,
      criadorTexto: row.item.criador_texto ?? null,
      duracaoMinutos: row.item.duracao_minutos ?? null,
      total: row.item.total,
      unidade: (row.item.unidade as ItemUnidade | null) ?? null,
      status: row.status as StatusKey,
      nota: row.nota,
      numeroCiclo: row.numero_ciclo,
      ciclos,
      privado: row.privado,
      comentarioPublico: row.comentario_publico,
      inicio: row.inicio,
      inicioPrecisao: row.inicio_precisao as DataPrecisao,
      fim: row.fim,
      fimPrecisao: row.fim_precisao as DataPrecisao,
      comentarioTexto: comentarioRes.data?.texto ?? '',
      registros,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
  };
}

export async function addProgressRecord(params: {
  readonly detail: JourneyDetail;
  readonly record: ValidatedProgressRecord;
}): Promise<JourneyActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error: insertError } = await supabase.from('registros').insert({
    jornada_id: params.detail.jornadaId,
    data: params.record.data,
    valor_atual: params.record.valorAtual,
    avanco: params.record.avanco,
    temporada: params.record.temporada,
    episodio: params.record.episodio,
  });

  if (insertError) {
    return {
      ok: false,
      error: mapJourneyError(
        insertError,
        'Não foi possível registrar o progresso. Tente novamente.'
      ),
    };
  }

  // Atualiza updated_at da jornada e ajusta status automaticamente quando aplicável
  const updates: {
    status?: StatusKey;
    fim?: string;
    fim_precisao?: DataPrecisao;
    updated_at: string;
  } = {
    updated_at: new Date().toISOString(),
  };

  if (params.detail.tipo === 'filme' && params.detail.status !== 'concluido') {
    updates.status = 'concluido';
    if (!params.detail.fim) {
      updates.fim = params.record.dateIso;
      updates.fim_precisao = 'dia';
    }
  } else if (
    params.detail.status === 'quero_consumir' ||
    params.detail.status === 'pausado'
  ) {
    updates.status = 'em_andamento';
  }

  const { error: updateError } = await supabase
    .from('jornadas')
    .update(updates)
    .eq('id', params.detail.jornadaId);

  notifyLibraryChanged();

  if (updateError) {
    return {
      ok: false,
      error: mapJourneyError(
        updateError,
        'O registro foi salvo, mas não foi possível atualizar o status da jornada.'
      ),
    };
  }

  return { ok: true };
}

export async function deleteProgressRecord(
  recordId: string
): Promise<JourneyActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error } = await supabase
    .from('registros')
    .delete()
    .eq('id', recordId);

  if (error) {
    return {
      ok: false,
      error: mapJourneyError(
        error,
        'Não foi possível remover o registro. Tente novamente.'
      ),
    };
  }

  notifyLibraryChanged();
  return { ok: true };
}

export async function updateJourneyStatusAndEndDate(params: {
  readonly jornadaId: string;
  readonly status: StatusKey;
  readonly fim?: string | null;
  readonly fimPrecisao?: DataPrecisao;
}): Promise<JourneyActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const payload: {
    status: StatusKey;
    fim?: string | null;
    fim_precisao?: DataPrecisao;
  } = {
    status: params.status,
  };

  if (params.fimPrecisao !== undefined) {
    payload.fim = params.fim ?? null;
    payload.fim_precisao = params.fimPrecisao;
  }

  const { error } = await supabase
    .from('jornadas')
    .update(payload)
    .eq('id', params.jornadaId);

  if (error) {
    return {
      ok: false,
      error: mapJourneyError(
        error,
        'Não foi possível atualizar o status da jornada.'
      ),
    };
  }

  notifyLibraryChanged();
  return { ok: true };
}

export async function saveJourneyReviewAndVisibility(params: {
  readonly jornadaId: string;
  readonly nota: number | null;
  readonly privado: boolean;
  readonly comentarioPublico: boolean;
  readonly comentarioTexto: string;
}): Promise<JourneyActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error: jornadaError } = await supabase
    .from('jornadas')
    .update({
      nota: params.nota,
      privado: params.privado,
      comentario_publico: params.comentarioPublico,
    })
    .eq('id', params.jornadaId);

  if (jornadaError) {
    return {
      ok: false,
      error: mapJourneyError(
        jornadaError,
        'Não foi possível salvar a avaliação e a visibilidade.'
      ),
    };
  }

  const trimmedComment = params.comentarioTexto.trim();
  if (trimmedComment.length > 0) {
    const { error: commentError } = await supabase.from('comentarios').upsert(
      {
        jornada_id: params.jornadaId,
        texto: trimmedComment,
      },
      { onConflict: 'jornada_id' }
    );

    if (commentError) {
      return {
        ok: false,
        error: mapJourneyError(
          commentError,
          'Não foi possível salvar seu comentário. Tente novamente.'
        ),
      };
    }
  } else {
    const { error: deleteCommentError } = await supabase
      .from('comentarios')
      .delete()
      .eq('jornada_id', params.jornadaId);

    if (deleteCommentError) {
      return {
        ok: false,
        error: mapJourneyError(
          deleteCommentError,
          'Não foi possível atualizar seu comentário. Tente novamente.'
        ),
      };
    }
  }

  notifyLibraryChanged();
  return { ok: true };
}

export async function updateJourneyVisibility(params: {
  readonly jornadaId: string;
  readonly privado: boolean;
  readonly comentarioPublico: boolean;
}): Promise<JourneyActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error } = await supabase
    .from('jornadas')
    .update({
      privado: params.privado,
      comentario_publico: params.comentarioPublico,
    })
    .eq('id', params.jornadaId);

  if (error) {
    return {
      ok: false,
      error: mapJourneyError(
        error,
        'Não foi possível atualizar a visibilidade da jornada.'
      ),
    };
  }

  notifyLibraryChanged();
  return { ok: true };
}

export async function startReconsumeJourney(params: {
  readonly userId: string;
  readonly detail: JourneyDetail;
}): Promise<StartReconsumeResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  // Busca os ciclos atuais no banco para evitar numero_ciclo obsoleto vindo do snapshot em memória
  const { data: existingCycles, error: cyclesError } = await supabase
    .from('jornadas')
    .select('numero_ciclo')
    .eq('usuario_id', params.userId)
    .eq('item_id', params.detail.itemId);

  if (cyclesError) {
    return {
      ok: false,
      error: mapJourneyError(
        cyclesError,
        'Não foi possível verificar os ciclos desta obra. Tente novamente.'
      ),
    };
  }

  const cycleRows = (existingCycles ?? []) as { readonly numero_ciclo: number }[];
  const nextCycle = computeNextCycleNumber(
    cycleRows.map((c) => ({ numeroCiclo: c.numero_ciclo }))
  );

  const { data, error } = await supabase
    .from('jornadas')
    .insert({
      usuario_id: params.userId,
      item_id: params.detail.itemId,
      status: 'em_andamento',
      numero_ciclo: nextCycle,
      privado: params.detail.privado,
      comentario_publico: params.detail.comentarioPublico,
      inicio: formatTodayIsoDate(),
      inicio_precisao: 'dia',
    })
    .select('id, numero_ciclo')
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: mapJourneyError(
        error,
        'Não foi possível iniciar um novo ciclo agora. Tente novamente.'
      ),
    };
  }

  notifyLibraryChanged();
  return {
    ok: true,
    jornadaId: data.id,
    numeroCiclo: data.numero_ciclo,
  };
}

export async function updateItemMetadata(params: {
  readonly userId: string;
  readonly itemId: string;
  readonly criadorTexto: string | null;
  readonly duracaoMinutos: number | null;
}): Promise<JourneyActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { data, error } = await supabase
    .from('itens')
    .update({
      criador_texto: params.criadorTexto,
      duracao_minutos: params.duracaoMinutos,
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.itemId)
    .eq('criado_por', params.userId)
    .select('id');

  if (error || !data || data.length === 0) {
    return {
      ok: false,
      error: mapJourneyError(
        error,
        'Não foi possível salvar os detalhes da obra. Tente novamente.'
      ),
    };
  }

  notifyLibraryChanged();
  return { ok: true };
}

export async function deleteJourneyOrItem(params: {
  readonly userId: string;
  readonly detail: JourneyDetail;
  readonly scope: DeleteJourneyScope;
}): Promise<DeleteJourneyResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  let freshCycles: readonly { readonly id: string; readonly numero_ciclo: number }[] | null =
    null;

  if (params.scope === 'cycle') {
    const { data: cycleRows, error: cycleError } = await supabase
      .from('jornadas')
      .select('id, numero_ciclo')
      .eq('usuario_id', params.userId)
      .eq('item_id', params.detail.itemId);

    if (cycleError || !cycleRows) {
      return {
        ok: false,
        error: mapJourneyError(
          cycleError,
          'Não foi possível verificar os ciclos desta obra. Tente novamente.'
        ),
      };
    }

    freshCycles = cycleRows as readonly {
      readonly id: string;
      readonly numero_ciclo: number;
    }[];
  }

  const shouldDeleteWholeItem =
    params.scope === 'item' || (freshCycles !== null && freshCycles.length <= 1);

  if (shouldDeleteWholeItem) {
    const coverPath = params.detail.capaPath;
    const { data, error } = await supabase
      .from('itens')
      .delete()
      .eq('id', params.detail.itemId)
      .eq('criado_por', params.userId)
      .select('id');

    if (error || !data || data.length === 0) {
      return {
        ok: false,
        error: mapJourneyError(
          error,
          'Não foi possível excluir a obra da sua biblioteca. Tente novamente.'
        ),
      };
    }

    // Remoção best-effort da capa própria no bucket privado somente após sucesso no banco
    if (coverPath) {
      invalidateCachedSignedUrl('capas', coverPath);
      try {
        await supabase.storage.from('capas').remove([coverPath]);
      } catch {
        // Não mascara a exclusão já concluída no banco
      }
    }

    notifyLibraryChanged();
    return {
      ok: true,
      deletedScope: 'item',
      nextJornadaId: null,
    };
  }

  const { data, error } = await supabase
    .from('jornadas')
    .delete()
    .eq('id', params.detail.jornadaId)
    .eq('usuario_id', params.userId)
    .select('id');

  if (error || !data || data.length === 0) {
    return {
      ok: false,
      error: mapJourneyError(
        error,
        'Não foi possível excluir este ciclo. Tente novamente.'
      ),
    };
  }

  const remaining = (freshCycles ?? [])
    .filter((c) => c.id !== params.detail.jornadaId)
    .sort((a, b) => b.numero_ciclo - a.numero_ciclo);

  notifyLibraryChanged();
  return {
    ok: true,
    deletedScope: 'cycle',
    nextJornadaId: remaining[0]?.id ?? null,
  };
}
