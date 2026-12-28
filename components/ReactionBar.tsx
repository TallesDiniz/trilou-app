import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Flame, Heart, Sparkles, ThumbsUp } from 'lucide-react-native';

import {
  REACTION_META,
  REACTION_TYPES,
  type ReactionSummary,
  type ReactionTipo,
} from '@/lib/social-schemas';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

export interface ReactionBarProps {
  readonly registroId: string;
  readonly reactions: ReactionSummary;
  readonly busy?: boolean;
  readonly onToggle: (registroId: string, tipo: ReactionTipo) => void;
}

function ReactionIcon({
  tipo,
  selected,
  color,
}: {
  readonly tipo: ReactionTipo;
  readonly selected: boolean;
  readonly color: string;
}) {
  switch (tipo) {
    case 'curtir':
      return (
        <Heart
          size={14}
          color={color}
          fill={selected ? color : 'none'}
          strokeWidth={2}
        />
      );
    case 'aplaudir':
      return <ThumbsUp size={14} color={color} strokeWidth={2} />;
    case 'surpresa':
      return <Sparkles size={14} color={color} strokeWidth={2} />;
    case 'fogo':
      return (
        <Flame
          size={14}
          color={color}
          fill={selected ? color : 'none'}
          strokeWidth={2}
        />
      );
  }
}

/**
 * Barra com as 4 reações oficiais do Trilou (curtir, aplaudir, surpresa, fogo).
 * Respeita área mínima de toque 44px e tokens de contraste claro/escuro.
 */
export function ReactionBar({
  registroId,
  reactions,
  busy = false,
  onToggle,
}: ReactionBarProps) {
  const { colors } = useTheme();
  const whiteOnWine = STATUS_TOKENS.desistido.textColor;

  return (
    <View
      testID={`reaction-bar-${registroId}`}
      accessibilityLabel="Reações"
      className="flex-row flex-wrap items-center gap-2 border-t border-border pt-3"
    >
      {REACTION_TYPES.map((tipo) => {
        const meta = REACTION_META[tipo];
        const count = reactions.counts[tipo];
        const selected = reactions.myReaction === tipo;
        const iconColor = selected ? whiteOnWine : colors.textPrimary;
        const countLabel =
          count === 0
            ? ''
            : count === 1
              ? ', 1 reação'
              : `, ${count} reações`;

        return (
          <Pressable
            key={tipo}
            onPress={() => onToggle(registroId, tipo)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`${meta.label}${selected ? ', selecionado' : ''}${countLabel}`}
            accessibilityState={{ selected, disabled: busy, busy }}
            aria-pressed={selected}
            aria-busy={busy}
            testID={`reaction-btn-${registroId}-${tipo}`}
            className={`min-h-[44px] flex-row items-center justify-center gap-1 rounded-pill px-3 py-2 active:opacity-80 ${
              selected
                ? 'bg-brand-wine'
                : 'border border-border bg-surface-elevated'
            }`}
          >
            <ReactionIcon tipo={tipo} selected={selected} color={iconColor} />
            <Text
              className={`font-body-medium text-label-sm ${
                selected ? 'text-status-on-dark' : 'text-text-primary'
              }`}
            >
              {meta.label}
            </Text>
            {count > 0 ? (
              <Text
                testID={`reaction-count-${registroId}-${tipo}`}
                className={`font-body-medium text-label-sm ${
                  selected ? 'text-status-on-dark' : 'text-text-secondary'
                }`}
              >
                {count}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
