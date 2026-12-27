import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';

import { CoverImage } from '@/components/CoverImage';
import { StatusIcon } from '@/components/StatusIcon';
import {
  computeJourneyProgress,
  formatRelativeUpdatePtBr,
} from '@/lib/journey-schemas';
import { ITEM_TIPO_MAP, type LibraryEntry } from '@/lib/library-schemas';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

export interface InProgressCardProps {
  readonly entry: LibraryEntry;
}

/**
 * Cartão horizontal de item em andamento para a tela Início
 * (Stitch InicioClaro / InicioEscuro).
 */
export function InProgressCard({ entry }: InProgressCardProps) {
  const { colors } = useTheme();
  const statusToken = STATUS_TOKENS.em_andamento;

  const progress = computeJourneyProgress({
    tipo: entry.tipo,
    total: entry.total,
    unidade: entry.unidade,
    status: entry.status,
    latest: entry.latestProgress,
  });

  const lastUpdateIso = entry.latestProgress?.data ?? entry.updatedAt;
  const relativeUpdate = formatRelativeUpdatePtBr(lastUpdateIso);

  const handleOpenDetail = () => {
    router.push({
      pathname: '/jornada/[id]',
      params: { id: entry.jornadaId },
    });
  };

  return (
    <Pressable
      onPress={handleOpenDetail}
      accessibilityRole="button"
      accessibilityLabel={`Atualizar progresso de ${entry.titulo}`}
      testID={`inicio-card-${entry.jornadaId}`}
      className="flex-row gap-4 rounded-card border border-border bg-surface p-4 active:opacity-90"
    >
      <View className="w-20">
        <CoverImage
          uri={entry.coverUrl}
          tipo={entry.tipo}
          titulo={entry.titulo}
          testID={`inicio-cover-${entry.jornadaId}`}
        />
      </View>

      <View className="flex-1 justify-between gap-2">
        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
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
            <Text className="font-body text-label-sm text-text-secondary">
              {ITEM_TIPO_MAP[entry.tipo].label}
            </Text>
          </View>

          <Text
            numberOfLines={2}
            className="font-headline-semibold text-title-md text-text-primary"
          >
            {entry.titulo}
          </Text>
        </View>

        <View className="gap-2">
          {progress.percent !== null ? (
            <View
              accessibilityLabel={`Progresso ${progress.percent}%`}
              className="h-2 w-full overflow-hidden rounded-pill bg-surface-elevated"
            >
              <View
                className="h-full rounded-pill bg-brand-amber"
                style={{ width: `${progress.percent}%` }}
              />
            </View>
          ) : null}
          <Text className="font-body text-label-sm text-text-secondary">
            {progress.label}
          </Text>
        </View>

        <View className="flex-row items-center justify-between gap-2 border-t border-border pt-2">
          <Text className="font-body text-label-sm text-text-secondary">
            {relativeUpdate}
          </Text>
          <View className="flex-row items-center gap-1">
            <Text className="font-body-medium text-label-md text-tab-active">
              Atualizar
            </Text>
            <ChevronRight size={16} color={colors.tabActive} strokeWidth={2} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}
