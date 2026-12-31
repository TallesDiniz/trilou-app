import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { ActivityFeedCard } from '@/components/ActivityFeedCard';
import { CoverImage } from '@/components/CoverImage';
import { RatingSelector } from '@/components/RatingSelector';
import type { ActivityFeedItem } from '@/lib/social-schemas';
import { ThemeProvider } from '@/lib/theme';

const SAMPLE_ACTIVITY: ActivityFeedItem = {
  registroId: 'reg-1',
  jornadaId: 'jor-1',
  tipo: 'livro',
  titulo: 'Dom Casmurro',
  coverUrl: null,
  status: 'em_andamento',
  valorAtual: 160,
  avanco: 20,
  total: 320,
  unidade: 'paginas',
  temporada: null,
  episodio: null,
  nota: null,
  comentarioTexto: null,
  data: '2026-12-30',
  createdAt: '2026-12-30T12:00:00Z',
  author: {
    id: 'user-2',
    nome: 'Lucas Mendes',
    username: 'lucas_m',
    publico: true,
  },
  reactions: {
    counts: { curtir: 0, aplaudir: 0, surpresa: 0, fogo: 0 },
    myReaction: null,
  },
};

describe('Rodada 3 UI/UX — CoverImage, ActivityFeedCard e RatingSelector', () => {
  it('CoverImage exibe skeleton enquanto carrega e remove após onLoad (UX-20)', async () => {
    const { getByTestId, queryByTestId, getByLabelText } = await render(
      <ThemeProvider initialPreference="light">
        <CoverImage
          uri="https://example.com/capa.jpg"
          tipo="livro"
          titulo="Duna"
          testID="test-cover"
        />
      </ThemeProvider>
    );

    const skeletonWrapper = getByTestId('test-cover-skeleton');
    expect(skeletonWrapper.props.className).toContain('bg-surface-elevated');
    const shimmer = skeletonWrapper.children[0] as unknown as {
      props: { style: unknown };
    };
    expect(JSON.stringify(shimmer.props.style)).toContain('"height":"100%"');
    expect(JSON.stringify(shimmer.props.style)).toContain('"width":"100%"');

    const img = getByLabelText('Capa de Duna');
    expect(img.props.className).toContain('absolute inset-0');
    expect(JSON.stringify(img.props.style)).toContain('"height":"100%"');
    expect(JSON.stringify(img.props.style)).toContain('"width":"100%"');

    await fireEvent(img, 'load');
    expect(queryByTestId('test-cover-skeleton')).toBeNull();
  });

  it('ActivityFeedCard usa AnimatedProgressBar com role progressbar e value (UX-14)', async () => {
    const { getByLabelText } = await render(
      <ThemeProvider initialPreference="light">
        <ActivityFeedCard
          item={SAMPLE_ACTIVITY}
          index={0}
          onOpenAuthor={jest.fn()}
          onToggleReaction={jest.fn()}
        />
      </ThemeProvider>
    );

    const progressBar = getByLabelText('Progresso 50%');
    expect(progressBar.props.accessibilityRole).toBe('progressbar');
    expect(progressBar.props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 50,
    });
  });

  it('RatingSelector mantém controles em 2 linhas e atualiza nota via estrelas e botões (UX-05)', async () => {
    const onChange = jest.fn();
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <RatingSelector value={4} onChange={onChange} />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('rating-star-4'));
    expect(onChange).toHaveBeenCalledWith(3.5);

    await fireEvent.press(getByTestId('rating-increase-button'));
    expect(onChange).toHaveBeenCalledWith(4.5);

    await fireEvent.press(getByTestId('rating-decrease-button'));
    expect(onChange).toHaveBeenCalledWith(3.5);

    await fireEvent.press(getByTestId('rating-clear-button'));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});
