import { z } from 'zod';

import {
  computeJourneyProgress,
  formatNumberPtBr,
  formatRecordDeltaLabel,
  formatRecordPrimaryLabel,
  formatRelativeUpdatePtBr,
  type ProgressRecord,
} from './journey-schemas';
import type { DataPrecisao, ItemTipo, ItemUnidade } from './library-schemas';
import type { StatusKey } from './theme-tokens';

export interface SocialProfileSummary {
  readonly id: string;
  readonly nome: string;
  readonly username: string;
  readonly publico: boolean;
  readonly bio?: string | null;
  readonly avatarPreset?: string | null;
  readonly avatarUrl?: string | null;
}

export type FollowRelationStatus = 'none' | 'pending_outgoing' | 'following';

export interface FollowRequestEntry extends SocialProfileSummary {
  readonly createdAt: string;
}

export interface FollowerEntry extends SocialProfileSummary {
  readonly createdAt: string;
}

export interface FollowingEntry extends SocialProfileSummary {
  readonly estado: 'pendente' | 'aceito';
  readonly createdAt: string;
}

export interface BlockedUserEntry {
  readonly bloqueadoId: string;
  readonly nome: string;
  readonly username: string;
  readonly createdAt: string;
}

export interface SearchProfileResult extends SocialProfileSummary {
  readonly relation: FollowRelationStatus;
  readonly incomingPending: boolean;
}

export interface SocialOverviewData {
  readonly requests: readonly FollowRequestEntry[];
  readonly followers: readonly FollowerEntry[];
  readonly following: readonly FollowingEntry[];
  readonly blockedCount: number;
}

export interface FriendJourneyCard {
  readonly jornadaId: string;
  readonly itemId: string;
  readonly tipo: ItemTipo;
  readonly titulo: string;
  readonly coverUrl: string | null;
  readonly status: StatusKey;
  readonly nota: number | null;
  readonly updatedAt: string;
  readonly total?: number | null;
  readonly unidade?: ItemUnidade | null;
  readonly fim?: string | null;
  readonly fimPrecisao?: DataPrecisao | null;
}

export const REACTION_TYPES = [
  'curtir',
  'aplaudir',
  'surpresa',
  'fogo',
] as const;

export type ReactionTipo = (typeof REACTION_TYPES)[number];

export const reactionTypeSchema = z.enum(REACTION_TYPES);

export const REACTION_META: Record<
  ReactionTipo,
  {
    readonly label: string;
    readonly iconName: 'heart' | 'thumbs-up' | 'sparkles' | 'flame';
  }
> = {
  curtir: { label: 'Curtir', iconName: 'heart' },
  aplaudir: { label: 'Aplaudir', iconName: 'thumbs-up' },
  surpresa: { label: 'Surpresa', iconName: 'sparkles' },
  fogo: { label: 'Fogo', iconName: 'flame' },
};

export type ReactionCounts = Readonly<Record<ReactionTipo, number>>;

export interface ReactionSummary {
  readonly counts: ReactionCounts;
  readonly myReaction: ReactionTipo | null;
}

export interface FriendActivityItem {
  readonly registroId: string;
  readonly jornadaId: string;
  readonly tipo: ItemTipo;
  readonly titulo: string;
  readonly coverUrl: string | null;
  readonly status: StatusKey;
  readonly nota: number | null;
  readonly valorAtual: number | null;
  readonly avanco: number | null;
  readonly temporada: number | null;
  readonly episodio: number | null;
  readonly total: number | null;
  readonly unidade: ItemUnidade | null;
  readonly data: string;
  readonly comentarioTexto: string | null;
  readonly reactions: ReactionSummary;
  readonly canReact?: boolean;
}

export interface ActivityFeedItem extends FriendActivityItem {
  readonly author: SocialProfileSummary;
  readonly createdAt: string;
}

export interface FriendProfileDetail {
  readonly profile: SocialProfileSummary;
  readonly isSelf: boolean;
  readonly relation: FollowRelationStatus;
  readonly incomingPending: boolean;
  readonly followsMe?: boolean;
  readonly followersCount?: number | null;
  readonly followingCount?: number | null;
  readonly canViewContent: boolean;
  readonly journeys: readonly FriendJourneyCard[];
  readonly recentActivities: readonly FriendActivityItem[];
}

export const socialSearchSchema = z
  .string()
  .transform((raw) => raw.trim().replace(/^@+/, ''))
  .pipe(
    z
      .string()
      .min(2, 'Digite pelo menos 2 caracteres para buscar.')
      .max(60, 'A busca pode ter no máximo 60 caracteres.')
  );

export const usernameParamSchema = z
  .string()
  .transform((raw) => raw.trim().replace(/^@+/, '').toLowerCase())
  .pipe(
    z
      .string()
      .min(3, 'Nome de usuário inválido.')
      .max(30, 'Nome de usuário inválido.')
      .regex(/^[a-z0-9_]+$/, 'Nome de usuário inválido.')
  );

/**
 * Remove curingas/delimitadores de PostgREST (`*`, `,`, `(`, `)`) e escapa
 * caracteres especiais de LIKE (`\`, `%`, `_`) para busca segura em `.or(...)`.
 */
