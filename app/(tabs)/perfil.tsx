import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Moon, Shield, Sun } from 'lucide-react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { useTheme } from '@/lib/theme';

export default function PerfilScreen() {
  const { theme, isDark, colors, brand, setThemePreference } = useTheme();

  return (
    <ScreenShell
      title="Perfil"
      subtitle="Aparência, privacidade e preferências da sua conta."
      showThemeToggle={false}
    >
      <View className="gap-4 rounded-card border border-border bg-surface p-4">
        <View className="gap-1">
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Aparência
          </Text>
          <Text className="font-body text-body-sm text-text-secondary">
            Escolha entre o tema claro e o tema escuro do Trilou.
          </Text>
        </View>

        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Seleção de tema"
          className="flex-row gap-3"
        >
          <Pressable
            onPress={() => setThemePreference('light')}
            accessibilityRole="radio"
            accessibilityState={{ checked: !isDark, selected: !isDark }}
            aria-checked={!isDark}
            accessibilityLabel="Ativar tema claro"
            testID="theme-option-light"
            className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border px-4 py-3 ${
              !isDark
                ? 'border-brand-navy bg-brand-navy'
                : 'border-border bg-surface-elevated'
            }`}
          >
            <Sun
              size={18}
              color={!isDark ? brand.amber : colors.textPrimary}
              strokeWidth={2}
            />
            <Text
              className={`font-body-medium text-label-md ${
                !isDark ? 'text-dark-text-primary' : 'text-text-primary'
              }`}
            >
              Tema claro
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setThemePreference('dark')}
            accessibilityRole="radio"
            accessibilityState={{ checked: isDark, selected: isDark }}
            aria-checked={isDark}
            accessibilityLabel="Ativar tema escuro"
            testID="theme-option-dark"
            className={`min-h-[44px] flex-1 flex-row items-center justify-center gap-2 rounded-pill border px-4 py-3 ${
              isDark
                ? 'border-brand-amber bg-brand-amber'
                : 'border-border bg-surface-elevated'
            }`}
          >
            <Moon
              size={18}
              color={isDark ? brand.navy : colors.textPrimary}
              strokeWidth={2}
            />
            <Text
              className={`font-body-medium text-label-md ${
                isDark ? 'text-brand-navy' : 'text-text-primary'
              }`}
            >
              Tema escuro
            </Text>
          </Pressable>
        </View>

        <View className="rounded-card border border-border bg-surface-elevated p-3">
          <Text
            testID="perfil-active-theme"
            className="font-body-medium text-label-sm text-text-secondary"
          >
            Tema ativo: {theme === 'dark' ? 'Escuro' : 'Claro'}
          </Text>
        </View>
      </View>

      <View className="gap-2 rounded-card border border-border bg-surface p-4">
        <View className="flex-row items-center gap-2">
          <Shield size={18} color={colors.tabActive} strokeWidth={2} />
          <Text className="font-headline-semibold text-title-md text-text-primary">
            Privacidade e LGPD
          </Text>
        </View>
        <Text className="font-body text-body-sm text-text-secondary">
          Controle de perfil público ou privado, exportação de dados e exclusão
          de conta serão conectados na Tarefa 5 da Entrega 1.
        </Text>
      </View>
    </ScreenShell>
  );
}
