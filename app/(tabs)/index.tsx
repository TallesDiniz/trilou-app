import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Compass, Plus } from 'lucide-react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useTheme } from '@/lib/theme';

export default function InicioScreen() {
  const { colors, brand } = useTheme();

  return (
    <ScreenShell
      title="Início"
      subtitle="Acompanhe seus livros, filmes, séries, jogos e cursos em andamento."
    >
      <View className="gap-4 rounded-card border border-border bg-surface p-4">
        <View className="flex-row items-center justify-between gap-2">
          <View className="flex-row items-center gap-2">
            <Compass size={20} color={colors.tabActive} strokeWidth={2} />
            <Text className="font-headline-semibold text-title-md text-text-primary">
              Em andamento
            </Text>
          </View>
          <StatusBadge status="em_andamento" />
        </View>

        <Text className="font-body text-body-md text-text-secondary">
          Nenhum item em andamento ainda. Quando você registrar seus primeiros
          itens, o progresso recente aparecerá aqui para acesso rápido.
        </Text>

        <Pressable
          onPress={() => router.navigate('/adicionar')}
          accessibilityRole="button"
          accessibilityLabel="Ir para adicionar item"
          className="min-h-[44px] flex-row items-center justify-center gap-2 self-start rounded-pill bg-brand-amber px-5 py-2.5"
        >
          <Plus size={18} color={brand.navy} strokeWidth={2.2} />
          <Text className="font-body-medium text-label-md text-brand-navy">
            Adicionar item
          </Text>
        </Pressable>
      </View>
    </ScreenShell>
  );
}
