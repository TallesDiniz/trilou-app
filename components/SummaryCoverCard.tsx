import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';

import { CoverImage } from '@/components/CoverImage';
import { AnimatedPressable } from '@/components/MotionPrimitives';
import { StatusIcon } from '@/components/StatusIcon';
import {
  COMPACT_STATUS_LABELS,
  type LibraryEntry,
} from '@/lib/library-schemas';
import { MOTION_SCALE } from '@/lib/motion';
import { formatRatingPtBr } from '@/lib/summary';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

export interface SummaryCoverCardProps {
  readonly entry: LibraryEntry;
}

/**
 * Cartão de capa 2:3 para o mural de 3 colunas da tela Resumo
 * (Stitch ResumoMesClaro / ResumoSemanaEscuro / ResumoAnoClaro).
 */
export function SummaryCoverCard({ entry }: SummaryCoverCardProps) {
  const statusToken = STATUS_TOKENS[entry.status];
  const ratingText =
    entry.nota !== null ? formatRatingPtBr(entry.nota) : null;

  const accessibilityLabel = [
    entry.titulo,
    statusToken.label,
    ratingText ? `nota ${ratingText}` : null,
    'Abrir detalhes',
  ]
    .filter(Boolean)
    .join(', ');

  const handlePress = () => {
    router.push({
      pathname: '/jornada/[id]',
      params: { id: entry.jornadaId },
    });
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      scaleTo={MOTION_SCALE.cardPress}
      containerClassName="min-w-0 flex-1"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={`resumo-cover-card-${entry.jornadaId}`}
      className="min-w-0 flex-1 gap-2 hover:opacity-90 active:opacity-90"
    >
      <View className="relative w-full">
        <CoverImage
          uri={entry.coverUrl}
          tipo={entry.tipo}
          titulo={entry.titulo}
          testID={`resumo-cover-${entry.jornadaId}`}
        />

        {/* Badge de status com ícone e nome (regra de trilou-design) */}
        <View className="absolute left-1 right-1 top-1 flex-row">
          <View
            className={`max-w-full flex-row items-center gap-1 rounded-pill px-2 py-1 ${statusToken.bgClassName}`}
          >
            <StatusIcon
              name={statusToken.iconName}
              size={11}
              color={statusToken.textColor}
            />
            <Text
              numberOfLines={1}
              className={`shrink font-body-medium text-label-sm ${statusToken.textClassName}`}
            >
              {COMPACT_STATUS_LABELS[entry.status]}
            </Text>
          </View>
        </View>

        {/* Pílula da nota (se avaliado) */}
        {ratingText ? (
          <View
            testID={`resumo-cover-rating-${entry.jornadaId}`}
            className="absolute bottom-1 right-1 rounded-pill border border-border bg-surface px-2 py-1"
          >
            <Text className="font-body-medium text-label-sm text-tab-active">
              {ratingText}
            </Text>
          </View>
        ) : null}
      </View>

      <Text
        numberOfLines={1}
        className="font-body-medium text-label-sm text-text-primary"
      >
        {entry.titulo}
      </Text>
    </AnimatedPressable>
  );
}
