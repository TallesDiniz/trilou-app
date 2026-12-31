import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import {
  AVATAR_PRESET_MAP,
  isValidAvatarPreset,
  type AvatarPresetId,
} from '@/lib/avatar-presets';
import { getUserInitials } from '@/lib/journey-schemas';
import { useTheme } from '@/lib/theme';

export type ProfileAvatarSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ProfileAvatarProps {
  readonly nome: string;
  readonly avatarUrl?: string | null;
  readonly avatarPreset?: string | null;
  readonly size?: ProfileAvatarSize;
  readonly variant?: 'default' | 'private';
  readonly testID?: string;
}

const SIZE_CONFIG: Record<
  ProfileAvatarSize,
  { readonly px: number; readonly containerClass: string; readonly textClass: string }
> = {
  sm: {
    px: 36,
    containerClass: 'h-9 w-9',
    textClass: 'font-body-medium text-label-sm',
  },
  md: {
    px: 48,
    containerClass: 'h-12 w-12',
    textClass: 'font-headline-semibold text-title-md',
  },
  lg: {
    px: 64,
    containerClass: 'h-16 w-16',
    textClass: 'font-headline text-headline-md',
  },
  xl: {
    px: 80,
    containerClass: 'h-20 w-20',
    textClass: 'font-headline text-headline-lg',
  },
};

export function AvatarPresetGlyph({
  presetId,
  size,
}: {
  readonly presetId: AvatarPresetId;
  readonly size: number;
}) {
  const preset = AVATAR_PRESET_MAP[presetId];
  const { bgColor, accentColor, detailColor } = preset;

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
      <Rect x="0" y="0" width="64" height="64" fill={bgColor} />
      {presetId === 'leitor' ? (
        <>
          <Rect x="14" y="20" width="16" height="26" rx="2" fill={detailColor} />
          <Rect x="34" y="20" width="16" height="26" rx="2" fill={detailColor} />
          <Rect x="30" y="20" width="4" height="26" fill={accentColor} />
          <Rect x="18" y="26" width="8" height="3" rx="1.5" fill={bgColor} />
          <Rect x="38" y="26" width="8" height="3" rx="1.5" fill={bgColor} />
          <Rect x="18" y="33" width="8" height="3" rx="1.5" fill={bgColor} />
          <Rect x="38" y="33" width="8" height="3" rx="1.5" fill={bgColor} />
        </>
      ) : presetId === 'cinefilo' ? (
        <>
          <Rect x="14" y="22" width="36" height="26" rx="4" fill={detailColor} />
          <Path d="M14 22 L20 15 H28 L22 22 Z" fill={accentColor} />
          <Path d="M28 22 L34 15 H42 L36 22 Z" fill={accentColor} />
          <Path d="M42 22 L48 15 H50 V22 Z" fill={accentColor} />
          <Path d="M28 29 L40 35 L28 41 Z" fill={bgColor} />
        </>
      ) : presetId === 'maratonista' ? (
        <>
          <Rect x="16" y="18" width="32" height="28" rx="6" fill={detailColor} />
          <Rect x="22" y="24" width="20" height="16" rx="3" fill={bgColor} />
          <Path d="M29 28 L38 32 L29 36 Z" fill={accentColor} />
          <Circle cx="24" cy="49" r="2.5" fill={accentColor} />
          <Circle cx="40" cy="49" r="2.5" fill={accentColor} />
        </>
      ) : presetId === 'gamer' ? (
        <>
          <Rect x="12" y="24" width="40" height="20" rx="10" fill={detailColor} />
          <Rect x="20" y="31" width="10" height="3" rx="1.5" fill={bgColor} />
          <Rect x="23.5" y="27.5" width="3" height="10" rx="1.5" fill={bgColor} />
          <Circle cx="41" cy="30" r="2.5" fill={accentColor} />
          <Circle cx="46" cy="35" r="2.5" fill={bgColor} />
          <Circle cx="36" cy="35" r="2.5" fill={bgColor} />
        </>
      ) : presetId === 'estudante' ? (
        <>
          <Path d="M32 16 L54 27 L32 38 L10 27 Z" fill={accentColor} />
          <Path d="M18 33 V43 C18 47 46 47 46 43 V33 L32 40 Z" fill={detailColor} />
          <Rect x="49" y="28" width="3" height="14" rx="1.5" fill={detailColor} />
        </>
      ) : presetId === 'noturno' ? (
        <>
          <Path
            d="M36 14 A18 18 0 1 0 50 40 A14 14 0 1 1 36 14 Z"
            fill={accentColor}
          />
          <Circle cx="44" cy="18" r="2.5" fill={detailColor} />
          <Circle cx="51" cy="26" r="2" fill={detailColor} />
        </>
      ) : presetId === 'vintage' ? (
        <>
          <Circle cx="32" cy="32" r="19" fill={accentColor} />
          <Circle cx="32" cy="32" r="12" fill={detailColor} />
          <Circle cx="32" cy="32" r="5" fill={bgColor} />
          <Rect x="20" y="13" width="24" height="5" rx="2.5" fill={accentColor} />
        </>
      ) : (
        <>
          <Circle cx="32" cy="24" r="10" fill={accentColor} />
          <Path d="M16 50 C16 40 48 40 48 50" fill={detailColor} />
          <Path
            d="M16 50 C16 40 48 40 48 50"
            stroke={accentColor}
            strokeWidth="3"
            fill="none"
          />
        </>
      )}
    </Svg>
  );
}

/**
 * Avatar reutilizável do Trilou.
 * Prioridade: foto própria assinada (`avatarUrl`) > preset SVG local > iniciais.
 */
export function ProfileAvatar({
  nome,
  avatarUrl,
  avatarPreset,
  size = 'md',
  variant = 'default',
  testID,
}: ProfileAvatarProps) {
  const { isDark } = useTheme();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const cfg = SIZE_CONFIG[size];

  const showImage = Boolean(avatarUrl && failedUrl !== avatarUrl);
  const showPreset = !showImage && isValidAvatarPreset(avatarPreset);

  return (
    <View
      testID={testID}
      accessibilityLabel={showImage ? undefined : `Avatar de ${nome}`}
      className={`relative shrink-0 items-center justify-center overflow-hidden rounded-pill border border-border ${cfg.containerClass} ${
        showPreset
          ? 'bg-surface'
          : variant === 'private'
            ? 'bg-brand-wine'
            : isDark
              ? 'bg-brand-amber'
              : 'bg-brand-navy'
      }`}
    >
      {showImage && avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          accessibilityLabel={`Foto de perfil de ${nome}`}
          resizeMode="cover"
          onError={() => setFailedUrl(avatarUrl)}
          style={{ width: '100%', height: '100%' }}
          className="absolute inset-0 h-full w-full"
        />
      ) : showPreset && isValidAvatarPreset(avatarPreset) ? (
        <AvatarPresetGlyph presetId={avatarPreset} size={cfg.px} />
      ) : (
        <Text
          className={`${cfg.textClass} ${
            variant === 'private'
              ? 'text-status-on-dark'
              : isDark
                ? 'text-brand-navy'
                : 'text-status-on-dark'
          }`}
        >
          {getUserInitials(nome)}
        </Text>
      )}
    </View>
  );
}
