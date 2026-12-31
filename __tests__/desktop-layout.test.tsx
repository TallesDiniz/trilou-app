import React from 'react';
import { fireEvent, render, waitFor, within } from '@testing-library/react-native';

import TabsLayout from '@/app/(tabs)/_layout';
import AdicionarScreen from '@/app/(tabs)/adicionar';
import BibliotecaScreen from '@/app/(tabs)/biblioteca';
import InicioScreen from '@/app/(tabs)/index';
import ResumoScreen from '@/app/(tabs)/resumo';
import { TrilouSidebar } from '@/components/TrilouSidebar';
import type { TrilouTabBarProps } from '@/components/TrilouTabBar';
import { formatTodayIsoDate } from '@/lib/journey-schemas';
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
const mockTabsScreenOptions: { tabBarPosition?: string }[] = [];
const mockRenderedTabBars: unknown[] = [];

jest.mock('expo-router', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { NAV_TABS: navTabs } = jest.requireActual<
    typeof import('@/lib/navigation')
  >('@/lib/navigation');
  const TabsMock = ({
    tabBar,
    screenOptions,
    children,
  }: {
    tabBar?: (props: TrilouTabBarProps) => React.ReactNode;
    screenOptions?: { tabBarPosition?: string };
    children?: React.ReactNode;
  }) => {
    mockTabsScreenOptions.push(screenOptions ?? {});
    const routes = navTabs.map((t) => ({
      key: `${t.name}-key`,
      name: t.name,
      params: undefined,
    }));
    const descriptors = Object.fromEntries(
      routes.map((r, i) => [
        r.key,
        {
          route: r,
          navigation: {},
          options: {
            title: navTabs[i]?.label,
            tabBarAccessibilityLabel: navTabs[i]?.accessibilityLabel,
          },
          render: () => null,
        },
      ])
    );
    const fakeProps = {
      state: { index: 0, routes },
      descriptors,
      emitter: { emit: jest.fn(() => ({ defaultPrevented: false })) },
      navigateToTab: jest.fn(),
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
    } as unknown as TrilouTabBarProps;
    const bar = tabBar ? tabBar(fakeProps) : null;
    mockRenderedTabBars.push(bar);
    return ReactActual.createElement(
      ReactActual.Fragment,
      null,
      bar,
      children
    );
  };
  TabsMock.displayName = 'MockTabs';
  function MockTabsScreen() {
    return null;
  }
  MockTabsScreen.displayName = 'MockTabsScreen';
  TabsMock.Screen = MockTabsScreen;

  return {
    Tabs: TabsMock,
    router: {
      push: (...args: unknown[]) => mockPush(...args),
      navigate: jest.fn(),
      replace: jest.fn(),
    },
  };
});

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

function makeEntry(
  idx: number,
  overrides: Partial<LibraryEntry> = {}
): LibraryEntry {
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
    ...overrides,
  };
}

