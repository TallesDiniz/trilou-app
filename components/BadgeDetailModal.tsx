import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import {
  Award,
  BookOpen,
  Compass,
  Film,
  Gamepad2,
  Library,
  Tv,
  X,
} from 'lucide-react-native';

import {
  AnimatedProgressBar,
  FadeInView,
} from '@/components/MotionPrimitives';
import type { BadgeEvaluation, BadgeIconName, BadgeTier } from '@/lib/badges';
import { useAppReducedMotion } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

export function renderBadgeIcon(
  iconName: BadgeIconName,
  size: number,
  color: string
) {
  switch (iconName) {
    case 'BookOpen':
      return <BookOpen size={size} color={color} strokeWidth={2} />;
    case 'Library':
      return <Library size={size} color={color} strokeWidth={2} />;
    case 'Film':
      return <Film size={size} color={color} strokeWidth={2} />;
    case 'Gamepad2':
      return <Gamepad2 size={size} color={color} strokeWidth={2} />;
    case 'Tv':
      return <Tv size={size} color={color} strokeWidth={2} />;
    case 'Compass':
      return <Compass size={size} color={color} strokeWidth={2} />;
  }
}

export function getBadgeTierVisual(
  tier: BadgeTier,
  isDark: boolean,
  colors: { readonly textSecondary: string; readonly tabActive: string },
  brand: { readonly navy: string; readonly amber: string; readonly wine: string }
): {
  readonly containerClass: string;
  readonly iconColor: string;
  readonly pillClass: string;
  readonly pillTextClass: string;
} {
  if (tier === 0) {
    return {
      containerClass: 'border-border bg-surface-elevated',
      iconColor: colors.textSecondary,
      pillClass: 'border border-border bg-background',
      pillTextClass: 'text-text-secondary',
    };
  }
  if (tier === 1) {
    return {
      containerClass: 'border-status-want/40 bg-status-want/10',
      iconColor: colors.tabActive,
      pillClass: 'bg-status-want',
      pillTextClass: 'text-status-on-dark',
    };
  }
  if (tier === 2) {
    return {
      containerClass: 'border-status-done/40 bg-status-done/10',
      iconColor: colors.tabActive,
      pillClass: 'bg-status-done',
      pillTextClass: 'text-status-on-dark',
    };
  }
  if (tier === 3) {
    return {
      containerClass: 'border-brand-amber/60 bg-brand-amber/15',
      iconColor: isDark ? brand.amber : brand.navy,
      pillClass: 'bg-brand-amber',
      pillTextClass: 'text-brand-navy',
    };
  }
  return {
    containerClass: 'border-brand-wine/60 bg-brand-wine/15',
    iconColor: isDark ? brand.amber : brand.wine,
    pillClass: 'bg-brand-wine',
    pillTextClass: 'text-status-on-dark',
  };
}

export interface BadgeDetailModalProps {
  readonly badge: BadgeEvaluation | null;
  readonly onClose: () => void;
}

export function BadgeDetailModal({ badge, onClose }: BadgeDetailModalProps) {
  const { isDark, colors, brand } = useTheme();
  const reducedMotion = useAppReducedMotion();

  if (!badge) return null;

  const visual = getBadgeTierVisual(badge.tier, isDark, colors, brand);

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
          containerClassName="w-full max-w-md"
        >
          <View
            accessibilityViewIsModal
            testID="badge-detail-modal"
            className="gap-4 rounded-card border border-border bg-surface p-5"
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

            <View className="flex-row items-center gap-4 rounded-card border border-border bg-background p-4">
              <View
                className={`h-14 w-14 shrink-0 items-center justify-center rounded-pill border ${visual.containerClass}`}
              >
                {renderBadgeIcon(badge.iconName, 26, visual.iconColor)}
              </View>
              <View className="min-w-0 flex-1 gap-1.5">
                <View className="flex-row flex-wrap items-center gap-2">
                  <View className={`rounded-pill px-2.5 py-0.5 ${visual.pillClass}`}>
                    <Text
                      testID="badge-detail-tier"
                      className={`font-body-medium text-label-sm ${visual.pillTextClass}`}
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
                <Text className="font-body text-body-sm text-text-secondary">
                  {badge.description}
                </Text>
              </View>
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

            {/* Marcos evolutivos */}
            <View className="gap-2">
              <Text className="font-body-medium text-label-sm text-text-secondary">
                Níveis evolutivos
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {badge.tiers.map((threshold, idx) => {
                  const reached = badge.currentValue >= threshold;
                  const levelNames = ['Bronze', 'Prata', 'Ouro', 'Platina'] as const;
                  return (
                    <View
                      key={threshold}
                      className={`flex-1 min-w-[70px] items-center rounded-card border px-2 py-2 ${
                        reached
                          ? 'border-tab-active bg-surface-elevated'
                          : 'border-dashed border-border bg-background'
                      }`}
                    >
                      <Text className="font-body-medium text-label-sm text-text-primary">
                        {threshold}
                      </Text>
                      <Text className="font-body text-label-sm text-text-secondary">
                        {levelNames[idx]}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <Text className="font-body text-label-sm text-text-secondary">
              Regra: {badge.ruleSummary}
            </Text>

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
