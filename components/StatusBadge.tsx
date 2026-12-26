import React from 'react';
import { Text, View } from 'react-native';
import { Bookmark, Check, Pause, Play, X } from 'lucide-react-native';

import { STATUS_TOKENS, type StatusIconName, type StatusKey } from '@/lib/theme-tokens';

function renderStatusIcon(iconName: StatusIconName, color: string) {
  const iconProps = { size: 14, color, strokeWidth: 2.2 };
  switch (iconName) {
    case 'Play':
      return <Play {...iconProps} />;
    case 'Check':
      return <Check {...iconProps} />;
    case 'X':
      return <X {...iconProps} />;
    case 'Pause':
      return <Pause {...iconProps} />;
    case 'Bookmark':
      return <Bookmark {...iconProps} />;
  }
}

export interface StatusBadgeProps {
  readonly status: StatusKey;
}

/**
 * Badge oficial de status do Trilou: sempre exibe ícone Lucide + nome em pt-BR,
 * obedecendo às cores e ao contraste definidos em trilou-design.
 */
export function StatusBadge({ status }: StatusBadgeProps) {
  const token = STATUS_TOKENS[status];

  return (
    <View
      accessibilityRole="text"
      accessibilityLabel={`Status: ${token.label}`}
      className={`flex-row items-center gap-1.5 rounded-pill px-3 py-1.5 ${token.bgClassName}`}
    >
      {renderStatusIcon(token.iconName, token.textColor)}
      <Text className={`font-body-medium text-label-sm ${token.textClassName}`}>
        {token.label}
      </Text>
    </View>
  );
}
