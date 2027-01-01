import { Platform, Share } from 'react-native';

import { resolveItemCoverUrl } from './catalog-schemas';
import type { DataPrecisao, ItemTipo, ItemUnidade } from './library-schemas';
import {
  createSignedAvatarUrl,
  createSignedAvatarUrlMap,
} from './profile';
import {
  buildInviteLink,
  createEmptyReactionSummary,
  hasMinimumSearchChars,
  reactionTypeSchema,
  sanitizePostgrestIlikeTerm,
  socialSearchSchema,
  summarizeReactions,
  usernameParamSchema,
  type ActivityFeedItem,
  type BlockedUserEntry,
  type FollowRelationStatus,
  type FollowRequestEntry,
  type FollowerEntry,
  type FollowingEntry,
  type FriendActivityItem,
  type FriendJourneyCard,
  type FriendProfileDetail,
  type ReactionSummary,
  type ReactionTipo,
  type SearchProfileResult,
  type SocialOverviewData,
  type SocialProfileSummary,
} from './social-schemas';
import {
  getCachedSignedUrl,
  setCachedSignedUrl,
} from './signed-url-cache';
import { getSupabaseClient } from './supabase';
import type { StatusKey } from './theme-tokens';

export interface SocialActionResult {
  readonly ok: boolean;
  readonly error?: string;
}

export interface FollowActionResult extends SocialActionResult {
  readonly estado?: 'pendente' | 'aceito';
}

export interface FetchSocialOverviewResult {
  readonly ok: boolean;
  readonly data: SocialOverviewData | null;
  readonly error?: string;
}

export interface SearchProfilesResult {
  readonly ok: boolean;
  readonly results: SearchProfileResult[];
  readonly error?: string;
}

export interface FetchBlockedUsersResult {
  readonly ok: boolean;
  readonly blocked: BlockedUserEntry[];
  readonly error?: string;
}

export interface FetchFriendProfileResult {
  readonly ok: boolean;
  readonly detail: FriendProfileDetail | null;
  readonly notFound?: boolean;
  readonly error?: string;
}

export interface InviteShareResult extends SocialActionResult {
  readonly mode?: 'copied' | 'shared';
  readonly url?: string;
}

export interface FetchFriendsActivityFeedResult {
  readonly ok: boolean;
  readonly items: ActivityFeedItem[];
  readonly hasAcceptedFollowings: boolean;
  readonly hasMore?: boolean;
  readonly error?: string;
}

export const FEED_PAGE_SIZE = 20;

export interface ToggleReactionResult extends SocialActionResult {
  readonly nextReaction: ReactionTipo | null;
}

// Pub/sub leve para manter Perfil, Conexões, Bloqueados, Início e /u/[username] sincronizados
type SocialChangeListener = () => void;
const socialListeners = new Set<SocialChangeListener>();

export function subscribeSocialChanged(
  listener: SocialChangeListener
): () => void {
  socialListeners.add(listener);
  return () => {
    socialListeners.delete(listener);
  };
}

export function notifySocialChanged(): void {
  for (const listener of socialListeners) {
    listener();
  }
}

export interface ReactionChangeEvent {
  readonly registroId: string;
  readonly summary: ReactionSummary;
}

type ReactionChangeListener = (event: ReactionChangeEvent) => void;
const reactionListeners = new Set<ReactionChangeListener>();

export function subscribeReactionChanged(
  listener: ReactionChangeListener
): () => void {
  reactionListeners.add(listener);
  return () => {
    reactionListeners.delete(listener);
  };
}

export function notifyReactionChanged(event: ReactionChangeEvent): void {
  for (const listener of reactionListeners) {
    listener(event);
  }
}

function mapSocialError(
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
    return 'Ação não permitida para esta conta no momento.';
  }

  return fallback;
}

export interface FetchPendingRequestsCountResult {
  readonly ok: boolean;
  readonly count: number;
  readonly error?: string;
}

export async function fetchPendingFollowRequestsCount(
  userId: string
): Promise<FetchPendingRequestsCountResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      count: 0,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { count, error } = await supabase
    .from('seguimentos')
    .select('seguidor_id', { count: 'exact', head: true })
    .eq('seguido_id', userId)
    .eq('estado', 'pendente');

  if (error) {
    return {
      ok: false,
      count: 0,
      error: mapSocialError(
        error,
        'Não foi possível verificar suas solicitações pendentes.'
      ),
    };
  }

  return { ok: true, count: count ?? 0 };
}

