import React from 'react';
import { Text, View } from 'react-native';
import { BarChart3, Calendar } from 'lucide-react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { useTheme } from '@/lib/theme';

export default function ResumoScreen() {
  const { colors } = useTheme();

  return (
    <ScreenShell
      title="Resumo"
      subtitle="Visão semanal, mensal e anual do que você consumiu."
    >
      <View className="gap-4 rounded-card border border-border bg-surface p-4">
        <View className="flex-row items-center gap-2">
          <BarChart3 size={20} color={colors.tabActive} strokeWidth={2} />
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Períodos de resumo
          </Text>
        </View>

        <View className="flex-row flex-wrap gap-2">
          {(['Semana', 'Mês', 'Ano'] as const).map((periodo) => (
            <View
              key={periodo}
              className="min-h-[44px] flex-row items-center gap-2 rounded-pill border border-border bg-surface-elevated px-4 py-2"
            >
              <Calendar size={16} color={colors.textPrimary} strokeWidth={2} />
              <Text className="font-body-medium text-label-md text-text-primary">
                {periodo}
              </Text>
            </View>
          ))}
        </View>

        <Text className="font-body text-body-sm text-text-secondary">
          Os resumos com capas, concluídos, desistidos e notas serão entregues
          na Entrega 2.
        </Text>
      </View>
    </ScreenShell>
  );
}
