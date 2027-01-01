import React from 'react';
import { Platform } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { RewindModal } from '@/components/RewindModal';
import type { LibraryEntry } from '@/lib/library-schemas';
import {
  buildFacebookShareUrl,
  buildRewindData,
  buildTwitterShareUrl,
  buildWhatsAppShareUrl,
  computePeriodVolumeStats,
  shareRewindToChannel,
} from '@/lib/rewind';
import { ThemeProvider } from '@/lib/theme';

function makeEntry(overrides: Partial<LibraryEntry>): LibraryEntry {
  return {
    jornadaId: 'j-default',
    itemId: 'i-default',
    tipo: 'livro',
    titulo: 'Obra Exemplo',
    capaPath: null,
    coverUrl: null,
    criadorTexto: null,
    duracaoMinutos: null,
    total: null,
    unidade: 'paginas',
    status: 'concluido',
    nota: null,
    privado: false,
    inicio: null,
    inicioPrecisao: 'desconhecida',
    fim: '2027-01-10',
    fimPrecisao: 'dia',
    createdAt: '2027-01-10T12:00:00Z',
    updatedAt: '2027-01-10T12:00:00Z',
    latestProgress: null,
    ...overrides,
  };
}

describe('lib/rewind — agregações puras, datas, precisão e totais reais', () => {
  it('soma apenas métricas reais de itens concluídos e ignora desistidos', () => {
    const entries: LibraryEntry[] = [
      makeEntry({
        jornadaId: 'j-1',
        itemId: 'i-1',
        tipo: 'livro',
        total: 420,
        unidade: 'paginas',
        status: 'concluido',
      }),
      makeEntry({
        jornadaId: 'j-2',
        itemId: 'i-2',
        tipo: 'filme',
        duracaoMinutos: 155,
        unidade: 'visto',
        status: 'concluido',
      }),
      makeEntry({
        jornadaId: 'j-3',
        itemId: 'i-3',
        tipo: 'serie',
        total: 10,
        unidade: 'episodios',
        status: 'concluido',
      }),
      makeEntry({
        jornadaId: 'j-4',
        itemId: 'i-4',
        tipo: 'jogo',
        total: 35,
        unidade: 'horas',
        status: 'concluido',
      }),
      makeEntry({
        jornadaId: 'j-5',
        itemId: 'i-5',
        tipo: 'livro',
        total: 900,
        unidade: 'paginas',
        status: 'desistido',
      }),
    ];

    const stats = computePeriodVolumeStats(entries);
    expect(stats.totalPagesRead).toBe(420);
    expect(stats.totalMovieMinutes).toBe(155);
    expect(stats.totalEpisodes).toBe(10);
    expect(stats.totalGameHours).toBe(35);
    expect(stats.highlights.map((h) => h.id)).toEqual([
      'pages',
      'movie_time',
      'episodes',
      'game_hours',
    ]);
  });

  it('respeita fimPrecisao (exclui desconhecida, não atribui ano a janeiro), virada dez->jan e 29/02', () => {
    const nowJan2027 = new Date(2027, 0, 15, 12, 0, 0);
    const entries: LibraryEntry[] = [
      // Concluído em 2027-01-05 (dia) -> entra em Jan 2027 e Ano 2027
      makeEntry({
        jornadaId: 'j-jan',
        itemId: 'i-jan',
        tipo: 'filme',
        titulo: 'Duna: Parte Dois',
        criadorTexto: 'Denis Villeneuve',
        duracaoMinutos: 166,
        unidade: 'visto',
        nota: 5,
        fim: '2027-01-05',
        fimPrecisao: 'dia',
      }),
      // Precisão 'ano' em 2027 -> entra no Rewind Anual 2027, mas NÃO no Mensal Jan 2027
      makeEntry({
        jornadaId: 'j-ano',
        itemId: 'i-ano',
        tipo: 'livro',
        titulo: 'Torto Arado',
        total: 264,
        unidade: 'paginas',
        nota: 4.5,
        fim: '2027-01-01',
        fimPrecisao: 'ano',
      }),
      // Dezembro de 2026 -> entra no mês anterior (offset -1), mas não em Jan 2027
      makeEntry({
        jornadaId: 'j-dez',
        itemId: 'i-dez',
        tipo: 'livro',
        titulo: 'O Hobbit',
        total: 310,
        unidade: 'paginas',
        nota: 4,
        fim: '2026-12-31',
        fimPrecisao: 'dia',
      }),
      // Sem data conhecida -> nunca entra em mensal nem anual
      makeEntry({
        jornadaId: 'j-sem-data',
        itemId: 'i-sem-data',
        tipo: 'jogo',
        titulo: 'Hades',
        total: 50,
        unidade: 'horas',
        nota: 5,
        fim: null,
        fimPrecisao: 'desconhecida',
      }),
    ];

    const janRewind = buildRewindData(entries, {
      granularity: 'mes',
      offset: 0,
      now: nowJan2027,
    });
    expect(janRewind.completedCount).toBe(1);
    expect(janRewind.previousCompletedCount).toBe(1); // dez 2026
    expect(janRewind.completedDelta).toBe(0);
    expect(janRewind.topRatedWork?.titulo).toBe('Duna: Parte Dois');
    expect(janRewind.volumeStats.totalMovieMinutes).toBe(166);
    expect(janRewind.volumeStats.totalPagesRead).toBe(0);

    const yearRewind = buildRewindData(entries, {
      granularity: 'ano',
      offset: 0,
      now: nowJan2027,
    });
    expect(yearRewind.completedCount).toBe(2); // j-jan + j-ano (j-sem-data fora)
    expect(yearRewind.volumeStats.totalPagesRead).toBe(264);
    expect(yearRewind.volumeStats.totalMovieMinutes).toBe(166);
    expect(yearRewind.shareText).toContain('Duna: Parte Dois');

    // Ano bissexto (29/02/2024)
    const leapRewind = buildRewindData(
      [
        makeEntry({
          jornadaId: 'j-leap',
          itemId: 'i-leap',
          titulo: 'Bissexto',
          fim: '2024-02-29',
          fimPrecisao: 'dia',
        }),
      ],
      {
        granularity: 'mes',
        offset: 0,
        now: new Date(2024, 1, 29, 12, 0, 0),
      }
    );
    expect(leapRewind.completedCount).toBe(1);
  });
});

