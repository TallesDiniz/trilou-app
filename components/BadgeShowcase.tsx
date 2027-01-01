import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Award } from 'lucide-react-native';

import { BadgeArtwork } from '@/components/BadgeArtwork';
import { BadgeDetailModal, getBadgeTierPillStyle } from '@/components/BadgeDetailModal';
import { SkeletonShimmer } from '@/components/MotionPrimitives';
import type { BadgeEvaluation, BadgesSummary } from '@/lib/badges';
import { useTheme } from '@/lib/theme';

export interface BadgeShowcaseProps {
  readonly summary: BadgesSummary;
  readonly loading?: boolean;
  readonly error?: string | null;
  readonly compact?: boolean;
  readonly hideWhenEmpty?: boolean;
  readonly testIDPrefix?: string;
}

/**
 * Vitrine de conquistas evolutivas estilo GitHub Achievements.
 * Exibe apenas conquistas desbloqueadas (as bloqueadas não aparecem).
 */
export function BadgeShowcase({
  summary,
  loading = false,
  error = null,
  compact = false,
  hideWhenEmpty = false,
  testIDPrefix = 'badges',
}: BadgeShowcaseProps) {
  const { colors } = useTheme();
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
        <View className="flex-row gap-3">
          {[0, 1, 2].map((idx) => (
            <View key={idx} className="flex-1 items-center gap-2">
              <SkeletonShimmer className="h-16 w-16 rounded-pill bg-surface-elevated" />
              <SkeletonShimmer className="h-3.5 w-20 rounded-pill bg-surface-elevated" />
            </View>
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

  const unlockedBadges = summary.badges.filter((badge) => badge.unlocked);
  if (hideWhenEmpty && unlockedBadges.length === 0) {
    return null;
  }

  const medalSize = compact ? 64 : 72;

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
            {unlockedBadges.length}{' '}
            {unlockedBadges.length === 1 ? 'desbloqueada' : 'desbloqueadas'}
          </Text>
        </View>

        {unlockedBadges.length === 0 ? (
          <Text
            testID={`${testIDPrefix}-empty`}
            className="font-body text-body-sm text-text-secondary"
          >
            Nenhuma conquista desbloqueada ainda. Conclua obras para ganhar suas
            primeiras medalhas.
          </Text>
        ) : (
          <View className="flex-row flex-wrap gap-2.5">
            {unlockedBadges.map((badge) => {
              const pill = getBadgeTierPillStyle(badge.tier);
              return (
                <Pressable
                  key={badge.id}
                  onPress={() => setSelectedBadge(badge)}
                  accessibilityRole="button"
                  accessibilityLabel={`${badge.name}, nível ${badge.tierLabel}, ${badge.currentValue} ${badge.unitLabel}. Toque para ver detalhes`}
                  testID={`${testIDPrefix}-item-${badge.id}`}
                  className="min-h-[116px] items-center gap-2 rounded-card border border-border bg-background px-2.5 py-3 hover:border-tab-active/70 active:opacity-85"
                  style={{
                    minWidth: compact ? 104 : 112,
                    flexBasis: '30%',
                    flexGrow: 1,
                  }}
                >
                  {/* Medalha ilustrada + pílula de nível estilo GitHub (x1..x4) */}
                  <View className="relative items-center justify-center">
                    <BadgeArtwork
                      badgeId={badge.id}
                      tier={badge.tier}
                      size={medalSize}
                    />
                    <View
                      className={`absolute -bottom-1 -right-1 flex-row items-center justify-center rounded-pill border border-surface px-2 py-0.5 ${pill.bgClass}`}
                    >
                      <Text
                        className={`font-headline-semibold text-label-sm ${pill.textClass}`}
                      >
                        x{badge.tier}
                      </Text>
                    </View>
                  </View>

                  <View className="w-full items-center gap-0.5">
                    <Text
                      numberOfLines={1}
                      className="text-center font-body-medium text-label-sm text-text-primary"
                    >
                      {badge.name}
                    </Text>
                    <Text
                      numberOfLines={1}
                      testID={`${testIDPrefix}-subtitle-${badge.id}`}
                      className="text-center font-body text-label-sm text-text-secondary"
                    >
                      {badge.tierLabel} · {badge.currentValue}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <BadgeDetailModal
        badge={selectedBadge}
        onClose={() => setSelectedBadge(null)}
      />
    </>
  );
}