export async function fetchSocialOverview(
  userId: string
): Promise<FetchSocialOverviewResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      data: null,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const [seguimentosRes, bloqueiosRes] = await Promise.all([
    supabase
      .from('seguimentos')
      .select('seguidor_id, seguido_id, estado, created_at')
      .or(`seguidor_id.eq.${userId},seguido_id.eq.${userId}`)
      .order('created_at', { ascending: false }),
    supabase
      .from('bloqueios')
      .select('bloqueado_id', { count: 'exact', head: true })
      .eq('bloqueador_id', userId),
  ]);

  if (seguimentosRes.error || bloqueiosRes.error) {
    return {
      ok: false,
      data: null,
      error: mapSocialError(
        seguimentosRes.error ?? bloqueiosRes.error,
        'Não foi possível atualizar suas conexões. Verifique sua conexão e tente novamente.'
      ),
    };
  }

  const rows = seguimentosRes.data ?? [];
  const otherUserIds = Array.from(
    new Set(
      rows
        .map((row) =>
          row.seguidor_id === userId ? row.seguido_id : row.seguidor_id
        )
        .filter((id) => id !== userId)
    )
  );

  const profileMap = new Map<string, SocialProfileSummary>();
  if (otherUserIds.length > 0) {
    const { data: profilesData, error: profilesError } = await supabase
      .from('perfis')
      .select('id, nome, username, publico, bio, avatar_preset, avatar_url')
      .in('id', otherUserIds);

    if (profilesError) {
      return {
        ok: false,
        data: null,
        error: mapSocialError(
          profilesError,
          'Não foi possível carregar os perfis das suas conexões.'
        ),
      };
    }

    const avatarUrlMap = await createSignedAvatarUrlMap(
      (profilesData ?? []).map((p) => p.avatar_url)
    );

    for (const p of profilesData ?? []) {
      profileMap.set(p.id, {
        id: p.id,
        nome: p.nome,
        username: p.username,
        publico: p.publico,
        bio: p.bio ?? null,
        avatarPreset: p.avatar_preset ?? null,
        avatarUrl: p.avatar_url ? (avatarUrlMap.get(p.avatar_url) ?? null) : null,
      });
    }
  }

  const requests: FollowRequestEntry[] = [];
  const followers: FollowerEntry[] = [];
  const following: FollowingEntry[] = [];

  for (const row of rows) {
    if (row.seguido_id === userId) {
      const profile = profileMap.get(row.seguidor_id);
      if (!profile) continue;
      if (row.estado === 'pendente') {
        requests.push({ ...profile, createdAt: row.created_at });
      } else if (row.estado === 'aceito') {
        followers.push({ ...profile, createdAt: row.created_at });
      }
    } else if (row.seguidor_id === userId) {
      const profile = profileMap.get(row.seguido_id);
      if (!profile) continue;
      if (row.estado === 'pendente' || row.estado === 'aceito') {
        following.push({
          ...profile,
          estado: row.estado,
          createdAt: row.created_at,
        });
      }
    }
  }

  return {
    ok: true,
    data: {
      requests,
      followers,
      following,
      blockedCount: bloqueiosRes.count ?? 0,
    },
  };
}

