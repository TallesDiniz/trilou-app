import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';

import { MediaTypeIcon } from '@/components/MediaTypeIcon';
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
 * Exibe a imagem assinada do bucket privado `capas` ou placeholder editorial com ícone do tipo.
 */
export function CoverImage({ uri, tipo, titulo, testID }: CoverImageProps) {
  const { colors } = useTheme();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = Boolean(uri && failedUri !== uri);

  return (
    <View
      testID={testID}
      className="aspect-[2/3] w-full overflow-hidden rounded-cover border border-border bg-surface-elevated"
    >
      {showImage && uri ? (
        <Image
          source={{ uri }}
          accessibilityLabel={`Capa de ${titulo}`}
          resizeMode="cover"
          onError={() => setFailedUri(uri)}
          className="h-full w-full"
        />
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
