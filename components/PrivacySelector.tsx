import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Globe, Lock } from 'lucide-react-native';

import { useTheme } from '@/lib/theme';

export interface PrivacySelectorProps {
  readonly publico: boolean;
  readonly onChange: (nextPublico: boolean) => void;
  readonly disabled?: boolean;
}

/**
 * Seletor de privacidade do perfil (Privado por padrão vs. Público),
 * conforme Stitch (CadastroClaro, CadastroEscuro e CompletarPerfil).
 */
export function PrivacySelector({
  publico,
  onChange,
  disabled = false,
}: PrivacySelectorProps) {
  const { isDark, colors } = useTheme();
  const isPrivate = !publico;

  return (
    <View className="gap-3 pt-1">
      <Text className="font-body-medium text-label-md text-text-primary">
        Privacidade do perfil
      </Text>

      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Privacidade do perfil"
        className="gap-3"
      >
        {/* Perfil privado (padrão) */}
        <Pressable
          onPress={() => onChange(false)}
          disabled={disabled}
          accessibilityRole="radio"
          accessibilityLabel="Perfil privado. Só seguidores aprovados veem suas capas, jornadas e notas."
          accessibilityState={{
            checked: isPrivate,
            selected: isPrivate,
            disabled,
          }}
          aria-checked={isPrivate}
          testID="privacy-option-private"
          className={`min-h-[44px] w-full flex-row items-start gap-3 rounded-card bg-surface p-4 ${
            isPrivate
              ? 'border-2 border-tab-active'
              : 'border border-border'
          }`}
        >
          <View className="mt-1 h-9 w-9 items-center justify-center rounded-pill bg-surface-elevated">
            <Lock
              size={16}
              color={isPrivate ? colors.tabActive : colors.textSecondary}
              strokeWidth={2}
            />
          </View>

          <View className="flex-1 gap-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="font-headline-semibold text-title-md text-text-primary">
                Perfil privado
              </Text>
              <View
                className={`rounded-pill px-3 py-1 ${
                  isDark ? 'bg-brand-amber' : 'bg-brand-navy'
                }`}
              >
                <Text
                  className={`font-body-medium text-label-sm ${
                    isDark ? 'text-brand-navy' : 'text-dark-text-primary'
                  }`}
                >
                  Padrão
                </Text>
              </View>
            </View>
            <Text className="font-body text-body-sm text-text-secondary">
              Só seguidores aprovados veem suas capas, jornadas e notas.
            </Text>
          </View>
        </Pressable>

        {/* Perfil público */}
        <Pressable
          onPress={() => onChange(true)}
          disabled={disabled}
          accessibilityRole="radio"
          accessibilityLabel="Perfil público. Qualquer pessoa no Trilou pode ver seu perfil e jornadas públicas."
          accessibilityState={{
            checked: publico,
            selected: publico,
            disabled,
          }}
          aria-checked={publico}
          testID="privacy-option-public"
          className={`min-h-[44px] w-full flex-row items-start gap-3 rounded-card bg-surface p-4 ${
            publico
              ? 'border-2 border-tab-active'
              : 'border border-border'
          }`}
        >
          <View className="mt-1 h-9 w-9 items-center justify-center rounded-pill bg-surface-elevated">
            <Globe
              size={16}
              color={publico ? colors.tabActive : colors.textSecondary}
              strokeWidth={2}
            />
          </View>

          <View className="flex-1 gap-1">
            <Text className="font-headline-semibold text-title-md text-text-primary">
              Perfil público
            </Text>
            <Text className="font-body text-body-sm text-text-secondary">
              Qualquer pessoa no Trilou pode ver seu perfil e jornadas públicas.
            </Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}