export async function searchSocialProfiles(
  userId: string,
  rawQuery: string
): Promise<SearchProfilesResult> {
  const parsed = socialSearchSchema.safeParse(rawQuery);
  if (!parsed.success) {
    return {
      ok: true,
      results: [],
    };
  }

  const sanitized = sanitizePostgrestIlikeTerm(parsed.data);
  if (!hasMinimumSearchChars(sanitized)) {
    return {
      ok: true,
      results: [],
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      results: [],
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { data: profilesData, error: profilesError } = await supabase
    .from('perfis')
    .select('id, nome, username, publico, bio, avatar_preset, avatar_url')
    .neq('id', userId)
    .or(`nome.ilike.%${sanitized}%,username.ilike.%${sanitized}%`)
    .order('nome', { ascending: true })
    .limit(20);

  if (profilesError) {
    return {
      ok: false,
      results: [],
      error: mapSocialError(
        profilesError,
        'Não foi possível buscar perfis agora. Tente novamente.'
      ),
    };
  }

  const foundProfiles = profilesData ?? [];
  if (foundProfiles.length === 0) {
    return { ok: true, results: [] };
  }

  const targetIds = foundProfiles.map((p) => p.id);
  const [outgoingRes, incomingRes] = await Promise.all([
    supabase
      .from('seguimentos')
      .select('seguido_id, estado')
      .eq('seguidor_id', userId)
      .in('seguido_id', targetIds),
    supabase
      .from('seguimentos')
      .select('seguidor_id, estado')
      .eq('seguido_id', userId)
      .eq('estado', 'pendente')
      .in('seguidor_id', targetIds),
  ]);

  if (outgoingRes.error || incomingRes.error) {
    return {
      ok: false,
      results: [],
      error: mapSocialError(
        outgoingRes.error ?? incomingRes.error,
        'Não foi possível verificar o status das suas conexões na busca. Tente novamente.'
      ),
    };
  }

  const outgoingMap = new Map<string, string>();
  for (const row of outgoingRes.data ?? []) {
    outgoingMap.set(row.seguido_id, row.estado);
  }
  const incomingPendingSet = new Set<string>(
    (incomingRes.data ?? []).map((row) => row.seguidor_id)
  );

  const searchAvatarMap = await createSignedAvatarUrlMap(
    foundProfiles.map((p) => p.avatar_url)
  );

  const results: SearchProfileResult[] = foundProfiles.map((p) => {
    const estado = outgoingMap.get(p.id);
    const relation: FollowRelationStatus =
      estado === 'aceito'
        ? 'following'
        : estado === 'pendente'
          ? 'pending_outgoing'
          : 'none';
    return {
      id: p.id,
      nome: p.nome,
      username: p.username,
      publico: p.publico,
      bio: p.bio ?? null,
      avatarPreset: p.avatar_preset ?? null,
      avatarUrl: p.avatar_url ? (searchAvatarMap.get(p.avatar_url) ?? null) : null,
      relation,
      incomingPending: incomingPendingSet.has(p.id),
    };
  });

  return { ok: true, results };
}

export async function followUser(
  userId: string,
  target: Pick<SocialProfileSummary, 'id' | 'publico'>
): Promise<FollowActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const desiredEstado: 'aceito' | 'pendente' = target.publico
    ? 'aceito'
    : 'pendente';

  const { error } = await supabase.from('seguimentos').insert({
    seguidor_id: userId,
    seguido_id: target.id,
    estado: desiredEstado,
  });

  if (error) {
    // Se o perfil acabou de mudar de público para privado, cai para 'pendente'
    if (desiredEstado === 'aceito' && error.code === '42501') {
      const retry = await supabase.from('seguimentos').insert({
        seguidor_id: userId,
        seguido_id: target.id,
        estado: 'pendente',
      });
      if (!retry.error) {
        notifySocialChanged();
        return { ok: true, estado: 'pendente' };
      }
      return {
        ok: false,
        error: mapSocialError(
          retry.error,
          'Não foi possível enviar a solicitação para seguir.'
        ),
      };
    }

    // Duplicata idempotente (já existe linha de seguimento)
    if (error.code === '23505') {
      notifySocialChanged();
      return { ok: true, estado: desiredEstado };
    }

    return {
      ok: false,
      error: mapSocialError(
        error,
        'Não foi possível seguir este usuário agora.'
      ),
    };
  }

  notifySocialChanged();
  return { ok: true, estado: desiredEstado };
}

export async function cancelOrUnfollowUser(
  userId: string,
  targetId: string
): Promise<SocialActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error } = await supabase
    .from('seguimentos')
    .delete()
    .eq('seguidor_id', userId)
    .eq('seguido_id', targetId);

  if (error) {
    return {
      ok: false,
      error: mapSocialError(
        error,
        'Não foi possível atualizar o seguimento agora.'
      ),
    };
  }

  notifySocialChanged();
  return { ok: true };
}

export async function acceptFollowRequest(
  userId: string,
  seguidorId: string
): Promise<SocialActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { data, error } = await supabase
    .from('seguimentos')
    .update({ estado: 'aceito' })
    .eq('seguido_id', userId)
    .eq('seguidor_id', seguidorId)
    .eq('estado', 'pendente')
    .select('seguidor_id')
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      error: mapSocialError(
        error,
        'Não foi possível aceitar esta solicitação.'
      ),
    };
  }

  if (!data) {
    notifySocialChanged();
    return {
      ok: false,
      error: 'Esta solicitação não está mais pendente.',
    };
  }

  notifySocialChanged();
  return { ok: true };
}

export async function declineOrRemoveFollower(
  userId: string,
  seguidorId: string
): Promise<SocialActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error } = await supabase
    .from('seguimentos')
    .delete()
    .eq('seguido_id', userId)
    .eq('seguidor_id', seguidorId);

  if (error) {
    return {
      ok: false,
      error: mapSocialError(
        error,
        'Não foi possível remover este seguidor agora.'
      ),
    };
  }

  notifySocialChanged();
  return { ok: true };
}

export async function blockUser(
  userId: string,
  targetId: string
): Promise<SocialActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error } = await supabase.from('bloqueios').insert({
    bloqueador_id: userId,
    bloqueado_id: targetId,
  });

  if (error && error.code !== '23505') {
    return {
      ok: false,
      error: mapSocialError(
        error,
        'Não foi possível bloquear esta conta agora.'
      ),
    };
  }

  notifySocialChanged();
  return { ok: true };
}

export async function unblockUser(
  userId: string,
  targetId: string
): Promise<SocialActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error } = await supabase
    .from('bloqueios')
    .delete()
    .eq('bloqueador_id', userId)
    .eq('bloqueado_id', targetId);

  if (error) {
    return {
      ok: false,
      error: mapSocialError(
        error,
        'Não foi possível desbloquear esta conta agora.'
      ),
    };
  }

  notifySocialChanged();
  return { ok: true };
}

