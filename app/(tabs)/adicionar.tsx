import React from 'react';
import { Text, View } from 'react-native';
import {
  BookOpen,
  Film,
  Gamepad2,
  GraduationCap,
  Tv,
} from 'lucide-react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { useTheme } from '@/lib/theme';

const MEDIA_TYPES = [
  { key: 'livro', label: 'Livro', Icon: BookOpen },
  { key: 'filme', label: 'Filme', Icon: Film },
  { key: 'serie', label: 'Série', Icon: Tv },
  { key: 'jogo', label: 'Jogo', Icon: Gamepad2 },
  { key: 'curso', label: 'Curso', Icon: GraduationCap },
] as const;

export default function AdicionarScreen() {
  const { colors } = useTheme();

  return (
    <ScreenShell
      title="Adicionar item"
      subtitle="Cadastro manual com tipo, título e status obrigatórios."
    >
      <View className="gap-4 rounded-card border border-border bg-surface p-4">
        <Text className="font-headline-semibold text-title-md text-text-primary">
          Tipos aceitos no Trilou
        </Text>

        <View className="flex-row flex-wrap gap-2">
          {MEDIA_TYPES.map(({ key, label, Icon }) => (
            <View
              key={key}
              className="min-h-[44px] flex-row items-center gap-2 rounded-pill border border-border bg-surface-elevated px-3.5 py-2"
            >
              <Icon size={16} color={colors.textPrimary} strokeWidth={2} />
              <Text className="font-body-medium text-label-md text-text-primary">
                {label}
              </Text>
            </View>
          ))}
        </View>

        <Text className="font-body text-body-sm text-text-secondary">
          O formulário completo de cadastro e envio opcional de capa 2:3 será
          implementado na Tarefa 4 da Entrega 1.
        </Text>
      </View>
    </ScreenShell>
  );
}
