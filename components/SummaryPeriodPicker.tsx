import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react-native';

import {
  SUMMARY_GRANULARITY_OPTIONS,
  SUMMARY_MIN_OFFSET,
  type SummaryGranularity,
  type SummaryPeriodWindow,
} from '@/lib/summary';
import { useTheme } from '@/lib/theme';

export interface SummaryPeriodPickerProps {
  readonly granularity: SummaryGranularity;
  readonly window: SummaryPeriodWindow;
  readonly showNavigator?: boolean;
  readonly onSelectGranularity: (next: SummaryGranularity) => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onResetToCurrent: () => void;
}

function getNavLabels(granularity: SummaryGranularity): {
  readonly prev: string;
  readonly next: string;
} {
  if (granularity === 'semana') {
    return { prev: 'Semana anterior', next: 'Próxima semana' };
  }
  if (granularity === 'mes') {
    return { prev: 'Mês anterior', next: 'Próximo mês' };
  }
  return { prev: 'Ano anterior', next: 'Próximo ano' };
}

/**
 * Seletor segmentado (Semana / Mês / Ano) e navegador temporal (< Período >),
 * conforme Stitch ResumoMesClaro / ResumoSemanaEscuro / ResumoAnoClaro.
 */
export function SummaryPeriodPicker({
  granularity,
  window,
  showNavigator = true,
  onSelectGranularity,
  onPrevious,
  onNext,
  onResetToCurrent,
}: SummaryPeriodPickerProps) {
  const { isDark, colors } = useTheme();
  const navLabels = getNavLabels(granularity);
  const isAtMinLimit = window.offset <= SUMMARY_MIN_OFFSET;

  return (
    <View className="gap-3">
      {/* Seletor segmentado Semana / Mês / Ano */}
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Período do resumo"
        className="flex-row gap-1 rounded-pill border border-border bg-surface-elevated p-1"
      >
        {SUMMARY_GRANULARITY_OPTIONS.map((opt) => {
          const selected = granularity === opt.key;
          return (
            <Pressable
              key={opt.key}
              onPress={() => onSelectGranularity(opt.key)}
              accessibilityRole="tab"
              accessibilityLabel={`Resumo por ${opt.label.toLowerCase()}`}
              accessibilityState={{ selected }}
              aria-selected={selected}
              testID={`resumo-tab-${opt.key}`}
              className={`min-h-[44px] flex-1 items-center justify-center rounded-pill px-3 py-2 ${
                selected
                  ? isDark
                    ? 'bg-brand-amber'
                    : 'bg-brand-navy'
                  : ''
              }`}
            >
              <Text
                className={`font-body-medium text-label-md ${
                  selected
                    ? isDark
                      ? 'text-brand-navy'
                      : 'text-dark-text-primary'
                    : 'text-text-secondary'
                }`}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Navegador temporal (< Período >) */}
      {showNavigator ? (
        <View className="gap-2">
          <View
            testID="resumo-period-navigator"
            className="flex-row items-center justify-between gap-2 rounded-card border border-border bg-surface px-2 py-2"
          >
            <Pressable
              onPress={onPrevious}
              disabled={isAtMinLimit}
              accessibilityRole="button"
              accessibilityLabel={navLabels.prev}
              accessibilityState={{ disabled: isAtMinLimit }}
              testID="resumo-prev-period"
              className={`min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill ${
                isAtMinLimit ? 'opacity-40' : 'active:bg-surface-elevated'
              }`}
            >
              <ChevronLeft
                size={20}
                color={isAtMinLimit ? colors.textSecondary : colors.textPrimary}
                strokeWidth={2}
              />
            </Pressable>

            <View className="min-w-0 flex-1 items-center justify-center px-1">
              <Text
                testID="resumo-period-label"
                numberOfLines={2}
                className={`text-center font-headline-semibold text-text-primary ${
                  granularity === 'semana' ? 'text-label-md' : 'text-title-md'
                }`}
              >
                {window.label}
              </Text>
              {window.subtitle ? (
                <Text
                  testID="resumo-period-subtitle"
                  className="font-body text-label-sm text-text-secondary"
                >
                  {window.subtitle}
                </Text>
              ) : null}
            </View>

            <Pressable
              onPress={onNext}
              disabled={window.isCurrent}
              accessibilityRole="button"
              accessibilityLabel={navLabels.next}
              accessibilityState={{ disabled: window.isCurrent }}
              testID="resumo-next-period"
              className={`min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-pill ${
                window.isCurrent ? 'opacity-40' : 'active:bg-surface-elevated'
              }`}
            >
              <ChevronRight
                size={20}
                color={
                  window.isCurrent ? colors.textSecondary : colors.textPrimary
                }
                strokeWidth={2}
              />
            </Pressable>
          </View>

          {!window.isCurrent ? (
            <View className="items-center">
              <Pressable
                onPress={onResetToCurrent}
                accessibilityRole="button"
                accessibilityLabel="Voltar para o período atual"
                testID="resumo-reset-current"
                className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2 active:bg-surface-elevated"
              >
                <RotateCcw size={14} color={colors.tabActive} strokeWidth={2} />
                <Text className="font-body-medium text-label-sm text-tab-active">
                  Voltar ao período atual
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