export async function fetchBlockedUsers(): Promise<FetchBlockedUsersResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      blocked: [],
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { data, error } = await supabase.rpc('listar_meus_bloqueios');
  if (error) {
    return {
      ok: false,
      blocked: [],
      error: mapSocialError(
        error,
        'Não foi possível carregar suas contas bloqueadas.'
      ),
    };
  }

  const blocked: BlockedUserEntry[] = (data ?? []).map((row) => ({
    bloqueadoId: row.bloqueado_id,
    nome: row.nome,
    username: row.username,
    createdAt: row.created_at,
  }));

  return { ok: true, blocked };
}

interface RawFriendJourneyRow {
  readonly id: string;
  readonly status: string;
  readonly nota: number | null;
  readonly updated_at: string;
  readonly fim?: string | null;
  readonly fim_precisao?: string | null;
  readonly item: {
    readonly id: string;
    readonly tipo: string;
    readonly titulo: string;
    readonly capa: string | null;
    readonly capa_externa_url?: string | null;
    readonly total: number | null;
    readonly unidade: string | null;
  } | null;
}

export async function fetchFriendProfileByUsername(
  meId: string,
  rawUsername: string
): Promise<FetchFriendProfileResult> {
  const parsed = usernameParamSchema.safeParse(rawUsername);
  if (!parsed.success) {
    return {
      ok: false,
      detail: null,
      notFound: true,
      error:
        'Não foi possível carregar este perfil. A conta pode estar indisponível ou bloqueada.',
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

  const { data: profileRow, error: profileError } = await supabase
    .from('perfis')
    .select('id, nome, username, publico, bio, avatar_preset, avatar_url')
    .eq('username', parsed.data)
    .maybeSingle();

  if (profileError) {
    return {
      ok: false,
      detail: null,
      error: mapSocialError(
        profileError,
        'Não foi possível carregar este perfil. Tente novamente.'
      ),
    };
  }

  if (!profileRow) {
    return {
      ok: false,
      detail: null,
      notFound: true,
      error:
        'Não foi possível carregar este perfil. A conta pode estar indisponível ou bloqueada.',
    };
  }

  const signedAvatarUrl = profileRow.avatar_url
    ? await createSignedAvatarUrl(profileRow.avatar_url)
    : null;

  const profile: SocialProfileSummary = {
    id: profileRow.id,
    nome: profileRow.nome,
    username: profileRow.username,
    publico: profileRow.publico,
    bio: profileRow.bio ?? null,
    avatarPreset: profileRow.avatar_preset ?? null,
    avatarUrl: signedAvatarUrl,
  };
  const isSelf = profile.id === meId;

  let relation: FollowRelationStatus = 'none';
  let incomingPending = false;
  let followsMe = false;

  const countsPromise =
    typeof supabase.rpc === 'function'
      ? supabase.rpc('obter_contadores_perfil', { p_perfil_id: profile.id })
      : Promise.resolve({ data: null, error: null });

  let countsRes: {
    data: { seguidores: number; seguindo: number }[] | null;
    error: unknown;
  };

  if (!isSelf) {
    const [outgoingRes, incomingRes, rpcCounts] = await Promise.all([
      supabase
        .from('seguimentos')
        .select('estado')
        .eq('seguidor_id', meId)
        .eq('seguido_id', profile.id)
        .maybeSingle(),
      supabase
        .from('seguimentos')
        .select('estado')
        .eq('seguidor_id', profile.id)
        .eq('seguido_id', meId)
        .maybeSingle(),
      countsPromise,
    ]);
    countsRes = rpcCounts;

    if (outgoingRes.error || incomingRes.error) {
      return {
        ok: false,
        detail: null,
        error: mapSocialError(
          outgoingRes.error ?? incomingRes.error,
          'Não foi possível verificar sua conexão com este perfil.'
        ),
      };
    }

    if (outgoingRes.data?.estado === 'aceito') {
      relation = 'following';
    } else if (outgoingRes.data?.estado === 'pendente') {
      relation = 'pending_outgoing';
    }
    incomingPending = incomingRes.data?.estado === 'pendente';
    followsMe = incomingRes.data?.estado === 'aceito';
  } else {
    countsRes = await countsPromise;
  }

  const countRow =
    !countsRes.error && Array.isArray(countsRes.data) && countsRes.data[0]
      ? countsRes.data[0]
      : null;
  const followersCount = countRow ? countRow.seguidores : null;
  const followingCount = countRow ? countRow.seguindo : null;

  const canViewContent = isSelf || profile.publico || relation === 'following';

  if (!canViewContent) {
    return {
      ok: true,
      detail: {
        profile,
        isSelf,
        relation,
        incomingPending,
        followsMe,
        followersCount,
        followingCount,
        canViewContent: false,
        journeys: [],
        recentActivities: [],
      },
    };
  }

  // Conteúdo visível sempre filtrado pelo RLS no servidor
  const { data: journeysData, error: journeysError } = await supabase
    .from('jornadas')
    .select(
      'id, status, nota, updated_at, fim, fim_precisao, item:itens!jornadas_item_dono_fkey(id, tipo, titulo, capa, capa_externa_url, total, unidade)'
    )
    .eq('usuario_id', profile.id)
    .order('updated_at', { ascending: false })
    .limit(30);

  if (journeysError) {
    return {
      ok: false,
      detail: null,
      error: mapSocialError(
        journeysError,
        'Não foi possível carregar as jornadas deste perfil.'
      ),
    };
  }

  const rawJourneys = (journeysData ?? []) as unknown as RawFriendJourneyRow[];
  const validJourneys = rawJourneys.filter(
    (
      row
    ): row is RawFriendJourneyRow & {
      item: NonNullable<RawFriendJourneyRow['item']>;
    } => row.item !== null
  );

  const uniqueCoverPaths = Array.from(
    new Set(
      validJourneys
        .map((row) => row.item.capa)
        .filter((p): p is string => typeof p === 'string' && p.length > 0)
    )
  );

  const signedUrlMap = new Map<string, string>();
  const missingCoverPaths: string[] = [];
  for (const path of uniqueCoverPaths) {
    const cached = getCachedSignedUrl('capas', path);
    if (cached) {
      signedUrlMap.set(path, cached);
    } else {
      missingCoverPaths.push(path);
    }
  }
  if (missingCoverPaths.length > 0) {
    const { data: signedList } = await supabase.storage
      .from('capas')
      .createSignedUrls(missingCoverPaths, 3600);
    for (const item of signedList ?? []) {
      if (item.path && item.signedUrl) {
        setCachedSignedUrl('capas', item.path, item.signedUrl);
        signedUrlMap.set(item.path, item.signedUrl);
      }
    }
  }

  const journeys: FriendJourneyCard[] = validJourneys.map((row) => ({
    jornadaId: row.id,
    itemId: row.item.id,
    tipo: row.item.tipo as ItemTipo,
    titulo: row.item.titulo,
    coverUrl: resolveItemCoverUrl(
      row.item.capa ? (signedUrlMap.get(row.item.capa) ?? null) : null,
      row.item.capa_externa_url ?? null
    ),
    status: row.status as StatusKey,
    nota: row.nota,
    updatedAt: row.updated_at,
    total: row.item.total,
    unidade: (row.item.unidade as ItemUnidade | null) ?? null,
    fim: row.fim ?? null,
    fimPrecisao: (row.fim_precisao as DataPrecisao | null) ?? null,
  }));

  const journeyIds = validJourneys.map((row) => row.id);
  const journeyById = new Map(validJourneys.map((row) => [row.id, row]));
  let recentActivities: FriendActivityItem[] = [];

  if (journeyIds.length > 0) {
    const [registrosRes, comentariosRes] = await Promise.all([
      supabase
        .from('registros')
        .select(
          'id, jornada_id, data, valor_atual, avanco, temporada, episodio, created_at'
        )
        .in('jornada_id', journeyIds)
        .order('data', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(10),
      supabase
        .from('comentarios')
        .select('jornada_id, texto')
        .in('jornada_id', journeyIds),
    ]);

    if (registrosRes.error || comentariosRes.error) {
      return {
        ok: false,
        detail: null,
        error: mapSocialError(
          registrosRes.error ?? comentariosRes.error,
          'Não foi possível carregar as atividades recentes deste perfil.'
        ),
      };
    }

    const rawRegistros = registrosRes.data ?? [];
    const registroIds = rawRegistros.map((r) => r.id);
    const reactionsByRegistro = new Map<
      string,
      { readonly usuario_id: string; readonly tipo: string }[]
    >();

    if (registroIds.length > 0) {
      const { data: reacoesData, error: reacoesError } = await supabase
        .from('reacoes')
        .select('registro_id, usuario_id, tipo')
        .in('registro_id', registroIds);

      if (reacoesError) {
        return {
          ok: false,
          detail: null,
          error: mapSocialError(
            reacoesError,
            'Não foi possível carregar as reações das atividades recentes.'
          ),
        };
      }

      for (const row of reacoesData ?? []) {
        const list = reactionsByRegistro.get(row.registro_id);
        if (list) {
          list.push({ usuario_id: row.usuario_id, tipo: row.tipo });
        } else {
          reactionsByRegistro.set(row.registro_id, [
            { usuario_id: row.usuario_id, tipo: row.tipo },
          ]);
        }
      }
    }

    const commentByJourneyId = new Map<string, string>();
    for (const c of comentariosRes.data ?? []) {
      if (c.texto) {
        commentByJourneyId.set(c.jornada_id, c.texto);
      }
    }

    const attachedCommentJourneys = new Set<string>();
    recentActivities = rawRegistros
      .map((rec): FriendActivityItem | null => {
        const j = journeyById.get(rec.jornada_id);
        if (!j) return null;
        const rawComment = commentByJourneyId.get(j.id) ?? null;
        let comentarioTexto: string | null = null;
        if (rawComment && !attachedCommentJourneys.has(j.id)) {
          attachedCommentJourneys.add(j.id);
          comentarioTexto = rawComment;
        }
        const reactionRows = reactionsByRegistro.get(rec.id) ?? [];
        return {
          registroId: rec.id,
          jornadaId: j.id,
          tipo: j.item.tipo as ItemTipo,
          titulo: j.item.titulo,
          coverUrl: resolveItemCoverUrl(
            j.item.capa ? (signedUrlMap.get(j.item.capa) ?? null) : null,
            j.item.capa_externa_url ?? null
          ),
          status: j.status as StatusKey,
          nota: j.nota,
          valorAtual: rec.valor_atual,
          avanco: rec.avanco,
          temporada: rec.temporada,
          episodio: rec.episodio,
          total: j.item.total,
          unidade: (j.item.unidade as ItemUnidade | null) ?? null,
          data: rec.data,
          comentarioTexto,
          reactions:
            reactionRows.length > 0
              ? summarizeReactions(reactionRows, meId)
              : createEmptyReactionSummary(),
        };
      })
      .filter((item): item is FriendActivityItem => item !== null);
  }

  return {
    ok: true,
    detail: {
      profile,
      isSelf,
      relation,
      incomingPending,
      followsMe,
      followersCount,
      followingCount,
      canViewContent: true,
      journeys,
      recentActivities,
    },
  };
}

interface RawFeedJourneyRow {
  readonly id: string;
  readonly usuario_id: string;
  readonly status: string;
  readonly nota: number | null;
  readonly updated_at: string;
  readonly item: {
    readonly id: string;
    readonly tipo: string;
    readonly titulo: string;
    readonly capa: string | null;
    readonly capa_externa_url?: string | null;
    readonly total: number | null;
    readonly unidade: string | null;
  } | null;
}

export async function fetchFriendsActivityFeed(
  meId: string,
  options?: { readonly limit?: number; readonly offset?: number }
): Promise<FetchFriendsActivityFeedResult> {
  const pageLimit = Math.max(1, options?.limit ?? FEED_PAGE_SIZE);
  const pageOffset = Math.max(0, options?.offset ?? 0);
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      items: [],
      hasAcceptedFollowings: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { data: followRows, error: followError } = await supabase
    .from('seguimentos')
    .select('seguido_id')
    .eq('seguidor_id', meId)
    .eq('estado', 'aceito');

  if (followError) {
    return {
      ok: false,
      items: [],
      hasAcceptedFollowings: false,
      error: mapSocialError(
        followError,
        'Não foi possível carregar as atividades dos seus amigos.'
      ),
    };
  }

  const followedIds = Array.from(
    new Set(
      (followRows ?? [])
        .map((r) => r.seguido_id)
        .filter((id) => id && id !== meId)
    )
  );

  if (followedIds.length === 0) {
    return {
      ok: true,
      items: [],
      hasAcceptedFollowings: false,
    };
  }

  const [profilesRes, journeysRes] = await Promise.all([
    supabase
      .from('perfis')
      .select('id, nome, username, publico, bio, avatar_preset, avatar_url')
      .in('id', followedIds),
    supabase
      .from('jornadas')
      .select(
        'id, usuario_id, status, nota, updated_at, item:itens!jornadas_item_dono_fkey(id, tipo, titulo, capa, capa_externa_url, total, unidade)'
      )
      .in('usuario_id', followedIds)
      .order('updated_at', { ascending: false })
      .limit(80),
  ]);

  if (profilesRes.error || journeysRes.error) {
    return {
      ok: false,
      items: [],
      hasAcceptedFollowings: true,
      error: mapSocialError(
        profilesRes.error ?? journeysRes.error,
        'Não foi possível carregar as atividades dos seus amigos.'
      ),
    };
  }

  const authorAvatarMap = await createSignedAvatarUrlMap(
    (profilesRes.data ?? []).map((p) => p.avatar_url)
  );

  const authorMap = new Map<string, SocialProfileSummary>();
  for (const p of profilesRes.data ?? []) {
    authorMap.set(p.id, {
      id: p.id,
      nome: p.nome,
      username: p.username,
      publico: p.publico,
      bio: p.bio ?? null,
      avatarPreset: p.avatar_preset ?? null,
      avatarUrl: p.avatar_url ? (authorAvatarMap.get(p.avatar_url) ?? null) : null,
    });
  }

  const rawJourneys = (journeysRes.data ?? []) as unknown as RawFeedJourneyRow[];
  const validJourneys = rawJourneys.filter(
    (
      row
    ): row is RawFeedJourneyRow & {
      readonly item: NonNullable<RawFeedJourneyRow['item']>;
    } => row.item !== null && authorMap.has(row.usuario_id)
  );

  if (validJourneys.length === 0) {
    return {
      ok: true,
      items: [],
      hasAcceptedFollowings: true,
    };
  }

  const journeyIds = validJourneys.map((j) => j.id);
  const journeyById = new Map(validJourneys.map((j) => [j.id, j]));

  const [registrosRes, comentariosRes] = await Promise.all([
    supabase
      .from('registros')
      .select(
        'id, jornada_id, data, valor_atual, avanco, temporada, episodio, created_at'
      )
      .in('jornada_id', journeyIds)
      .order('data', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('comentarios')
      .select('jornada_id, texto')
      .in('jornada_id', journeyIds),
  ]);

  if (registrosRes.error || comentariosRes.error) {
    return {
      ok: false,
      items: [],
      hasAcceptedFollowings: true,
      hasMore: false,
      error: mapSocialError(
        registrosRes.error ?? comentariosRes.error,
        'Não foi possível carregar as atividades dos seus amigos.'
      ),
    };
  }

  const rawRegistros = registrosRes.data ?? [];
  const commentByJourneyId = new Map<string, string>();
  for (const c of comentariosRes.data ?? []) {
    if (c.texto) {
      commentByJourneyId.set(c.jornada_id, c.texto);
    }
  }

  const journeysWithRecords = new Set(rawRegistros.map((r) => r.jornada_id));
  const derivedJourneys = validJourneys.filter(
    (j) =>
      !journeysWithRecords.has(j.id) &&
      (j.status === 'concluido' ||
        j.nota !== null ||
        commentByJourneyId.has(j.id))
  );

  if (rawRegistros.length === 0 && derivedJourneys.length === 0) {
    return {
      ok: true,
      items: [],
      hasAcceptedFollowings: true,
      hasMore: false,
    };
  }

  const registroIds = rawRegistros.map((r) => r.id);
  const uniqueCoverPaths = Array.from(
    new Set(
      [
        ...rawRegistros.map((r) => journeyById.get(r.jornada_id)?.item.capa ?? null),
        ...derivedJourneys.map((j) => j.item.capa ?? null),
      ].filter((p): p is string => Boolean(p))
    )
  );

  const signedUrlMap = new Map<string, string>();
  const missingCoverPaths: string[] = [];
  for (const path of uniqueCoverPaths) {
    const cached = getCachedSignedUrl('capas', path);
    if (cached) {
      signedUrlMap.set(path, cached);
    } else {
      missingCoverPaths.push(path);
    }
  }

  const [reacoesRes, signedCoversRes] = await Promise.all([
    registroIds.length > 0
      ? supabase
          .from('reacoes')
          .select('registro_id, usuario_id, tipo')
          .in('registro_id', registroIds)
      : Promise.resolve({ data: [], error: null }),
    missingCoverPaths.length > 0
      ? supabase.storage
          .from('capas')
          .createSignedUrls(missingCoverPaths, 3600)
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (reacoesRes.error) {
    return {
      ok: false,
      items: [],
      hasAcceptedFollowings: true,
      hasMore: false,
      error: mapSocialError(
        reacoesRes.error,
        'Não foi possível carregar as reações das atividades.'
      ),
    };
  }

  for (const entry of signedCoversRes.data ?? []) {
    if (entry.path && entry.signedUrl) {
      setCachedSignedUrl('capas', entry.path, entry.signedUrl);
      signedUrlMap.set(entry.path, entry.signedUrl);
    }
  }

  const reactionsByRegistro = new Map<
    string,
    { readonly usuario_id: string; readonly tipo: string }[]
  >();
  for (const row of reacoesRes.data ?? []) {
    const list = reactionsByRegistro.get(row.registro_id);
    if (list) {
      list.push({ usuario_id: row.usuario_id, tipo: row.tipo });
    } else {
      reactionsByRegistro.set(row.registro_id, [
        { usuario_id: row.usuario_id, tipo: row.tipo },
      ]);
    }
  }

  const attachedCommentJourneys = new Set<string>();
  const recordItems: ActivityFeedItem[] = rawRegistros
    .map((rec): ActivityFeedItem | null => {
      const j = journeyById.get(rec.jornada_id);
      if (!j) return null;
      const author = authorMap.get(j.usuario_id);
      if (!author) return null;

      const rawComment = commentByJourneyId.get(j.id) ?? null;
      let comentarioTexto: string | null = null;
      if (rawComment && !attachedCommentJourneys.has(j.id)) {
        attachedCommentJourneys.add(j.id);
        comentarioTexto = rawComment;
      }

      const reactionRows = reactionsByRegistro.get(rec.id) ?? [];
      return {
        registroId: rec.id,
        jornadaId: j.id,
        author,
        tipo: j.item.tipo as ItemTipo,
        titulo: j.item.titulo,
        coverUrl: resolveItemCoverUrl(
          j.item.capa ? (signedUrlMap.get(j.item.capa) ?? null) : null,
          j.item.capa_externa_url ?? null
        ),
        status: j.status as StatusKey,
        nota: j.nota,
        valorAtual: rec.valor_atual,
        avanco: rec.avanco,
        temporada: rec.temporada,
        episodio: rec.episodio,
        total: j.item.total,
        unidade: (j.item.unidade as ItemUnidade | null) ?? null,
        data: rec.data,
        createdAt: rec.created_at,
        comentarioTexto,
        reactions:
          reactionRows.length > 0
            ? summarizeReactions(reactionRows, meId)
            : createEmptyReactionSummary(),
        canReact: true,
      };
    })
    .filter((item): item is ActivityFeedItem => item !== null);

  const derivedItems: ActivityFeedItem[] = derivedJourneys
    .map((j): ActivityFeedItem | null => {
      const author = authorMap.get(j.usuario_id);
      if (!author) return null;
      return {
        registroId: `journey-${j.id}`,
        jornadaId: j.id,
        author,
        tipo: j.item.tipo as ItemTipo,
        titulo: j.item.titulo,
        coverUrl: resolveItemCoverUrl(
          j.item.capa ? (signedUrlMap.get(j.item.capa) ?? null) : null,
          j.item.capa_externa_url ?? null
        ),
        status: j.status as StatusKey,
        nota: j.nota,
        valorAtual: null,
        avanco: null,
        temporada: null,
        episodio: null,
        total: j.item.total,
        unidade: (j.item.unidade as ItemUnidade | null) ?? null,
        data: j.updated_at,
        createdAt: j.updated_at,
        comentarioTexto: commentByJourneyId.get(j.id) ?? null,
        reactions: createEmptyReactionSummary(),
        canReact: false,
      };
    })
    .filter((item): item is ActivityFeedItem => item !== null);

  const combined = [...recordItems, ...derivedItems].sort((a, b) => {
    const timeA = Date.parse(a.data || a.createdAt) || 0;
    const timeB = Date.parse(b.data || b.createdAt) || 0;
    return timeB - timeA;
  });

  const pagedItems = combined.slice(pageOffset, pageOffset + pageLimit);
  const hasMore = combined.length > pageOffset + pageLimit;

  return {
    ok: true,
    items: pagedItems,
    hasAcceptedFollowings: true,
    hasMore,
  };
}

export async function toggleReaction(
  meId: string,
  registroId: string,
  tipo: ReactionTipo,
  currentReaction: ReactionTipo | null
): Promise<ToggleReactionResult> {
  const parsed = reactionTypeSchema.safeParse(tipo);
  if (!parsed.success) {
    return {
      ok: false,
      nextReaction: currentReaction,
      error: 'Tipo de reação inválido.',
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      nextReaction: currentReaction,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  if (currentReaction === parsed.data) {
    const { error } = await supabase
      .from('reacoes')
      .delete()
      .eq('usuario_id', meId)
      .eq('registro_id', registroId);

    if (error) {
      return {
        ok: false,
        nextReaction: currentReaction,
        error: mapSocialError(
          error,
          'Não foi possível remover sua reação agora.'
        ),
      };
    }

    return { ok: true, nextReaction: null };
  }

  const { error } = await supabase.from('reacoes').upsert(
    {
      usuario_id: meId,
      registro_id: registroId,
      tipo: parsed.data,
    },
    { onConflict: 'usuario_id,registro_id' }
  );

  if (error) {
    return {
      ok: false,
      nextReaction: currentReaction,
      error: mapSocialError(
        error,
        'Não foi possível registrar sua reação agora.'
      ),
    };
  }

  return { ok: true, nextReaction: parsed.data };
}

export async function copyOrShareInviteLink(
  username: string,
  options?: { readonly isSelf?: boolean }
): Promise<InviteShareResult> {
  const isSelf = options?.isSelf !== false;
  const cleanUsername = username.replace(/^@+/, '').trim();
  const origin =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? window.location?.origin
      : null;
  const { url } = buildInviteLink(username, origin);

  if (Platform.OS === 'web') {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      try {
        await navigator.clipboard.writeText(url);
        return { ok: true, mode: 'copied', url };
      } catch {
        // Fallback para execCommand quando a permissão de Clipboard API é negada
      }
    }

    if (typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.setAttribute('readonly', 'true');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.pointerEvents = 'none';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (copied) {
          return { ok: true, mode: 'copied', url };
        }
      } catch {
        // Continua para erro amigável
      }
    }

    return {
      ok: false,
      error: 'Não foi possível copiar o link de convite automaticamente.',
    };
  }

  try {
    await Share.share({
      title: isSelf ? 'Convite para o Trilou' : 'Perfil no Trilou',
      message: isSelf
        ? `Me acompanhe no Trilou: ${url}`
        : `Confira o perfil de @${cleanUsername} no Trilou: ${url}`,
      url,
    });
    return { ok: true, mode: 'shared', url };
  } catch {
    return {
      ok: false,
      error: isSelf
        ? 'Não foi possível compartilhar seu link de convite.'
        : 'Não foi possível compartilhar este perfil agora.',
    };
  }
}
