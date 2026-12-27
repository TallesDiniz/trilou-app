import { z } from 'zod';

import {
  formatNumberPtBr,
  formatRecordDeltaLabel,
  formatRecordPrimaryLabel,
  type ProgressRecord,
} from './journey-schemas';
import type { ItemTipo, ItemUnidade } from './library-schemas';
import type { StatusKey } from './theme-tokens';

export interface SocialProfileSummary {
  readonly id: string;
  readonly nome: string;
  readonly username: string;
  readonly publico: boolean;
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
}

export interface FriendProfileDetail {
  readonly profile: SocialProfileSummary;
  readonly isSelf: boolean;
  readonly relation: FollowRelationStatus;
  readonly incomingPending: boolean;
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
  >
): string {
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
