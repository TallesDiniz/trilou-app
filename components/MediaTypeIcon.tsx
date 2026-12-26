import React from 'react';
import {
  BookOpen,
  Film,
  Gamepad2,
  GraduationCap,
  Tv,
} from 'lucide-react-native';

import type { ItemTipo } from '@/lib/library-schemas';

export interface MediaTypeIconProps {
  readonly tipo: ItemTipo;
  readonly size?: number;
  readonly color: string;
  readonly strokeWidth?: number;
}

export function MediaTypeIcon({
  tipo,
  size = 16,
  color,
  strokeWidth = 2,
}: MediaTypeIconProps) {
  switch (tipo) {
    case 'livro':
      return <BookOpen size={size} color={color} strokeWidth={strokeWidth} />;
    case 'filme':
      return <Film size={size} color={color} strokeWidth={strokeWidth} />;
    case 'serie':
      return <Tv size={size} color={color} strokeWidth={strokeWidth} />;
    case 'jogo':
      return <Gamepad2 size={size} color={color} strokeWidth={strokeWidth} />;
    case 'curso':
      return (
        <GraduationCap size={size} color={color} strokeWidth={strokeWidth} />
      );
  }
}
