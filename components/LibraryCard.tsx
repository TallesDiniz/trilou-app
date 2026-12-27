import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Lock, Star } from 'lucide-react-native';

import { CoverImage } from '@/components/CoverImage';
import { StatusIcon } from '@/components/StatusIcon';
import { computeJourneyProgress } from '@/lib/journey-schemas';
import {
  COMPACT_STATUS_LABELS,
  ITEM_TIPO_MAP,
  UNIDADE_LABELS,
  formatRatingPtBr,
  type LibraryEntry,
} from '@/lib/library-schemas';
import { useTheme } from '@/lib/theme';
import { STATUS_TOKENS } from '@/lib/theme-tokens';

function buildSubtitleText(
  entry: LibraryEntry,
  progressPercent: number | null
): string {
  const tipoLabel = ITEM_TIPO_MAP[entry.tipo].label;
  if (
    (entry.status === 'em_andamento' || entry.status === 'pausado') &&
    progressPercent !== null
  ) {
    return `${tipoLabel} · ${progressPercent}%`;
  }
  if (entry.total !== null && entry.unidade && entry.unidade !== 'visto') {
    const unitShort = UNIDADE_LABELS[entry.unidade].shortLabel;
    const totalFmt = Number.isInteger(entry.total)
      ? String(entry.total)
      : String(entry.total).replace('.', ',');
    return `${tipoLabel} · ${totalFmt} ${unitShort}`;
  }
  if (entry.status === 'quero_consumir') {
    return `${tipoLabel} · Na lista`;
  }
  return tipoLabel;
}

export interface LibraryCardProps {
  readonly entry: LibraryEntry;
}

export function LibraryCard({ entry }: LibraryCardProps) {
  const { isDark, colors, brand } = useTheme();
  const statusToken = STATUS_TOKENS[entry.status];
  const compactStatusLabel = COMPACT_STATUS_LABELS[entry.status];

  const progress = computeJourneyProgress({
    tipo: entry.tipo,
    total: entry.total,
    unidade: entry.unidade,
    status: entry.status,
    latest: entry.latestProgress,
  });

  const showProgressBar =
    entry.status === 'em_andamento' && progress.percent !== null;

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: '/jornada/[id]',
          params: { id: entry.jornadaId },
        })
      }
      accessibilityRole="button"
      accessibilityLabel={`Abrir detalhes de ${entry.titulo}, ${statusToken.label}`}
      testID={`library-card-${entry.jornadaId}`}
      className="flex-1 gap-2 rounded-card border border-border bg-surface p-3 active:opacity-90"
    >
      {/* Capa 2:3 protagonista com badge de status e indicador de privacidade */}
      <View className="relative w-full">
        <CoverImage
          uri={entry.coverUrl}
          tipo={entry.tipo}
          titulo={entry.titulo}
          testID={`library-cover-${entry.jornadaId}`}
        />

        <View
          accessibilityRole="text"
          accessibilityLabel={`Status: ${statusToken.label}`}
          className={`absolute left-2 top-2 flex-row items-center gap-1 rounded-pill px-2 py-1 ${statusToken.bgClassName}`}
        >
          <StatusIcon
            name={statusToken.iconName}
            size={12}
            color={statusToken.textColor}
          />
          <Text
            className={`font-body-medium text-label-sm ${statusToken.textClassName}`}
          >
            {compactStatusLabel}
          </Text>
        </View>

        {entry.privado ? (
          <View
            accessibilityRole="text"
            accessibilityLabel="Jornada privada"
            className="absolute right-2 top-2 h-7 w-7 items-center justify-center rounded-pill border border-border bg-surface"
          >
            <Lock size={12} color={colors.textPrimary} strokeWidth={2} />
          </View>
        ) : null}
      </View>

      {showProgressBar && progress.percent !== null ? (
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

      {/* Título e metadados */}
      <View className="gap-1">
        <Text
          numberOfLines={2}
          className="font-body-medium text-label-md text-text-primary"
        >
          {entry.titulo}
        </Text>

        {entry.nota !== null ? (
          <View className="flex-row items-center gap-1">
            <Star
              size={14}
              color={isDark ? brand.amber : brand.navy}
              fill={brand.amber}
              strokeWidth={1.8}
            />
            <Text
              numberOfLines={1}
              className="flex-1 font-body text-label-sm text-text-secondary"
            >
              {formatRatingPtBr(entry.nota)} · {ITEM_TIPO_MAP[entry.tipo].label}
            </Text>
          </View>
        ) : (
          <Text
            numberOfLines={1}
            className="font-body text-label-sm text-text-secondary"
          >
            {buildSubtitleText(entry, progress.percent)}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
