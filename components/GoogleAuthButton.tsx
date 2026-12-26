import React from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useTheme } from '@/lib/theme';
import { GOOGLE_BRAND_COLORS } from '@/lib/theme-tokens';

export function GoogleLogoIcon({ size = 20 }: { readonly size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        fill={GOOGLE_BRAND_COLORS.blue}
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <Path
        fill={GOOGLE_BRAND_COLORS.green}
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.98-2.19-6.96-5.13H1.03v3.14C3.04 21.15 7.21 24 12 24Z"
      />
      <Path
        fill={GOOGLE_BRAND_COLORS.yellow}
        d="M5.04 14.02c-.25-.73-.39-1.51-.39-2.32s.14-1.59.39-2.32V6.24H1.03A11.99 11.99 0 0 0 0 11.7c0 1.94.46 3.77 1.03 5.46l4.01-3.14Z"
      />
      <Path
        fill={GOOGLE_BRAND_COLORS.red}
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.85 1.03 6.86l4.01 3.14c.98-2.94 3.72-5.25 6.96-5.25Z"
      />
    </Svg>
  );
}

export interface GoogleAuthButtonProps {
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly loading?: boolean;
  readonly testID?: string;
}

export function GoogleAuthButton({
  onPress,
  disabled = false,
  loading = false,
  testID = 'google-auth-button',
}: GoogleAuthButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel="Continuar com Google"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      aria-busy={loading}
      testID={testID}
      className={`min-h-[44px] w-full flex-row items-center justify-center gap-3 rounded-pill border border-border bg-surface px-4 py-3 ${
        isDisabled ? 'opacity-50' : 'active:bg-surface-elevated'
      }`}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.textPrimary} />
      ) : (
        <GoogleLogoIcon size={20} />
      )}
      <Text className="font-body-medium text-label-md text-text-primary">
        {loading ? 'Conectando com Google...' : 'Continuar com Google'}
      </Text>
    </Pressable>
  );
}
