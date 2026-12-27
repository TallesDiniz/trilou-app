import React from 'react';
import { Pressable, Text } from 'react-native';
import { Moon, Sun } from 'lucide-react-native';

import { updateProfileTheme } from '@/lib/account';
import { useOptionalAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { getOppositeTheme } from '@/lib/theme-tokens';

export interface ThemeToggleButtonProps {
  readonly compact?: boolean;
}

export function ThemeToggleButton({ compact = false }: ThemeToggleButtonProps) {
  const { theme, isDark, colors, toggleTheme } = useTheme();
  const auth = useOptionalAuth();
  const nextLabel = isDark ? 'Alternar para tema claro' : 'Alternar para tema escuro';
  const visibleLabel = isDark ? 'Claro' : 'Escuro';

  const handlePress = () => {
    const nextTheme = getOppositeTheme(theme);
    toggleTheme();
    const userId = auth?.user?.id;
    if (userId) {
      void updateProfileTheme(userId, nextTheme);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={nextLabel}
      testID="theme-toggle-button"
      className="min-h-[44px] min-w-[44px] flex-row items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 py-2 active:bg-surface-elevated"
    >
      {isDark ? (
        <Sun size={18} color={colors.tabActive} strokeWidth={2} />
      ) : (
        <Moon size={18} color={colors.textPrimary} strokeWidth={2} />
      )}
      {!compact ? (
        <Text className="font-body-medium text-label-md text-text-primary">
          {visibleLabel}
        </Text>
      ) : null}
    </Pressable>
  );
}
