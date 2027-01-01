import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import ResumoScreen from '@/app/(tabs)/resumo';
import type { LibraryEntry } from '@/lib/library-schemas';
import { ThemeProvider } from '@/lib/theme';

const mockPush = jest.fn();
const mockNavigate = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    navigate: (...args: unknown[]) => mockNavigate(...args),
  },
}));

const mockAuthState = {
  status: 'authenticated' as const,
  user: { id: 'user-1', email: 'camila@trilou.app' },
  profile: {
    id: 'user-1',
    nome: 'Camila Rocha',
    username: 'camilarocha',
    publico: false,
    tema: 'claro',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  refreshProfile: jest.fn(async () => undefined),
  signOut: jest.fn(async () => undefined),
};

jest.mock('@/lib/auth', () => ({
  useOptionalAuth: () => mockAuthState,
}));

const mockFetchUserLibrary = jest.fn();
jest.mock('@/lib/library', () => ({
  fetchUserLibrary: (...args: unknown[]) => mockFetchUserLibrary(...args),
  subscribeLibraryChanged: () => () => undefined,
}));

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isoDateForMonthOffset(monthOffset: number, day = 15): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthOffset, day);
  const y = target.getFullYear();
  const m = String(target.getMonth() + 1).padStart(2, '0');
  const d = String(target.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildSampleEntries(): LibraryEntry[] {
  const today = todayIsoDate();
  const prevMonthDate = isoDateForMonthOffset(-1, 15);
  return [
    {
      jornadaId: '11111111-1111-1111-1111-111111111111',
      itemId: 'a1',
      tipo: 'serie',
      titulo: 'Ruptura',
      capaPath: null,
      coverUrl: null,
      total: 10,
      unidade: 'episodios',
      status: 'concluido',
      nota: 5,
      privado: false,
      inicio: null,
      inicioPrecisao: 'desconhecida',
      fim: today,
      fimPrecisao: 'dia',
      createdAt: `${today}T12:00:00Z`,
      updatedAt: `${today}T12:00:00Z`,
      latestProgress: null,
    },
    {
      jornadaId: '22222222-2222-2222-2222-222222222222',
      itemId: 'a2',
      tipo: 'livro',
      titulo: 'Grande Sertão',
      capaPath: null,
      coverUrl: null,
      total: 600,
      unidade: 'paginas',
      status: 'desistido',
      nota: 4,
      privado: false,
      inicio: null,
      inicioPrecisao: 'desconhecida',
      fim: today,
      fimPrecisao: 'dia',
      createdAt: `${today}T12:00:00Z`,
      updatedAt: `${today}T12:00:00Z`,
      latestProgress: null,
    },
    {
      jornadaId: '33333333-3333-3333-3333-333333333333',
      itemId: 'a3',
      tipo: 'filme',
      titulo: 'Ainda Estou Aqui',
      capaPath: null,
      coverUrl: null,
      total: null,
      unidade: 'visto',
      status: 'concluido',
      nota: 4.5,
      privado: false,
      inicio: null,
      inicioPrecisao: 'desconhecida',
      fim: prevMonthDate,
      fimPrecisao: 'dia',
      createdAt: `${prevMonthDate}T12:00:00Z`,
      updatedAt: `${prevMonthDate}T12:00:00Z`,
      latestProgress: null,
    },
  ];
}

describe('Tela Resumo — Semana, Mês, Ano, capas, notas e estados', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exibe KPIs, mural de capas, filtra concluídos/desistidos, alterna Semana/Mês/Ano e abre detalhe', async () => {
    mockFetchUserLibrary.mockResolvedValueOnce({
      ok: true,
      entries: buildSampleEntries(),
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ResumoScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('resumo-metrics-grid')).toBeTruthy();
    });

    expect(mockFetchUserLibrary).toHaveBeenCalledWith('user-1', {
      statuses: ['concluido', 'desistido'],
      includeProgress: false,
    });
    expect(getByTestId('resumo-kpi-concluidos-value').props.children).toBe(1);
    expect(getByTestId('resumo-kpi-desistidos-value').props.children).toBe(1);
    expect(getByTestId('resumo-kpi-nota-media-value').props.children).toBe('4,5');

    // Filtra apenas Desistidos no mês atual e navega para o mês anterior (onde há só 1 Concluído):
    // o filtro deve resetar para Todos para não esconder a capa do mês anterior!
    await fireEvent.press(getByTestId('resumo-filter-desistido'));
    expect(
      getByTestId('resumo-cover-card-22222222-2222-2222-2222-222222222222')
    ).toBeTruthy();
    expect(
      queryByTestId('resumo-cover-card-11111111-1111-1111-1111-111111111111')
    ).toBeNull();

    await fireEvent.press(getByTestId('resumo-prev-period'));
    expect(queryByTestId('resumo-filter-desistido')).toBeNull();
    expect(
      getByTestId('resumo-cover-card-33333333-3333-3333-3333-333333333333')
    ).toBeTruthy();

    // Volta para o mês atual e testa filtro Concluídos + toque na capa
    await fireEvent.press(getByTestId('resumo-reset-current'));
    await fireEvent.press(getByTestId('resumo-filter-concluido'));
    expect(
      getByTestId('resumo-cover-card-11111111-1111-1111-1111-111111111111')
    ).toBeTruthy();
    expect(
      queryByTestId('resumo-cover-card-22222222-2222-2222-2222-222222222222')
    ).toBeNull();

    // Toca na capa para abrir /jornada/[id]
    await fireEvent.press(
      getByTestId('resumo-cover-card-11111111-1111-1111-1111-111111111111')
    );
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/jornada/[id]',
      params: { id: '11111111-1111-1111-1111-111111111111' },
    });

    // Alterna para Semana (segunda a domingo)
    await fireEvent.press(getByTestId('resumo-tab-semana'));
    expect(getByTestId('resumo-period-subtitle').props.children).toBe(
      'Segunda a domingo'
    );
    expect(getByTestId('resumo-week-concluidos')).toBeTruthy();
    expect(getByTestId('resumo-week-desistidos')).toBeTruthy();

    // Alterna para Ano (gráfico mensal e distribuição de notas)
    await fireEvent.press(getByTestId('resumo-tab-ano'));
    expect(getByTestId('resumo-annual-card')).toBeTruthy();
    expect(getByTestId('resumo-monthly-chart')).toBeTruthy();
    expect(getByTestId('resumo-rating-distribution')).toBeTruthy();

    // Navega para um ano sem dados (2 anos atrás cobre também janeiro, quando o mês anterior cai no ano passado)
    await fireEvent.press(getByTestId('resumo-prev-period'));
    await fireEvent.press(getByTestId('resumo-prev-period'));
    expect(getByTestId('resumo-empty-state')).toBeTruthy();
    expect(getByTestId('resumo-reset-current')).toBeTruthy();

    await fireEvent.press(getByTestId('resumo-reset-current'));
    expect(getByTestId('resumo-annual-card')).toBeTruthy();
  });

  it('trata estado erro com Tentar novamente e exibe estado vazio quando não há encerrados', async () => {
    mockFetchUserLibrary
      .mockResolvedValueOnce({
        ok: false,
        entries: [],
        error: 'Sem conexão.',
      })
      .mockResolvedValueOnce({
        ok: true,
        entries: [],
      });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ResumoScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('resumo-error-state')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('resumo-retry-button'));
    await waitFor(() => {
      expect(getByTestId('resumo-empty-state')).toBeTruthy();
    });
  });

  it('exibe nota explicativa no gráfico anual quando todos os itens têm apenas precisão de ano e inclui botão Biblioteca no aviso sem data', async () => {
    const currentYear = new Date().getFullYear();
    mockFetchUserLibrary.mockResolvedValueOnce({
      ok: true,
      entries: [
        {
          jornadaId: '44444444-4444-4444-4444-444444444444',
          itemId: 'a4',
          tipo: 'curso',
          titulo: 'Curso Anual',
          capaPath: null,
          coverUrl: null,
          total: 10,
          unidade: 'modulos',
          status: 'concluido',
          nota: 5,
          privado: false,
          inicio: null,
          inicioPrecisao: 'desconhecida',
          fim: `${currentYear}-01-01`,
          fimPrecisao: 'ano',
          createdAt: `${currentYear}-01-01T12:00:00Z`,
          updatedAt: `${currentYear}-01-01T12:00:00Z`,
          latestProgress: null,
        },
        {
          jornadaId: '55555555-5555-5555-5555-555555555555',
          itemId: 'a5',
          tipo: 'livro',
          titulo: 'Livro Sem Data',
          capaPath: null,
          coverUrl: null,
          total: 200,
          unidade: 'paginas',
          status: 'concluido',
          nota: null,
          privado: false,
          inicio: null,
          inicioPrecisao: 'desconhecida',
          fim: null,
          fimPrecisao: 'desconhecida',
          createdAt: `${currentYear}-01-01T12:00:00Z`,
          updatedAt: `${currentYear}-01-01T12:00:00Z`,
          latestProgress: null,
        },
      ],
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <ResumoScreen />
      </ThemeProvider>
    );

    // No Mês atual não há itens com data de dia/mês -> estado vazio com aviso sem data + botão Biblioteca
    await waitFor(() => {
      expect(getByTestId('resumo-empty-state')).toBeTruthy();
    });
    expect(getByTestId('resumo-undated-library-button')).toBeTruthy();

    // No Ano atual, o único item tem fimPrecisao='ano' -> mostra nota explicativa das barras mensais
    await fireEvent.press(getByTestId('resumo-tab-ano'));
    expect(getByTestId('resumo-annual-year-only-note')).toBeTruthy();

    // Clicar no mês atual no gráfico anual muda para granularidade Mês (UX-19)
    const currentMonth = new Date().getMonth() + 1;
    await fireEvent.press(getByTestId(`resumo-month-bar-${currentMonth}`));
    expect(getByTestId('resumo-tab-mes').props.accessibilityState).toMatchObject(
      { selected: true }
    );
  });
});
