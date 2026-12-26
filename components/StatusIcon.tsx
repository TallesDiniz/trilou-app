import React from 'react';
import { Bookmark, Check, Pause, Play, X } from 'lucide-react-native';

import type { StatusIconName } from '@/lib/theme-tokens';

export interface StatusIconProps {
  readonly name: StatusIconName;
  readonly size?: number;
  readonly color: string;
  readonly strokeWidth?: number;
}

export function StatusIcon({
  name,
  size = 16,
  color,
  strokeWidth = 2.2,
}: StatusIconProps) {
  switch (name) {
    case 'Play':
      return <Play size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Check':
      return <Check size={size} color={color} strokeWidth={strokeWidth} />;
    case 'X':
      return <X size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Pause':
      return <Pause size={size} color={color} strokeWidth={strokeWidth} />;
    case 'Bookmark':
      return <Bookmark size={size} color={color} strokeWidth={strokeWidth} />;
  }
}
