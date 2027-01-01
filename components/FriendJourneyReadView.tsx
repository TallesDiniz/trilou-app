import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronRight, Star } from 'lucide-react-native';

import { CoverImage } from '@/components/CoverImage';
import { AnimatedProgressBar } from '@/components/MotionPrimitives';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { ReactionBar } from '@/components/ReactionBar';
import { StatusBadge } from '@/components/StatusBadge';
import {
  formatDurationMinutesPtBr,
  getCreatorFieldMeta,
  supportsDurationField,
} from '@/lib/catalog-schemas';
import {
  computeJourneyProgress,
  formatPrecisionDatePtBr,
  formatRecordDeltaLabel,
  formatRecordPrimaryLabel,
  formatRelativeUpdatePtBr,
  type JourneyDetail,
} from '@/lib/journey-schemas';
import { ITEM_TIPO_MAP } from '@/lib/library-schemas';
import {
  notifyReactionChanged,
  subscribeReactionChanged,
  toggleReaction,
} from '@/lib/social';
import {
  applyOptimisticReaction,
  createEmptyReactionCounts,
  type ReactionSummary,
  type ReactionTipo,
} from '@/lib/social-schemas';
import { formatRatingPtBr } from '@/lib/summary';
import { useTheme } from '@/lib/theme';

export interface FriendJourneyReadViewProps {
  readonly detail: JourneyDetail;
  readonly userId: string | null;
  readonly onOpenAuthor: (username: string) => void;
}

const EMPTY_REACTION_SUMMARY: ReactionSummary = {
  counts: createEmptyReactionCounts(),
  myReaction: null,
};

/**
 * Visão somente leitura da jornada de outro usuário (acessada via feed ou perfil
 * de amigo). Respeita o RLS do banco: resenha só aparece quando liberada pelo banco.
 */
