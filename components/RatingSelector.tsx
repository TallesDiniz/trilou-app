import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Minus, Plus, Star, X } from 'lucide-react-native';

import { formatRatingPtBr } from '@/lib/library-schemas';
import { useTheme } from '@/lib/theme';

export interface RatingSelectorProps {
  readonly value: number | null;
  readonly onChange: (next: number | null) => void;
  readonly disabled?: boolean;
}

const STARS = [1, 2, 3, 4, 5] as const;

/**
 * Seletor de nota opcional (0,5 a 5,0 em passos de 0,5).
 * Tocar na mesma estrela cheia alterna para meia estrela (-0,5); inclui também botões -0,5 / +0,5 e Limpar.
 */
export function RatingSelector({
  value,
  onChange,
  disabled = false,
}: RatingSelectorProps) {
  const { isDark, colors, brand } = useTheme();
  const activeStroke = isDark ? brand.amber : brand.navy;

  const handleStarPress = (star: number) => {
    if (disabled) return;
    if (value === star) {
      onChange(star - 0.5);
    } else {
      onChange(star);
    }
  };

  const handleDecrease = () => {
    if (disabled) return;
    if (value === null) return;
    const next = Math.round((value - 0.5) * 10) / 10;
    onChange(next >= 0.5 ? next : null);
  };

  const handleIncrease = () => {
    if (disabled) return;
    if (value === null) {
      onChange(0.5);
      return;
    }
    const next = Math.round((value + 0.5) * 10) / 10;
    onChange(next <= 5 ? next : 5);
  };

  return (
    <View className="gap-2 pt-1">
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-body-medium text-label-md text-text-primary">
          Nota (0,5 a 5)
        </Text>
        <Text
          testID="rating-value-label"
          className="font-body-medium text-label-sm text-text-secondary"
        >
          {value !== null ? `${formatRatingPtBr(value)} / 5,0` : 'Sem nota'}
        </Text>
      </View>

      <View className="gap-2">
        <View
          accessibilityLabel="Avaliação por estrelas"
          className="flex-row items-center justify-center sm:justify-start"
        >
          {STARS.map((star) => {
            const isFull = value !== null && value >= star;
            const isHalf = value !== null && value === star - 0.5;
            const isLit = isFull || isHalf;

            return (
              <Pressable
                key={star}
                onPress={() => handleStarPress(star)}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={
                  isFull
                    ? `Nota ${star} de 5, selecionada`
                    : isHalf
                      ? `Nota ${star - 0.5} de 5, meia estrela selecionada`
                      : `Definir nota ${star} de 5`
                }
                accessibilityState={{ selected: isLit, disabled }}
                aria-pressed={isLit}
                testID={`rating-star-${star}`}
                className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-pill active:bg-surface-elevated ${
                  disabled ? '' : 'hover:bg-surface-elevated'
                }`}
              >
                <Star
                  size={22}
                  color={isLit ? activeStroke : colors.textSecondary}
                  fill={isFull ? brand.amber : isHalf ? colors.surfaceElevated : 'none'}
                  strokeWidth={2}
                />
              </Pressable>
            );
          })}
        </View>

        <View className="flex-row items-center justify-center gap-2 sm:justify-start">
          <Pressable
            onPress={handleDecrease}
            disabled={disabled || value === null}
            accessibilityRole="button"
            accessibilityLabel="Diminuir nota em 0,5"
            testID="rating-decrease-button"
            className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border bg-background ${
              disabled || value === null
                ? 'opacity-40'
                : 'hover:border-tab-active/50'
            }`}
          >
            <Minus size={16} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>

          <Pressable
            onPress={handleIncrease}
            disabled={disabled || value === 5}
            accessibilityRole="button"
            accessibilityLabel="Aumentar nota em 0,5"
            testID="rating-increase-button"
            className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border bg-background ${
              disabled || value === 5
                ? 'opacity-40'
                : 'hover:border-tab-active/50'
            }`}
          >
            <Plus size={16} color={colors.textPrimary} strokeWidth={2} />
          </Pressable>

          {value !== null ? (
            <Pressable
              onPress={() => onChange(null)}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel="Limpar nota"
              testID="rating-clear-button"
              className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-pill border border-border bg-background ${
                disabled ? 'opacity-40' : 'hover:border-error/60'
              }`}
            >
              <X size={16} color={colors.textSecondary} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}
