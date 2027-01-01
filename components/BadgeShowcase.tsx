import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Award } from 'lucide-react-native';

import {
  BadgeDetailModal,
  getBadgeTierVisual,
  renderBadgeIcon,
} from '@/components/BadgeDetailModal';
import { SkeletonShimmer } from '@/components/MotionPrimitives';
import type { BadgeEvaluation, BadgesSummary } from '@/lib/badges';
import { useTheme } from '@/lib/theme';

export interface BadgeShowcaseProps {
  readonly summary: BadgesSummary;
  readonly loading?: boolean;
  readonly error?: string | null;
  readonly compact?: boolean;
  readonly testIDPrefix?: string;
}

/**
 * Vitrine compacta de conquistas evolutivas estilo GitHub.
 * Exibida no Perfil e em /u/[username] (quando visível) sem competir com as capas 2:3.
 */
export function BadgeShowcase({
  summary,
  loading = false,
  error = null,
  compact = false,
  testIDPrefix = 'badges',
}: BadgeShowcaseProps) {
  const { isDark, colors, brand } = useTheme();
  const [selectedBadge, setSelectedBadge] = useState<BadgeEvaluation | null>(
    null
  );

  if (loading) {
    return (
      <View
        testID={`${testIDPrefix}-loading`}
        aria-busy
        accessibilityLabel="Carregando conquistas"
        className="gap-3 rounded-card border border-border bg-surface p-4"
      >
        <SkeletonShimmer className="h-5 w-32 rounded-pill bg-surface-elevated" />
        <View className="flex-row gap-2">
          {[0, 1, 2].map((idx) => (
            <SkeletonShimmer
              key={idx}
              className="h-14 flex-1 rounded-card bg-surface-elevated"
            />
          ))}
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View
        accessibilityRole="alert"
        testID={`${testIDPrefix}-error`}
        className="gap-2 rounded-card border border-error bg-error/10 p-4"
      >
        <View className="flex-row items-center gap-2">
          <Award size={18} color={colors.error} strokeWidth={2} />
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Conquistas indisponíveis
          </Text>
        </View>
        <Text className="font-body text-body-sm text-error">
          Não foi possível calcular suas conquistas agora. Recarregue a página e
          tente novamente.
        </Text>
      </View>
    );
  }

  return (
    <>
      <View
        testID={`${testIDPrefix}-section`}
        className="gap-3 rounded-card border border-border bg-surface p-4"
      >
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Award size={18} color={colors.tabActive} strokeWidth={2} />
            <Text className="font-headline-semibold text-title-md text-text-primary">
              Conquistas
            </Text>
          </View>
          <Text
            testID={`${testIDPrefix}-count`}
            className="font-body text-label-sm text-text-secondary"
          >
            {summary.unlockedCount}/{summary.totalCount} desbloqueadas
          </Text>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {summary.badges.map((badge) => {
            const visual = getBadgeTierVisual(badge.tier, isDark, colors, brand);
            return (
              <Pressable
                key={badge.id}
                onPress={() => setSelectedBadge(badge)}
                accessibilityRole="button"
                accessibilityLabel={`${badge.name}, nível ${badge.tierLabel}, ${badge.currentValue} ${badge.unitLabel}. Toque para ver detalhes`}
                testID={`${testIDPrefix}-item-${badge.id}`}
                className={`min-h-[44px] flex-row items-center gap-2.5 rounded-card border px-3 py-2 hover:border-tab-active/60 active:opacity-85 ${
                  visual.containerClass
                } ${badge.unlocked ? '' : 'border-dashed'}`}
                style={{
                  minWidth: compact ? 136 : 148,
                  flexGrow: 1,
                }}
              >
                <View className="shrink-0">
                  {renderBadgeIcon(badge.iconName, 18, visual.iconColor)}
                </View>
                <View className="min-w-0 flex-1">
                  <Text
                    numberOfLines={1}
                    className="font-body-medium text-label-sm text-text-primary"
                  >
                    {badge.name}
                  </Text>
                  <Text
                    numberOfLines={1}
                    testID={`${testIDPrefix}-subtitle-${badge.id}`}
                    className="font-body text-label-sm text-text-secondary"
                  >
                    {badge.unlocked
                      ? `${badge.tierLabel} · ${badge.currentValue}`
                      : `${badge.currentValue}/${badge.tiers[0]} para Bronze`}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <BadgeDetailModal
        badge={selectedBadge}
        onClose={() => setSelectedBadge(null)}
      />
    </>
  );
}
