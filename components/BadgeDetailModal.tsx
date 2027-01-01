import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Award, X } from 'lucide-react-native';

import { BadgeArtwork } from '@/components/BadgeArtwork';
import {
  AnimatedProgressBar,
  FadeInView,
} from '@/components/MotionPrimitives';
import type { BadgeEvaluation, BadgeTier } from '@/lib/badges';
import { useAppReducedMotion } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

export function getBadgeTierPillStyle(tier: BadgeTier): {
  readonly bgClass: string;
  readonly textClass: string;
} {
  if (tier === 0) {
    return {
      bgClass: 'bg-surface-elevated',
      textClass: 'text-text-secondary',
    };
  }
  if (tier === 1) {
    return {
      bgClass: 'bg-[#8C4B23]',
      textClass: 'text-status-on-dark',
    };
  }
  if (tier === 2) {
    return {
      bgClass: 'bg-[#46546B]',
      textClass: 'text-status-on-dark',
    };
  }
  if (tier === 3) {
    return {
      bgClass: 'bg-brand-amber',
      textClass: 'text-brand-navy',
    };
  }
  return {
    bgClass: 'bg-brand-wine',
    textClass: 'text-status-on-dark',
  };
}

export interface BadgeDetailModalProps {
  readonly badge: BadgeEvaluation | null;
  readonly onClose: () => void;
}

const EVOLUTION_LEVELS: readonly {
  readonly tier: 1 | 2 | 3 | 4;
  readonly label: string;
}[] = [
  { tier: 1, label: 'Bronze' },
  { tier: 2, label: 'Prata' },
  { tier: 3, label: 'Ouro' },
  { tier: 4, label: 'Platina' },
] as const;

export function BadgeDetailModal({ badge, onClose }: BadgeDetailModalProps) {
  const { colors } = useTheme();
  const reducedMotion = useAppReducedMotion();

  if (!badge) return null;

  const pill = getBadgeTierPillStyle(badge.tier);

  return (
    <Modal
      visible={Boolean(badge)}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-brand-navy/60 px-4 py-6">
        <FadeInView
          animateOnMount
          offsetY={10}
          containerClassName="w-full max-w-md max-h-[90%]"
        >
          <View
            accessibilityViewIsModal
            testID="badge-detail-modal"
            className="gap-4 overflow-hidden rounded-card border border-border bg-surface p-5"
          >
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-row items-center gap-2">
                <Award size={18} color={colors.tabActive} strokeWidth={2} />
                <Text
                  accessibilityRole="header"
                  className="font-headline text-headline-md text-text-primary"
                >
                  {badge.name}
                </Text>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Fechar detalhes da conquista"
                testID="badge-detail-close-button"
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-pill hover:bg-surface-elevated"
              >
                <X size={20} color={colors.textPrimary} strokeWidth={2} />
              </Pressable>
            </View>

            <ScrollView contentContainerClassName="gap-4 pb-1">
              {/* Medalha protagonista em destaque */}
              <View className="items-center gap-3 rounded-card border border-border bg-background px-4 py-5">
                <BadgeArtwork
                  badgeId={badge.id}
                  tier={badge.tier}
                  size={116}
                />
                <View className="flex-row flex-wrap items-center justify-center gap-2">
                  <View className={`rounded-pill px-3 py-1 ${pill.bgClass}`}>
                    <Text
                      testID="badge-detail-tier"
                      className={`font-body-medium text-label-sm ${pill.textClass}`}
                    >
                      {badge.tierLabel}
                    </Text>
                  </View>
                  <Text
                    testID="badge-detail-current-value"
                    className="font-body-medium text-label-sm text-text-primary"
                  >
                    {badge.currentValue} {badge.unitLabel}
                  </Text>
                </View>
                <Text className="text-center font-body text-body-sm text-text-secondary">
                  {badge.description}
                </Text>
              </View>

              <View className="gap-2">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="font-body-medium text-label-sm text-text-secondary">
                    {badge.nextThreshold !== null
                      ? `Próximo marco: ${badge.nextThreshold} ${badge.unitLabel}`
                      : 'Nível máximo alcançado!'}
                  </Text>
                  <Text className="font-body-medium text-label-sm text-tab-active">
                    {badge.progressPercent}%
                  </Text>
                </View>
                <AnimatedProgressBar percent={badge.progressPercent} />
              </View>

              {/* Evolução visual das 4 cores da medalha */}
              <View className="gap-2">
                <Text className="font-body-medium text-label-sm text-text-secondary">
                  Evolução da medalha
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {EVOLUTION_LEVELS.map((lvl, idx) => {
                    const threshold = badge.tiers[idx]!;
                    const reached = badge.currentValue >= threshold;
                    return (
                      <View
                        key={lvl.tier}
                        className={`min-w-[72px] flex-1 items-center gap-1 rounded-card border px-2 py-2.5 ${
                          reached
                            ? 'border-tab-active bg-surface-elevated'
                            : 'border-dashed border-border bg-background'
                        }`}
                      >
                        <BadgeArtwork
                          badgeId={badge.id}
                          tier={lvl.tier}
                          size={42}
                        />
                        <Text className="font-body-medium text-label-sm text-text-primary">
                          {threshold}
                        </Text>
                        <Text className="font-body text-label-sm text-text-secondary">
                          {lvl.label}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              <Text className="font-body text-label-sm text-text-secondary">
                Regra: {badge.ruleSummary}
              </Text>
            </ScrollView>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Fechar"
              className="min-h-[44px] w-full items-center justify-center rounded-pill border border-border bg-surface-elevated px-5 py-3 hover:opacity-90"
            >
              <Text className="font-body-medium text-label-md text-text-primary">
                Fechar
              </Text>
            </Pressable>
          </View>
        </FadeInView>
      </View>
    </Modal>
  );
}
