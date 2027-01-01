import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Star } from 'lucide-react-native';

import { CoverImage } from '@/components/CoverImage';
import { AnimatedProgressBar } from '@/components/MotionPrimitives';
import { ProfileAvatar } from '@/components/ProfileAvatar';
import { ReactionBar } from '@/components/ReactionBar';
import { StatusIcon } from '@/components/StatusIcon';
import {
  computeActivityProgressPercent,
  formatActivityTimestampPtBr,
  formatFriendProgressSentence,
  type ActivityFeedItem,
  type ReactionTipo,
} from '@/lib/social-schemas';
import { formatRatingPtBr } from '@/lib/summary';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

export interface ActivityFeedCardProps {
  readonly item: ActivityFeedItem;
  readonly index: number;
  readonly reactionBusy?: boolean;
  readonly onOpenAuthor: (username: string) => void;
  readonly onOpenJourney?: (jornadaId: string) => void;
  readonly onToggleReaction: (registroId: string, tipo: ReactionTipo) => void;
}

/**
 * Cartão de atividade de amigo para o feed do Início
 * (Stitch InicioAtividadeClaro / InicioAtividadeEscuro).
 */
export function ActivityFeedCard({
  item,
  reactionBusy = false,
  onOpenAuthor,
  onOpenJourney,
  onToggleReaction,
}: ActivityFeedCardProps) {
  const { brand, isDark } = useTheme();
  const statusToken = STATUS_TOKENS[item.status];
  const progressPercent = computeActivityProgressPercent(item);
  const timestamp = formatActivityTimestampPtBr(item.data || item.createdAt);
  const starStrokeColor = isDark ? brand.amber : brand.navy;

  return (
    <View
      testID={`activity-card-${item.registroId}`}
      className="gap-3 rounded-card border border-border bg-surface p-4"
    >
      {/* Cabeçalho do amigo (clicável para abrir /u/[username]) */}
      <Pressable
        onPress={() => onOpenAuthor(item.author.username)}
        accessibilityRole="button"
        accessibilityLabel={`Abrir perfil de ${item.author.nome}`}
        testID={`activity-author-${item.registroId}`}
        className="min-h-[44px] flex-row items-center gap-3 active:opacity-80"
      >
        <ProfileAvatar
          nome={item.author.nome}
          avatarUrl={item.author.avatarUrl}
          avatarPreset={item.author.avatarPreset}
          size="sm"
          testID={`activity-author-avatar-${item.registroId}`}
        />
        <View className="min-w-0 flex-1">
          <View className="flex-row items-center gap-2">
            <Text
              numberOfLines={1}
              className="shrink font-body-medium text-label-md text-text-primary"
            >
              {item.author.nome}
            </Text>
            <Text
              numberOfLines={1}
              className="font-body text-label-sm text-text-secondary"
            >
              @{item.author.username}
            </Text>
          </View>
          <Text className="font-body text-label-sm text-text-secondary">
            {timestamp}
          </Text>
        </View>
      </Pressable>

      {/* Conteúdo principal clicável para abrir a jornada do amigo */}
      <Pressable
        onPress={() => onOpenJourney?.(item.jornadaId)}
        disabled={!onOpenJourney}
        accessibilityRole={onOpenJourney ? 'button' : undefined}
        accessibilityLabel={
          onOpenJourney ? `Abrir jornada de ${item.titulo}` : undefined
        }
        testID={`activity-open-journey-${item.registroId}`}
        className="gap-3 rounded-card p-1 hover:bg-surface-elevated/60 active:opacity-85"
      >
        <View className="flex-row items-start gap-3">
          <View className="w-16 shrink-0">
            <CoverImage
              uri={item.coverUrl}
              tipo={item.tipo}
              titulo={item.titulo}
            />
          </View>

          <View className="min-w-0 flex-1 gap-2">
            <View className="gap-1">
              <Text
                numberOfLines={2}
                className="font-headline-semibold text-title-md text-text-primary"
              >
                {item.titulo}
              </Text>
              <Text className="font-body text-body-sm text-text-secondary">
                {formatFriendProgressSentence(item)}
              </Text>
            </View>

            <View className="flex-row flex-wrap items-center gap-2">
              <View
                className={`flex-row items-center gap-1 rounded-pill px-3 py-1 ${statusToken.bgClassName}`}
              >
                <StatusIcon
                  name={statusToken.iconName}
                  size={12}
                  color={statusToken.textColor}
                />
                <Text
                  className={`font-body-medium text-label-sm ${statusToken.textClassName}`}
                >
                  {statusToken.label}
                </Text>
              </View>

              {progressPercent !== null ? (
                <Text className="font-body-medium text-label-sm text-tab-active">
                  {progressPercent}%
                </Text>
              ) : null}

              {item.nota !== null ? (
                <View className="flex-row items-center gap-1">
                  <Star
                    size={14}
                    color={starStrokeColor}
                    fill={brand.amber}
                    strokeWidth={1.6}
                  />
                  <Text className="font-body-medium text-label-sm text-tab-active">
                    {formatRatingPtBr(item.nota)}
                  </Text>
                </View>
              ) : null}
            </View>

            {progressPercent !== null ? (
              <AnimatedProgressBar percent={progressPercent} />
            ) : null}
          </View>
        </View>

        {/* Comentário público (somente quando liberado pelo RLS) */}
        {item.comentarioTexto ? (
          <View
            testID={`activity-comment-${item.registroId}`}
            className="rounded-card border border-border bg-surface-elevated p-3"
          >
            <Text
              numberOfLines={4}
              className="font-body text-body-sm text-text-primary"
            >
              “{item.comentarioTexto}”
            </Text>
          </View>
        ) : null}
      </Pressable>

      {/* 4 reações oficiais (somente quando há registro de progresso associado) */}
      {item.canReact !== false ? (
        <ReactionBar
          registroId={item.registroId}
          reactions={item.reactions}
          busy={reactionBusy}
          onToggle={onToggleReaction}
        />
      ) : null}
    </View>
  );
}