export function FriendJourneyReadView({
  detail,
  userId,
  onOpenAuthor,
}: FriendJourneyReadViewProps) {
  const { isDark, colors, brand } = useTheme();
  const [reactionsMap, setReactionsMap] = useState<
    Readonly<Record<string, ReactionSummary>>
  >(() => detail.reactionsByRecordId ?? {});
  const [prevJornadaId, setPrevJornadaId] = useState(detail.jornadaId);
  const [busyReactionIds, setBusyReactionIds] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [reactionError, setReactionError] = useState<string | null>(null);
  const reactionLockRef = useRef<Set<string>>(new Set());

  if (detail.jornadaId !== prevJornadaId) {
    setPrevJornadaId(detail.jornadaId);
    setReactionsMap(detail.reactionsByRecordId ?? {});
    setReactionError(null);
  }

  useEffect(() => {
    return subscribeReactionChanged(({ registroId, summary }) => {
      setReactionsMap((prev) =>
        registroId in prev ? { ...prev, [registroId]: summary } : prev
      );
    });
  }, []);

  const handleToggleReaction = useCallback(
    async (registroId: string, tipo: ReactionTipo) => {
      if (!userId || reactionLockRef.current.has(registroId)) return;
      const previousSummary = reactionsMap[registroId] ?? EMPTY_REACTION_SUMMARY;
      const { nextSummary } = applyOptimisticReaction(previousSummary, tipo);

      reactionLockRef.current.add(registroId);
      setReactionError(null);
      setBusyReactionIds((prev) => ({ ...prev, [registroId]: true }));
      setReactionsMap((prev) => ({ ...prev, [registroId]: nextSummary }));

      const rollback = (message: string) => {
        setReactionsMap((prev) => ({ ...prev, [registroId]: previousSummary }));
        setReactionError(message);
      };

      try {
        const res = await toggleReaction(
          userId,
          registroId,
          tipo,
          previousSummary.myReaction
        );
        if (!res.ok) {
          rollback(res.error ?? 'Não foi possível atualizar sua reação agora.');
          return;
        }
        notifyReactionChanged({ registroId, summary: nextSummary });
      } catch {
        rollback(
          'Não foi possível atualizar sua reação agora. Verifique sua conexão e tente novamente.'
        );
      } finally {
        reactionLockRef.current.delete(registroId);
        setBusyReactionIds((prev) => {
          const next = { ...prev };
          delete next[registroId];
          return next;
        });
      }
    },
    [userId, reactionsMap]
  );

  const latestRec = detail.registros[0] ?? null;
  const progress = computeJourneyProgress({
    tipo: detail.tipo,
    total: detail.total,
    unidade: detail.unidade,
    status: detail.status,
    latest: latestRec
      ? {
          valorAtual: latestRec.valorAtual,
          temporada: latestRec.temporada,
          episodio: latestRec.episodio,
          data: latestRec.data,
        }
      : null,
  });

  const creatorMeta = getCreatorFieldMeta(detail.tipo);
  const durationLabel =
    supportsDurationField(detail.tipo) && detail.duracaoMinutos
      ? formatDurationMinutesPtBr(detail.duracaoMinutos, detail.tipo)
      : null;
  const richMetaParts: string[] = [];
  if (detail.criadorTexto && creatorMeta) {
    richMetaParts.push(`${creatorMeta.label}: ${detail.criadorTexto}`);
  }
  if (durationLabel) {
    richMetaParts.push(durationLabel);
  }

  const inicioLabel = formatPrecisionDatePtBr(
    detail.inicio,
    detail.inicioPrecisao
  );
  const fimLabel = formatPrecisionDatePtBr(detail.fim, detail.fimPrecisao);
  const starStrokeColor = isDark ? brand.amber : brand.navy;

  return (
    <View testID="friend-journey-read-view" className="gap-4">
      {/* Cabeçalho do autor */}
      {detail.author ? (
        <Pressable
          onPress={() => onOpenAuthor(detail.author!.username)}
          accessibilityRole="button"
          accessibilityLabel={`Abrir perfil de ${detail.author.nome}`}
          testID="friend-journey-author-card"
          className="min-h-[56px] flex-row items-center justify-between gap-3 rounded-card border border-border bg-surface p-3 hover:border-tab-active/50 active:bg-surface-elevated"
        >
          <View className="min-w-0 flex-1 flex-row items-center gap-3">
            <ProfileAvatar
              nome={detail.author.nome}
              avatarUrl={detail.author.avatarUrl}
              avatarPreset={detail.author.avatarPreset}
              size="md"
              testID="friend-journey-author-avatar"
            />
            <View className="min-w-0 flex-1">
              <Text
                numberOfLines={1}
                className="font-body-medium text-label-md text-text-primary"
              >
                {detail.author.nome}
              </Text>
              <Text
                numberOfLines={1}
                className="font-body text-label-sm text-text-secondary"
              >
                @{detail.author.username} · Somente leitura
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color={colors.textSecondary} strokeWidth={2} />
        </Pressable>
      ) : null}

      {/* Cartão principal da obra */}
      <View className="gap-4 rounded-card border border-border bg-surface p-4">
        <View className="flex-row items-start gap-4">
          <View className="w-24 shrink-0">
            <CoverImage
              uri={detail.coverUrl}
              tipo={detail.tipo}
              titulo={detail.titulo}
            />
          </View>
          <View className="min-w-0 flex-1 gap-2">
            <Text className="font-body-medium text-label-sm uppercase tracking-wider text-text-secondary">
              {ITEM_TIPO_MAP[detail.tipo].label}
              {detail.numeroCiclo > 1 ? ` · ${detail.numeroCiclo}ª vez` : ''}
            </Text>
            <Text
              testID="friend-journey-title"
              className="font-headline text-headline-md text-text-primary"
            >
              {detail.titulo}
            </Text>
            {richMetaParts.length > 0 ? (
              <Text
                testID="friend-journey-rich-metadata"
                className="font-body text-body-sm text-text-secondary"
              >
                {richMetaParts.join(' · ')}
              </Text>
            ) : null}
            <View className="flex-row flex-wrap items-center gap-2 pt-1">
              <StatusBadge status={detail.status} />
              {detail.nota !== null ? (
                <View className="flex-row items-center gap-1 rounded-pill border border-border bg-surface-elevated px-2.5 py-1">
                  <Star
                    size={14}
                    color={starStrokeColor}
                    fill={brand.amber}
                    strokeWidth={1.6}
                  />
                  <Text
                    testID="friend-journey-rating"
                    className="font-body-medium text-label-sm text-tab-active"
                  >
                    {formatRatingPtBr(detail.nota)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        {progress.percent !== null ? (
          <View className="gap-1.5 border-t border-border pt-3">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="flex-1 font-body text-body-sm text-text-secondary">
                {progress.label}
              </Text>
              {!progress.label.includes('%') ? (
                <Text className="font-body-medium text-label-sm text-tab-active">
                  {progress.percent}%
                </Text>
              ) : null}
            </View>
            <AnimatedProgressBar percent={progress.percent} />
          </View>
        ) : null}

        {(inicioLabel || fimLabel) ? (
          <View className="flex-row flex-wrap gap-4 border-t border-border pt-3">
            {inicioLabel ? (
              <Text className="font-body text-label-sm text-text-secondary">
                Início: <Text className="text-text-primary">{inicioLabel}</Text>
              </Text>
            ) : null}
            {fimLabel ? (
              <Text className="font-body text-label-sm text-text-secondary">
                Fim: <Text className="text-text-primary">{fimLabel}</Text>
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Resenha / Comentário completo (quando liberado pelo RLS) */}
      {detail.comentarioTexto.trim().length > 0 ? (
        <View
          testID="friend-journey-review-card"
          className="gap-2 rounded-card border border-border bg-surface p-4"
        >
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Resenha
          </Text>
          <Text
            testID="friend-journey-review-text"
            className="font-body text-body-md text-text-primary"
          >
            {detail.comentarioTexto}
          </Text>
        </View>
      ) : null}

      {reactionError ? (
        <View
          accessibilityRole="alert"
          testID="friend-journey-reaction-error"
          className="rounded-card border border-error bg-error/10 px-4 py-3"
        >
          <Text className="font-body-medium text-body-sm text-error">
            {reactionError}
          </Text>
        </View>
      ) : null}

      {/* Histórico de progresso e reações */}
      <View
        testID="friend-journey-records"
        className="gap-3 rounded-card border border-border bg-surface p-4"
      >
        <Text className="font-headline-semibold text-title-md text-text-primary">
          Histórico de progresso
        </Text>

        {detail.registros.length === 0 ? (
          <Text className="font-body text-body-sm text-text-secondary">
            Nenhum registro de progresso lançado nesta jornada.
          </Text>
        ) : (
          <View className="gap-3">
            {detail.registros.map((rec) => {
              const primaryLabel = formatRecordPrimaryLabel(
                rec,
                detail.tipo,
                detail.unidade
              );
              const deltaLabel = formatRecordDeltaLabel(
                rec,
                detail.tipo,
                detail.unidade
              );
              const summary = reactionsMap[rec.id] ?? EMPTY_REACTION_SUMMARY;

              return (
                <View
                  key={rec.id}
                  testID={`friend-journey-record-${rec.id}`}
                  className="gap-2 rounded-card border border-border bg-background p-3"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="font-body-medium text-body-sm text-text-primary">
                      {primaryLabel}
                    </Text>
                    <Text className="font-body text-label-sm text-text-secondary">
                      {formatRelativeUpdatePtBr(rec.data || rec.createdAt)}
                    </Text>
                  </View>
                  {deltaLabel ? (
                    <Text className="font-body text-label-sm text-tab-active">
                      {deltaLabel}
                    </Text>
                  ) : null}
                  <ReactionBar
                    registroId={rec.id}
                    reactions={summary}
                    busy={Boolean(busyReactionIds[rec.id])}
                    onToggle={handleToggleReaction}
                  />
                </View>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}
