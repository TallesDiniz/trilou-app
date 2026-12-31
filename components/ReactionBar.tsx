import React, { useCallback, useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Flame, Heart, Sparkles, ThumbsUp } from 'lucide-react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import {
  MOTION_SCALE,
  MOTION_SPRING,
  useAppReducedMotion,
} from '@/lib/motion';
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

interface ReactionChipProps {
  readonly registroId: string;
  readonly tipo: ReactionTipo;
  readonly count: number;
  readonly selected: boolean;
  readonly busy: boolean;
  readonly iconColor: string;
  readonly onToggle: (registroId: string, tipo: ReactionTipo) => void;
}

function ReactionChip({
  registroId,
  tipo,
  count,
  selected,
  busy,
  iconColor,
  onToggle,
}: ReactionChipProps) {
  const reducedMotion = useAppReducedMotion();
  const scale = useSharedValue(1);
  const prevSelectedRef = useRef(selected);
  const pendingPressBounceRef = useRef(false);

  const triggerBounce = useCallback(() => {
    if (reducedMotion) {
      cancelAnimation(scale);
      scale.set(1);
      return;
    }

    scale.set(
      withSequence(
        withSpring(MOTION_SCALE.reactionPeak, MOTION_SPRING.reaction),
        withSpring(1, MOTION_SPRING.reaction)
      )
    );
  }, [reducedMotion, scale]);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimation(scale);
      scale.set(1);
      prevSelectedRef.current = selected;
      pendingPressBounceRef.current = false;
      return;
    }

    if (!prevSelectedRef.current && selected) {
      if (pendingPressBounceRef.current) {
        pendingPressBounceRef.current = false;
      } else {
        triggerBounce();
      }
    } else if (!selected) {
      pendingPressBounceRef.current = false;
    }
    prevSelectedRef.current = selected;
  }, [reducedMotion, scale, selected, triggerBounce]);

  useEffect(() => {
    return () => {
      cancelAnimation(scale);
    };
  }, [scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const meta = REACTION_META[tipo];
  const countLabel =
    count === 0 ? '' : count === 1 ? ', 1 reação' : `, ${count} reações`;

  const handlePress = () => {
    if (busy) {
      return;
    }
    if (!selected) {
      pendingPressBounceRef.current = true;
    }
    triggerBounce();
    onToggle(registroId, tipo);
  };

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        onPress={handlePress}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={`${meta.label}${selected ? ', selecionado' : ''}${countLabel}`}
        accessibilityState={{ selected, disabled: busy, busy }}
        aria-pressed={selected}
        aria-busy={busy}
        testID={`reaction-btn-${registroId}-${tipo}`}
        className={`min-h-[44px] flex-row items-center justify-center gap-1 rounded-pill px-3 py-2 hover:opacity-90 active:opacity-80 ${
          selected
            ? 'bg-brand-wine'
            : 'border border-border bg-surface-elevated hover:border-tab-active/40'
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
    </Animated.View>
  );
}

/**
 * Barra com as 4 reações oficiais do Trilou (curtir, aplaudir, surpresa, fogo).
 * Respeita área mínima de toque 44px, tokens de contraste claro/escuro e bounce discreto.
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
        const count = reactions.counts[tipo];
        const selected = reactions.myReaction === tipo;
        const iconColor = selected ? whiteOnWine : colors.textPrimary;

        return (
          <ReactionChip
            key={tipo}
            registroId={registroId}
            tipo={tipo}
            count={count}
            selected={selected}
            busy={busy}
            iconColor={iconColor}
            onToggle={onToggle}
          />
        );
      })}
    </View>
  );
}
