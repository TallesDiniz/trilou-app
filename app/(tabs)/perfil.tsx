import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Globe, Lock, LogOut, Moon, Shield, Sun } from 'lucide-react-native';

import { ScreenShell } from '@/components/ScreenShell';
import { useOptionalAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';

export default function PerfilScreen() {
  const { theme, isDark, colors, brand, setThemePreference } = useTheme();
  const auth = useOptionalAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    if (!auth) return;
    setSigningOut(true);
    try {
      await auth.signOut();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ScreenShell
      title="Perfil"
      subtitle="Aparência, privacidade e preferências da sua conta."
      showThemeToggle={false}
    >
      {auth?.profile ? (
        <View
          testID="perfil-account-card"
          className="gap-4 rounded-card border border-border bg-surface p-4"
        >
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1 gap-1">
              <Text
                testID="perfil-user-name"
                className="font-headline-semibold text-headline-md text-text-primary"
              >
                {auth.profile.nome}
              </Text>
              <Text
                testID="perfil-user-username"
                className="font-body text-body-sm text-text-secondary"
              >
                @{auth.profile.username}
              </Text>
            </View>

            <View className="flex-row items-center gap-2 rounded-pill border border-border bg-surface-elevated px-3 py-1">
              {auth.profile.publico ? (
                <Globe size={14} color={colors.textPrimary} strokeWidth={2} />
              ) : (
                <Lock size={14} color={colors.textPrimary} strokeWidth={2} />
              )}
              <Text className="font-body-medium text-label-sm text-text-primary">
                {auth.profile.publico ? 'Público' : 'Privado'}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleSignOut}
            disabled={signingOut}
            accessibilityRole="button"
            accessibilityLabel="Sair da conta"
            accessibilityState={{ disabled: signingOut, busy: signingOut }}
            aria-busy={signingOut}
            testID="sign-out-button"
            className="min-h-[44px] flex-row items-center justify-center gap-2 self-start rounded-pill border border-border bg-surface-elevated px-4 py-3"
          >
            {signingOut ? (
              <ActivityIndicator size="small" color={colors.textPrimary} />
            ) : (
              <LogOut size={16} color={colors.textPrimary} strokeWidth={2} />
            )}
            <Text className="font-body-medium text-label-md text-text-primary">
              {signingOut ? 'Saindo...' : 'Sair'}
            </Text>
          </Pressable>
        </View>
      ) : null}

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