export function sanitizePostgrestIlikeTerm(term: string): string {
  const cleaned = term
    .replace(/[*]/g, '')
    .replace(/[,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');
}

/**
 * Garante que o termo sanitizado tenha pelo menos 2 caracteres úteis
 * (desconsiderando barras de escape) antes de disparar consulta no banco.
 */
export function hasMinimumSearchChars(sanitizedTerm: string): boolean {
  return sanitizedTerm.replace(/\\(.)/g, '$1').trim().length >= 2;
}

export function buildInviteLink(
  username: string,
  origin?: string | null
): { readonly url: string; readonly display: string } {
  const clean = username.trim().replace(/^@+/, '').toLowerCase();
  const baseOrigin =
    origin && origin.trim().length > 0
      ? origin.replace(/\/+$/, '')
      : 'https://trilou.app';
  const url = `${baseOrigin}/u/${clean}`;
  const display = url.replace(/^https?:\/\//i, '');
  return { url, display };
}

export function formatFriendProgressSentence(
  item: Pick<
    FriendActivityItem,
    | 'tipo'
    | 'unidade'
    | 'total'
    | 'valorAtual'
    | 'avanco'
    | 'temporada'
    | 'episodio'
    | 'data'
  > &
    Partial<Pick<FriendActivityItem, 'status' | 'nota' | 'comentarioTexto' | 'canReact'>>
): string {
  const isJourneyOnlyEvent =
    item.canReact === false &&
    item.valorAtual === null &&
    item.avanco === null &&
    item.temporada === null &&
    item.episodio === null;

  if (isJourneyOnlyEvent) {
    if (item.status === 'concluido' && item.nota !== null && item.nota !== undefined) {
      return 'Concluiu e avaliou esta obra';
    }
    if (item.status === 'concluido') {
      return 'Concluiu esta obra';
    }
    if (item.comentarioTexto) {
      return 'Publicou uma resenha';
    }
    if (item.nota !== null && item.nota !== undefined) {
      return 'Avaliou esta obra';
    }
    return 'Atualizou esta jornada';
  }

  const pseudoRecord: ProgressRecord = {
    id: 'activity',
    jornadaId: 'activity',
    data: item.data,
    valorAtual: item.valorAtual,
    avanco: item.avanco,
    temporada: item.temporada,
    episodio: item.episodio,
    createdAt: item.data,
  };

  if (item.tipo === 'filme') {
    return 'Marcou o filme como visto';
  }

  const primary = formatRecordPrimaryLabel(
    pseudoRecord,
    item.tipo,
    item.unidade
  );
  const delta = formatRecordDeltaLabel(pseudoRecord, item.tipo, item.unidade);
  const totalPart =
    item.total && item.total > 0 && item.unidade !== 'porcentagem'
      ? ` de ${formatNumberPtBr(item.total)}`
      : '';
  const deltaPart = delta ? ` (${delta})` : '';

  if (item.tipo === 'livro' && item.unidade !== 'porcentagem') {
    return `Avançou para ${primary.toLowerCase()}${totalPart}${deltaPart}`;
  }
  if (item.tipo === 'serie') {
    return `Assistiu ${primary}${deltaPart}`;
  }
  return `Atualizou para ${primary}${totalPart}${deltaPart}`;
}

export function createEmptyReactionCounts(): ReactionCounts {
  return {
    curtir: 0,
    aplaudir: 0,
    surpresa: 0,
    fogo: 0,
  };
}

export function createEmptyReactionSummary(): ReactionSummary {
  return {
    counts: createEmptyReactionCounts(),
    myReaction: null,
  };
}

export function summarizeReactions(
  rows: readonly { readonly usuario_id: string; readonly tipo: string }[],
  meId: string
): ReactionSummary {
  const counts: Record<ReactionTipo, number> = {
    curtir: 0,
    aplaudir: 0,
    surpresa: 0,
    fogo: 0,
  };
  let myReaction: ReactionTipo | null = null;

  for (const row of rows) {
    const parsed = reactionTypeSchema.safeParse(row.tipo);
    if (!parsed.success) continue;
    counts[parsed.data] += 1;
    if (row.usuario_id === meId) {
      myReaction = parsed.data;
    }
  }

  return { counts, myReaction };
}

export function applyOptimisticReaction(
  current: ReactionSummary,
  nextTipo: ReactionTipo
): {
  readonly nextSummary: ReactionSummary;
  readonly action: 'remove' | 'upsert';
} {
  const nextCounts: Record<ReactionTipo, number> = {
    ...current.counts,
  };

  if (current.myReaction === nextTipo) {
    nextCounts[nextTipo] = Math.max(0, nextCounts[nextTipo] - 1);
    return {
      nextSummary: { counts: nextCounts, myReaction: null },
      action: 'remove',
    };
  }

  if (current.myReaction) {
    nextCounts[current.myReaction] = Math.max(
      0,
      nextCounts[current.myReaction] - 1
    );
  }
  nextCounts[nextTipo] += 1;

  return {
    nextSummary: { counts: nextCounts, myReaction: nextTipo },
    action: 'upsert',
  };
}

export function computeActivityProgressPercent(
  item: Pick<
    FriendActivityItem,
    'tipo' | 'status' | 'unidade' | 'total' | 'valorAtual' | 'temporada' | 'episodio' | 'data'
  >
): number | null {
  if (item.status !== 'em_andamento') return null;
  const computed = computeJourneyProgress({
    tipo: item.tipo,
    total: item.total,
    unidade: item.unidade,
    status: item.status,
    latest: {
      valorAtual: item.valorAtual,
      temporada: item.temporada,
      episodio: item.episodio,
      data: item.data,
    },
  });
  return computed.percent;
}

export function formatActivityTimestampPtBr(
  iso: string,
  now: Date = new Date()
): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return formatRelativeUpdatePtBr(iso);
  }

  const diffMs = now.getTime() - parsed.getTime();
  if (diffMs < 0) {
    return 'agora';
  }
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;

  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'ontem';
  if (diffDays < 7) return `há ${diffDays} dias`;

  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}
