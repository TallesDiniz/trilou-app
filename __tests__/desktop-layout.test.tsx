import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import BibliotecaScreen from '@/app/(tabs)/biblioteca';
import InicioScreen from '@/app/(tabs)/index';
import { TrilouSidebar } from '@/components/TrilouSidebar';
import type { TrilouTabBarProps } from '@/components/TrilouTabBar';
import type { LibraryEntry } from '@/lib/library-schemas';
import { NAV_TABS } from '@/lib/navigation';
import { computeResponsiveLayout } from '@/lib/responsive';
import { ThemeProvider } from '@/lib/theme';

let mockViewportWidth = 1280;
jest.mock('@/lib/responsive', () => {
  const actual = jest.requireActual('@/lib/responsive');
  return {
    ...actual,
    useResponsiveLayout: () =>
      actual.computeResponsiveLayout(mockViewportWidth),
  };
});

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    navigate: jest.fn(),
    replace: jest.fn(),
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
    bio: null,
    avatar_preset: null,
    avatar_url: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
};

jest.mock('@/lib/auth', () => ({
  useOptionalAuth: () => mockAuthState,
}));

const mockFetchUserLibrary = jest.fn();
jest.mock('@/lib/library', () => ({
  fetchUserLibrary: (...args: unknown[]) => mockFetchUserLibrary(...args),
  subscribeLibraryChanged: () => () => undefined,
}));

jest.mock('@/lib/social', () => ({
  fetchPendingFollowRequestsCount: jest.fn(async () => ({
    ok: true,
    count: 2,
  })),
  fetchFriendsActivityFeed: jest.fn(async () => ({
    ok: true,
    items: [],
    hasAcceptedFollowings: false,
  })),
  copyOrShareInviteLink: jest.fn(async () => ({ ok: true, mode: 'copied' })),
  toggleReaction: jest.fn(async () => ({ ok: true, nextReaction: 'curtir' })),
  notifyReactionChanged: jest.fn(),
  subscribeReactionChanged: () => () => undefined,
  subscribeSocialChanged: () => () => undefined,
}));

function buildSidebarProps(activeIndex = 0) {
  const navigateToTab = jest.fn();
  const emit = jest.fn(() => ({ defaultPrevented: false }));

  const routes = NAV_TABS.map((tab) => ({
    key: `${tab.name}-key`,
    name: tab.name,
    params: undefined,
  }));

  const descriptors = Object.fromEntries(
    routes.map((route, idx) => [
      route.key,
      {
        route,
        navigation: {},
        options: {
          title: NAV_TABS[idx]?.label,
          tabBarAccessibilityLabel: NAV_TABS[idx]?.accessibilityLabel,
        },
        render: () => null,
      },
    ])
  );

  return {
    props: {
      state: { index: activeIndex, routes },
      descriptors,
      emitter: { emit },
      navigateToTab,
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    } as unknown as TrilouTabBarProps,
    navigateToTab,
    emit,
  };
}

function makeEntry(idx: number): LibraryEntry {
  return {
    jornadaId: `jornada-${idx}`,
    itemId: `item-${idx}`,
    tipo: 'livro',
    titulo: `Obra ${idx}`,
    capaPath: null,
    coverUrl: null,
    total: 200,
    unidade: 'paginas',
    status: 'em_andamento',
    nota: null,
    privado: false,
    inicio: '2026-01-01',
    inicioPrecisao: 'mes',
    fim: null,
    fimPrecisao: 'desconhecida',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    latestProgress: null,
  };
}

describe('Layout Desktop Responsivo (Tarefa 2.1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockViewportWidth = 1280;
    mockFetchUserLibrary.mockResolvedValue({
      ok: true,
      entries: [1, 2, 3, 4, 5].map(makeEntry),
    });
  });

  it('TrilouSidebar exibe 5 abas (CTA âmbar Adicionar), atalho Configurações e chip do usuário', async () => {
    const { props, navigateToTab } = buildSidebarProps(0);
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <TrilouSidebar {...props} />
      </ThemeProvider>
    );

    expect(getByTestId('trilou-sidebar')).toBeTruthy();
    expect(getByTestId('tab-index').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(getByTestId('tab-adicionar-pill').props.className).toContain(
      'bg-brand-amber'
    );

    await fireEvent.press(getByTestId('tab-biblioteca'));
    expect(navigateToTab).toHaveBeenCalledWith('biblioteca-key');

    await fireEvent.press(getByTestId('tab-adicionar'));
    expect(navigateToTab).toHaveBeenCalledWith('adicionar-key');

    await fireEvent.press(getByTestId('sidebar-configuracoes-button'));
    expect(mockPush).toHaveBeenCalledWith('/configuracoes');

    await fireEvent.press(getByTestId('sidebar-profile-chip'));
    expect(navigateToTab).toHaveBeenCalledWith('perfil-key');
  });

  it('Biblioteca usa 4 colunas no desktop (1280px) e 3 colunas no tablet (800px)', async () => {
    const desktopView = await render(
      <ThemeProvider initialPreference="dark">
        <BibliotecaScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(desktopView.getByTestId('library-grid')).toBeTruthy();
    });
    expect(
      desktopView.getByTestId('library-grid').props.accessibilityLabel
    ).toBe('Biblioteca com 4 colunas');
    expect(desktopView.getByTestId('library-grid-row-0')).toBeTruthy();
    expect(desktopView.getByTestId('library-grid-row-1')).toBeTruthy();
    await desktopView.unmount();

    mockViewportWidth = 800;
    expect(computeResponsiveLayout(mockViewportWidth).libraryColumns).toBe(3);

    const tabletView = await render(
      <ThemeProvider initialPreference="light">
        <BibliotecaScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(tabletView.getByTestId('library-grid')).toBeTruthy();
    });
    expect(
      tabletView.getByTestId('library-grid').props.accessibilityLabel
    ).toBe('Biblioteca com 3 colunas');
  });

  it('Início no desktop largo (1280px) exibe abas underline e painel auxiliar direito com badge social', async () => {
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <InicioScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(getByTestId('inicio-list')).toBeTruthy();
    });

    expect(getByTestId('inicio-tabs-underline')).toBeTruthy();
    expect(getByTestId('inicio-desktop-aside')).toBeTruthy();
    expect(getByTestId('inicio-social-badge')).toBeTruthy();

    await fireEvent.press(getByTestId('inicio-social-button'));
    expect(mockPush).toHaveBeenCalledWith('/social');
  });
});
