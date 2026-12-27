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

function buildSampleEntries(): LibraryEntry[] {
  const today = todayIsoDate();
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
    });
    expect(getByTestId('resumo-kpi-concluidos-value').props.children).toBe(1);
    expect(getByTestId('resumo-kpi-desistidos-value').props.children).toBe(1);
    expect(getByTestId('resumo-kpi-nota-media-value').props.children).toBe('4,5');

    // Filtra apenas Concluídos no mural do mês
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

    // Navega para o ano anterior (sem dados) -> estado vazio + botão voltar ao atual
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
});