describe('RewindModal — navegação sequencial acessível e compartilhamento', () => {
  it('navega pelos slides do Rewind e fecha ao concluir', async () => {
    const onClose = jest.fn();
    const data = buildRewindData(
      [
        makeEntry({
          jornadaId: 'j-1',
          itemId: 'i-1',
          tipo: 'livro',
          titulo: 'Duna',
          total: 680,
          unidade: 'paginas',
          nota: 5,
          fim: '2027-01-10',
          fimPrecisao: 'dia',
        }),
      ],
      {
        granularity: 'mes',
        offset: 0,
        now: new Date(2027, 0, 15, 12, 0, 0),
      }
    );

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <RewindModal visible data={data} onClose={onClose} />
      </ThemeProvider>
    );

    expect(getByTestId('rewind-slide-intro')).toBeTruthy();
    expect(getByTestId('rewind-completed-count').props.children).toBe(1);

    // Avança até o último slide (outro)
    for (let i = 1; i < data.slides.length; i += 1) {
      await fireEvent.press(getByTestId('rewind-next-button'));
    }

    await waitFor(() => {
      expect(getByTestId('rewind-slide-outro')).toBeTruthy();
    });

    // Volta 1 slide e depois avança e conclui
    await fireEvent.press(getByTestId('rewind-prev-button'));
    await fireEvent.press(getByTestId('rewind-next-button'));
    await fireEvent.press(getByTestId('rewind-next-button'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('usa concordância correta de gênero e número no slide top_type (livro singular e séries plural)', async () => {
    const now = new Date(2027, 0, 15, 12, 0, 0);

    // 1 livro concluído -> "Foi 1 livro concluído em ..."
    const singleBookData = buildRewindData(
      [
        makeEntry({
          jornadaId: 'j-book-1',
          itemId: 'i-book-1',
          tipo: 'livro',
          titulo: 'Duna',
          fim: '2027-01-10',
          fimPrecisao: 'dia',
        }),
      ],
      { granularity: 'mes', offset: 0, now }
    );

    const bookModal = await render(
      <ThemeProvider initialPreference="light">
        <RewindModal visible data={singleBookData} onClose={jest.fn()} />
      </ThemeProvider>
    );
    await fireEvent.press(bookModal.getByTestId('rewind-next-button'));
    const bookDesc = bookModal
      .getByTestId('rewind-top-type-description')
      .props.children.join('');
    expect(bookDesc).toContain('Foi 1 livro concluído em');
    await bookModal.unmount();

    // 2 séries concluídas -> "Foram 2 séries concluídas em ..."
    const seriesData = buildRewindData(
      [
        makeEntry({
          jornadaId: 'j-serie-1',
          itemId: 'i-serie-1',
          tipo: 'serie',
          titulo: 'Série A',
          fim: '2027-01-05',
          fimPrecisao: 'dia',
        }),
        makeEntry({
          jornadaId: 'j-serie-2',
          itemId: 'i-serie-2',
          tipo: 'serie',
          titulo: 'Série B',
          fim: '2027-01-11',
          fimPrecisao: 'dia',
        }),
      ],
      { granularity: 'mes', offset: 0, now }
    );

    const seriesModal = await render(
      <ThemeProvider initialPreference="light">
        <RewindModal visible data={seriesData} onClose={jest.fn()} />
      </ThemeProvider>
    );
    await fireEvent.press(seriesModal.getByTestId('rewind-next-button'));
    const seriesDesc = seriesModal
      .getByTestId('rewind-top-type-description')
      .props.children.join('');
    expect(seriesDesc).toContain('Foram 2 séries concluídas em');
    await seriesModal.unmount();

    // 1 série concluída -> "Foi 1 série concluída em ..."
    const singleSeriesData = buildRewindData(
      [
        makeEntry({
          jornadaId: 'j-serie-only',
          itemId: 'i-serie-only',
          tipo: 'serie',
          titulo: 'Série Única',
          fim: '2027-01-08',
          fimPrecisao: 'dia',
        }),
      ],
      { granularity: 'mes', offset: 0, now }
    );
    const singleSeriesModal = await render(
      <ThemeProvider initialPreference="light">
        <RewindModal visible data={singleSeriesData} onClose={jest.fn()} />
      </ThemeProvider>
    );
    await fireEvent.press(singleSeriesModal.getByTestId('rewind-next-button'));
    const singleSeriesDesc = singleSeriesModal
      .getByTestId('rewind-top-type-description')
      .props.children.join('');
    expect(singleSeriesDesc).toContain('Foi 1 série concluída em');
    await singleSeriesModal.unmount();
  });

  it('desempata topType de forma determinística independente da ordem de entrada', () => {
    const now = new Date(2027, 0, 15, 12, 0, 0);
    const book = makeEntry({
      jornadaId: 'j-b',
      itemId: 'i-b',
      tipo: 'livro',
      titulo: 'Livro',
      fim: '2027-01-05',
      fimPrecisao: 'dia',
    });
    const movie = makeEntry({
      jornadaId: 'j-m',
      itemId: 'i-m',
      tipo: 'filme',
      titulo: 'Filme',
      fim: '2027-01-06',
      fimPrecisao: 'dia',
    });

    const orderA = buildRewindData([book, movie], {
      granularity: 'mes',
      offset: 0,
      now,
    });
    const orderB = buildRewindData([movie, book], {
      granularity: 'mes',
      offset: 0,
      now,
    });

    expect(orderA.topType?.tipo).toBe('livro');
    expect(orderB.topType?.tipo).toBe('livro');
    expect(orderA.typeBreakdown).toHaveLength(2);
  });

  it('monta URLs de compartilhamento para WhatsApp, X e Facebook e renderiza botões sociais no slide final', async () => {
    expect(buildWhatsAppShareUrl('Meu Rewind')).toContain(
      'https://wa.me/?text=Meu%20Rewind'
    );
    expect(buildTwitterShareUrl('Meu Rewind')).toContain(
      'https://twitter.com/intent/tweet?text=Meu%20Rewind'
    );
    expect(
      buildFacebookShareUrl('https://trilou.app', 'Meu Rewind')
    ).toContain('facebook.com/sharer/sharer.php');

    const data = buildRewindData(
      [
        makeEntry({
          jornadaId: 'j-share',
          itemId: 'i-share',
          tipo: 'livro',
          titulo: 'Duna',
          total: 680,
          unidade: 'paginas',
          nota: 5,
          fim: '2027-01-10',
          fimPrecisao: 'dia',
        }),
      ],
      {
        granularity: 'mes',
        offset: 0,
        now: new Date(2027, 0, 15, 12, 0, 0),
      }
    );

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <RewindModal visible data={data} username="marina" onClose={jest.fn()} />
      </ThemeProvider>
    );

    expect(getByTestId('rewind-story-canvas')).toBeTruthy();
    await fireEvent.press(getByTestId('rewind-jump-share-button'));

    await waitFor(() => {
      expect(getByTestId('rewind-slide-outro')).toBeTruthy();
    });

    expect(getByTestId('rewind-share-poster')).toBeTruthy();
    expect(getByTestId('rewind-share-instagram')).toBeTruthy();
    expect(getByTestId('rewind-share-whatsapp')).toBeTruthy();
    expect(getByTestId('rewind-share-facebook')).toBeTruthy();
    expect(getByTestId('rewind-share-x')).toBeTruthy();
    expect(getByTestId('rewind-share-download')).toBeTruthy();
    expect(getByTestId('rewind-share-button')).toBeTruthy();
  });

  it('libera toque nas zonas Stories nos slides informativos e desativa botão Pausar sob reducedMotion', async () => {
    const data = buildRewindData(
      [
        makeEntry({
          jornadaId: 'j-rm',
          itemId: 'i-rm',
          tipo: 'livro',
          titulo: 'Fundação',
          fim: '2027-01-08',
          fimPrecisao: 'dia',
        }),
      ],
      {
        granularity: 'mes',
        offset: 0,
        now: new Date(2027, 0, 15, 12, 0, 0),
      }
    );

    // Com movimento normal: corpo usa pointerEvents="none" no intro e "auto" no outro
    const normalModal = await render(
      <ThemeProvider initialPreference="dark">
        <RewindModal visible data={data} onClose={jest.fn()} />
      </ThemeProvider>
    );
    expect(
      normalModal.getByTestId('rewind-slide-body-wrapper').props.pointerEvents
    ).toBe('none');
    expect(normalModal.getByTestId('rewind-pause-button')).toBeTruthy();

    await fireEvent.press(normalModal.getByTestId('rewind-jump-share-button'));
    await waitFor(() => {
      expect(
        normalModal.getByTestId('rewind-slide-body-wrapper').props.pointerEvents
      ).toBe('auto');
    });
    await normalModal.unmount();

    // Com prefers-reduced-motion: auto-avanço/botão Pausar ficam desabilitados
    (useReducedMotion as jest.Mock).mockReturnValueOnce(true);
    const reducedModal = await render(
      <ThemeProvider initialPreference="dark">
        <RewindModal visible data={data} onClose={jest.fn()} />
      </ThemeProvider>
    );
    expect(reducedModal.queryByTestId('rewind-pause-button')).toBeNull();
    await reducedModal.unmount();
  });

  it('abre WhatsApp uma única vez com noopener,noreferrer na web sem duplicar abas', async () => {
    const origOs = Platform.OS;
    const openSpy = jest.fn(() => null);
    const prevWindow = (globalThis as { window?: unknown }).window;

    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    Object.defineProperty(globalThis, 'window', {
      value: {
        location: { origin: 'https://trilou.app' },
        open: openSpy,
      },
      configurable: true,
    });

    try {
      const data = buildRewindData(
        [
          makeEntry({
            jornadaId: 'j-wa',
            itemId: 'i-wa',
            tipo: 'livro',
            titulo: 'Duna',
            fim: '2027-01-10',
            fimPrecisao: 'dia',
          }),
        ],
        {
          granularity: 'mes',
          offset: 0,
          now: new Date(2027, 0, 15, 12, 0, 0),
        }
      );

      const res = await shareRewindToChannel('whatsapp', data, 'marina');
      expect(res.ok).toBe(true);
      expect(openSpy).toHaveBeenCalledTimes(1);
      expect(openSpy).toHaveBeenCalledWith(
        expect.stringContaining('https://wa.me/?text='),
        '_blank',
        'noopener,noreferrer'
      );
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: origOs,
        configurable: true,
      });
      Object.defineProperty(globalThis, 'window', {
        value: prevWindow,
        configurable: true,
      });
    }
  });
});
