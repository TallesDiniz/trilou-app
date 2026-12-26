import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BookOpen, Plus } from 'lucide-react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useTheme } from '@/lib/theme';
import { STATUS_LIST } from '@/lib/theme-tokens';

export default function BibliotecaScreen() {
  const { colors, brand } = useTheme();

  return (
    <ScreenShell
      title="Biblioteca"
      subtitle="Suas capas 2:3 organizadas por tipo, status e período."
    >
      <View className="items-center gap-4 rounded-card border border-border bg-surface p-6">
        <View className="aspect-[2/3] w-24 items-center justify-center rounded-cover border border-border bg-surface-elevated">
          <BookOpen size={28} color={colors.textSecondary} strokeWidth={1.8} />
        </View>

        <View className="items-center gap-1.5">
          <Text className="text-center font-headline text-headline-md text-text-primary">
            Sua biblioteca está pronta
          </Text>
          <Text className="text-center font-body text-body-sm text-text-secondary">
            Em breve você poderá filtrar todas as suas capas por tipo, status e
            período.
          </Text>
        </View>

        <Pressable
          onPress={() => router.navigate('/adicionar')}
          accessibilityRole="button"
          accessibilityLabel="Ir para adicionar primeiro item"
          className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-pill bg-brand-amber px-5 py-2.5"
        >
          <Plus size={18} color={brand.navy} strokeWidth={2.2} />
          <Text className="font-body-medium text-label-md text-brand-navy">
            Adicionar item
          </Text>
        </Pressable>
      </View>

      <View className="gap-3 rounded-card border border-border bg-surface p-4">
        <Text className="font-headline-semibold text-title-md text-text-primary">
          Status disponíveis
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {STATUS_LIST.map((item) => (
            <StatusBadge key={item.key} status={item.key} />
          ))}
        </View>
      </View>
    </ScreenShell>
  );
}
