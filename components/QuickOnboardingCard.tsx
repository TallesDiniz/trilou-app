import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Check, Plus, Sparkles, Target, UserPen, X } from 'lucide-react-native';

import { useTheme } from '@/lib/theme';

export interface QuickOnboardingCardProps {
  readonly hasCustomizedProfile: boolean;
  readonly hasAnnualGoal: boolean;
  readonly onEditProfile: () => void;
  readonly onAddFirstWork: () => void;
  readonly onDismiss: () => void;
}

/**
 * Onboarding curto e opcional exibido quando a estante ainda está vazia (0 obras).
 */
export function QuickOnboardingCard({
  hasCustomizedProfile,
  hasAnnualGoal,
  onEditProfile,
  onAddFirstWork,
  onDismiss,
}: QuickOnboardingCardProps) {
  const { colors, brand } = useTheme();

  return (
    <View
      testID="quick-onboarding-card"
      className="gap-3 rounded-card border border-tab-active/40 bg-surface p-4"
    >
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2">
          <Sparkles size={18} color={colors.tabActive} strokeWidth={2} />
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Primeiros passos no Trilou
          </Text>
        </View>
        <Pressable
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dispensar primeiros passos"
          testID="quick-onboarding-dismiss-button"
          className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 items-center justify-center rounded-pill hover:bg-surface-elevated"
        >
          <X size={18} color={colors.textSecondary} strokeWidth={2} />
        </Pressable>
      </View>

      <Text className="font-body text-body-sm text-text-secondary">
        Deixe sua estante com a sua cara em 3 passos rápidos:
      </Text>

      <View className="gap-2">
        <Pressable
          onPress={onEditProfile}
          accessibilityRole="button"
          accessibilityLabel="Personalizar foto e bio do perfil"
          testID="quick-onboarding-step-profile"
          className="min-h-[44px] flex-row items-center gap-3 rounded-card border border-border bg-background px-3 py-2.5 hover:border-tab-active/50"
        >
          <View className="h-7 w-7 items-center justify-center rounded-pill bg-surface-elevated">
            {hasCustomizedProfile ? (
              <Check size={14} color={colors.tabActive} strokeWidth={2.4} />
            ) : (
              <UserPen size={14} color={colors.textPrimary} strokeWidth={2} />
            )}
          </View>
          <Text className="flex-1 font-body-medium text-body-sm text-text-primary">
            1. Escolha um avatar e escreva sua bio
          </Text>
        </Pressable>

        <View className="min-h-[44px] flex-row items-center gap-3 rounded-card border border-border bg-background px-3 py-2.5">
          <View className="h-7 w-7 items-center justify-center rounded-pill bg-surface-elevated">
            {hasAnnualGoal ? (
              <Check size={14} color={colors.tabActive} strokeWidth={2.4} />
            ) : (
              <Target size={14} color={colors.textPrimary} strokeWidth={2} />
            )}
          </View>
          <Text className="flex-1 font-body-medium text-body-sm text-text-primary">
            2. Defina sua meta anual no cartão abaixo
          </Text>
        </View>

        <Pressable
          onPress={onAddFirstWork}
          accessibilityRole="button"
          accessibilityLabel="Adicionar primeira obra"
          testID="quick-onboarding-step-add"
          className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-4 py-2.5 hover:opacity-90"
        >
          <Plus size={16} color={brand.navy} strokeWidth={2.4} />
          <Text className="font-body-medium text-label-md text-brand-navy">
            3. Registrar sua primeira obra
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
