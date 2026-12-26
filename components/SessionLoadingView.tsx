import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { AlertCircle } from 'lucide-react-native';

import { TrilouBrandMark } from '@/components/TrilouBrandMark';
import { useTheme } from '@/lib/theme';

export interface SessionLoadingViewProps {
  readonly message?: string;
  readonly errorMessage?: string | null;
  readonly onRetry?: () => void;
  readonly onSignOut?: () => void;
}

/**
 * Estado carregando/erro de verificação de sessão (Stitch VerificandoSessao.html).
 */
export function SessionLoadingView({
  message = 'Verificando sua sessão...',
  errorMessage,
  onRetry,
  onSignOut,
}: SessionLoadingViewProps) {
  const { colors, brand } = useTheme();

  return (
    <View
      testID="session-loading-view"
      aria-busy={!errorMessage}
      className="flex-1 items-center justify-center bg-background px-6"
    >
      <View className="w-full max-w-sm items-center gap-8">
        <View className="items-center gap-4">
          <TrilouBrandMark size="lg" />
          <Text
            accessibilityRole="header"
            className="font-headline text-display-lg text-text-primary"
          >
            Trilou
          </Text>
        </View>

        {errorMessage ? (
          <View className="w-full gap-4 rounded-card border border-error bg-surface p-4">
            <View className="flex-row items-start gap-3">
              <AlertCircle size={20} color={colors.error} strokeWidth={2} />
              <Text className="flex-1 font-body text-body-sm text-text-primary">
                {errorMessage}
              </Text>
            </View>
            <View className="flex-row gap-3">
              {onRetry ? (
                <Pressable
                  onPress={onRetry}
                  accessibilityRole="button"
                  accessibilityLabel="Tentar novamente"
                  className="min-h-[44px] flex-1 items-center justify-center rounded-pill bg-brand-amber px-4 py-3"
                >
                  <Text className="font-body-medium text-label-md text-brand-navy">
                    Tentar novamente
                  </Text>
                </Pressable>
              ) : null}
              {onSignOut ? (
                <Pressable
                  onPress={onSignOut}
                  accessibilityRole="button"
                  accessibilityLabel="Sair da conta"
                  className="min-h-[44px] flex-1 items-center justify-center rounded-pill border border-border bg-surface-elevated px-4 py-3"
                >
                  <Text className="font-body-medium text-label-md text-text-primary">
                    Sair
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : (
          <View className="items-center gap-3">
            <ActivityIndicator size="large" color={brand.amber} />
            <Text className="text-center font-body text-body-md text-text-secondary">
              {message}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}
