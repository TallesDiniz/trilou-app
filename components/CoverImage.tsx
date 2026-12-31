import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';

import { MediaTypeIcon } from '@/components/MediaTypeIcon';
import { SkeletonShimmer } from '@/components/MotionPrimitives';
import { ITEM_TIPO_MAP, type ItemTipo } from '@/lib/library-schemas';
import { useTheme } from '@/lib/theme';

export interface CoverImageProps {
  readonly uri: string | null;
  readonly tipo: ItemTipo;
  readonly titulo: string;
  readonly testID?: string;
}

/**
 * Capa 2:3 protagonista do Trilou (canto 8px / rounded-cover).
 * Exibe a imagem assinada do bucket privado `capas` com SkeletonShimmer
 * enquanto carrega (respeitando prefers-reduced-motion), ou placeholder editorial.
 */
export function CoverImage({ uri, tipo, titulo, testID }: CoverImageProps) {
  const { colors } = useTheme();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const [loadedUri, setLoadedUri] = useState<string | null>(null);
  const showImage = Boolean(uri && failedUri !== uri);
  const isImageLoading = showImage && loadedUri !== uri;

  return (
    <View
      testID={testID}
      className="relative aspect-[2/3] w-full overflow-hidden rounded-cover border border-border bg-surface-elevated"
    >
      {showImage && uri ? (
        <>
          <Image
            source={{ uri }}
            accessibilityLabel={`Capa de ${titulo}`}
            resizeMode="cover"
            onLoad={() => setLoadedUri(uri)}
            onError={() => setFailedUri(uri)}
            style={{ width: '100%', height: '100%' }}
            className="absolute inset-0 h-full w-full"
          />
          {isImageLoading ? (
            <View
              testID={testID ? `${testID}-skeleton` : 'cover-image-skeleton'}
              pointerEvents="none"
              className="absolute inset-0 bg-surface-elevated"
            >
              <SkeletonShimmer
                style={{ width: '100%', height: '100%' }}
                className="h-full w-full bg-border/60"
              />
            </View>
          ) : null}
        </>
      ) : (
        <View className="flex-1 items-center justify-center gap-2 px-3">
          <MediaTypeIcon
            tipo={tipo}
            size={28}
            color={colors.textSecondary}
            strokeWidth={1.75}
          />
          <Text
            numberOfLines={2}
            className="text-center font-body-medium text-label-sm text-text-secondary"
          >
            {ITEM_TIPO_MAP[tipo].label}
          </Text>
        </View>
      )}
    </View>
  );
}