describe('Layout Desktop Responsivo (Tarefa 2.1)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTabsScreenOptions.length = 0;
    mockRenderedTabBars.length = 0;
    mockViewportWidth = 1280;
    mockFetchUserLibrary.mockResolvedValue({
      ok: true,
      entries: [1, 2, 3, 4, 5].map((i) => makeEntry(i)),
    });
  });

  it('TrilouSidebar isola apenas 5 abas no tablist ARIA e mantém Configurações/marca/perfil fora', async () => {
    const { props, navigateToTab } = buildSidebarProps(0);
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <TrilouSidebar {...props} />
      </ThemeProvider>
    );

    const sidebar = getByTestId('trilou-sidebar');
    expect(sidebar.props.accessibilityRole).toBeUndefined();

    const tablist = getByTestId('sidebar-tablist');
    expect(tablist.props.accessibilityRole).toBe('tablist');
    const tablistQueries = within(tablist);
    expect(tablistQueries.getByTestId('tab-index')).toBeTruthy();
    expect(tablistQueries.getByTestId('tab-biblioteca')).toBeTruthy();
    expect(tablistQueries.getByTestId('tab-adicionar')).toBeTruthy();
    expect(tablistQueries.getByTestId('tab-resumo')).toBeTruthy();
    expect(tablistQueries.getByTestId('tab-perfil')).toBeTruthy();

    // Botões auxiliares fora do tablist
    expect(tablistQueries.queryByTestId('sidebar-brand-button')).toBeNull();
    expect(
      tablistQueries.queryByTestId('sidebar-configuracoes-button')
    ).toBeNull();
    expect(tablistQueries.queryByTestId('sidebar-profile-chip')).toBeNull();

    const configBtn = getByTestId('sidebar-configuracoes-button');
    expect(configBtn.props.accessibilityState?.selected).toBeUndefined();

    expect(getByTestId('tab-adicionar-pill').props.className).toContain(
      'bg-brand-amber'
    );

    await fireEvent.press(getByTestId('tab-biblioteca'));
    expect(navigateToTab).toHaveBeenCalledWith('biblioteca-key');

    await fireEvent.press(getByTestId('tab-adicionar'));
    expect(navigateToTab).toHaveBeenCalledWith('adicionar-key');

    await fireEvent.press(configBtn);
    expect(mockPush).toHaveBeenCalledWith('/configuracoes');

    await fireEvent.press(getByTestId('sidebar-profile-chip'));
    expect(navigateToTab).toHaveBeenCalledWith('perfil-key');
  });

  it('TabsLayout alterna entre TrilouSidebar (left >= 1024px) e TrilouTabBar (bottom < 1024px)', async () => {
    mockViewportWidth = 1280;
    const desktopLayout = await render(
      <ThemeProvider initialPreference="light">
        <TabsLayout />
      </ThemeProvider>
    );
    expect(mockTabsScreenOptions[0]?.tabBarPosition).toBe('left');
    expect(desktopLayout.getByTestId('trilou-sidebar')).toBeTruthy();
    expect(desktopLayout.queryByTestId('trilou-tab-bar')).toBeNull();
    await desktopLayout.unmount();

    mockViewportWidth = 390;
    const mobileLayout = await render(
      <ThemeProvider initialPreference="light">
        <TabsLayout />
      </ThemeProvider>
    );
    expect(mockTabsScreenOptions[1]?.tabBarPosition).toBe('bottom');
    expect(mobileLayout.getByTestId('trilou-tab-bar')).toBeTruthy();
    expect(mobileLayout.queryByTestId('trilou-sidebar')).toBeNull();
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

  it('Início adapta layout entre wide desktop (1280px), desktop (1024px) e mobile (390px)', async () => {
    // Wide desktop (1280px): abas underline + painel direito + badge social no aside
    const wideView = await render(
      <ThemeProvider initialPreference="light">
        <InicioScreen />
      </ThemeProvider>
    );
    await waitFor(() => {
      expect(wideView.getByTestId('inicio-list')).toBeTruthy();
    });
    expect(wideView.getByTestId('inicio-tabs-underline')).toBeTruthy();
    expect(wideView.getByTestId('inicio-desktop-aside')).toBeTruthy();
    expect(wideView.getByTestId('inicio-social-badge')).toBeTruthy();
    await fireEvent.press(wideView.getByTestId('inicio-social-button'));
    expect(mockPush).toHaveBeenCalledWith('/social');
    await wideView.unmount();

    // Desktop padrão (1024px): abas underline SEM painel direito, botão social no header
    mockViewportWidth = 1024;
    const desktopView = await render(
      <ThemeProvider initialPreference="light">
        <InicioScreen />
      </ThemeProvider>
    );
    await waitFor(() => {
      expect(desktopView.getByTestId('inicio-list')).toBeTruthy();
    });
    expect(desktopView.getByTestId('inicio-tabs-underline')).toBeTruthy();
    expect(desktopView.queryByTestId('inicio-desktop-aside')).toBeNull();
    expect(desktopView.getByTestId('inicio-social-button')).toBeTruthy();
    await desktopView.unmount();

    // Mobile (390px): controle segmentado pílula, sem abas underline nem aside
    mockViewportWidth = 390;
    const mobileView = await render(
      <ThemeProvider initialPreference="light">
        <InicioScreen />
      </ThemeProvider>
    );
    await waitFor(() => {
      expect(mobileView.getByTestId('inicio-list')).toBeTruthy();
    });
    expect(mobileView.queryByTestId('inicio-tabs-underline')).toBeNull();
    expect(mobileView.queryByTestId('inicio-desktop-aside')).toBeNull();
  });

  it('Resumo exibe 4 colunas no desktop (1280px) e 3 colunas no mobile (390px)', async () => {
    const todayIso = formatTodayIsoDate();
    mockFetchUserLibrary.mockResolvedValue({
      ok: true,
      entries: [1, 2, 3, 4, 5].map((i) =>
        makeEntry(i, {
          status: 'concluido',
          nota: 4,
          fim: todayIso,
          fimPrecisao: 'dia',
        })
      ),
    });

    mockViewportWidth = 1280;
    const desktopResumo = await render(
      <ThemeProvider initialPreference="light">
        <ResumoScreen />
      </ThemeProvider>
    );
    await waitFor(() => {
      expect(desktopResumo.getByTestId('resumo-covers-grid')).toBeTruthy();
    });
    // 5 itens em 4 colunas = 2 linhas (4 + 1)
    expect(
      desktopResumo.getByTestId('resumo-covers-grid').props.children
    ).toHaveLength(2);
    expect(
      desktopResumo.getByTestId('resumo-covers-grid').props.children[0].props
        .children
    ).toHaveLength(4);
    await desktopResumo.unmount();

    mockViewportWidth = 390;
    const mobileResumo = await render(
      <ThemeProvider initialPreference="light">
        <ResumoScreen />
      </ThemeProvider>
    );
    await waitFor(() => {
      expect(mobileResumo.getByTestId('resumo-covers-grid')).toBeTruthy();
    });
    // 5 itens em 3 colunas = 2 linhas de 3 células
    expect(
      mobileResumo.getByTestId('resumo-covers-grid').props.children[0].props
        .children
    ).toHaveLength(3);
  });

  it('Adicionar exibe coluna lateral de capa em desktop largo (1280px) e coluna única em 1024px e 390px', async () => {
    mockViewportWidth = 1280;
    const wideView = await render(
      <ThemeProvider initialPreference="light">
        <AdicionarScreen />
      </ThemeProvider>
    );
    expect(wideView.getByTestId('add-desktop-cover-column')).toBeTruthy();
    await wideView.unmount();

    mockViewportWidth = 1024;
    const compactDesktopView = await render(
      <ThemeProvider initialPreference="light">
        <AdicionarScreen />
      </ThemeProvider>
    );
    expect(
      compactDesktopView.queryByTestId('add-desktop-cover-column')
    ).toBeNull();
    expect(compactDesktopView.getByTestId('add-cover-button')).toBeTruthy();
    await compactDesktopView.unmount();

    mockViewportWidth = 390;
    const mobileView = await render(
      <ThemeProvider initialPreference="light">
        <AdicionarScreen />
      </ThemeProvider>
    );
    expect(mobileView.queryByTestId('add-desktop-cover-column')).toBeNull();
    expect(mobileView.getByTestId('add-cover-button')).toBeTruthy();
  });
});
