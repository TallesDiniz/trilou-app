import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import { TrilouTabBar, type TrilouTabBarProps } from '@/components/TrilouTabBar';
import { NAV_TABS } from '@/lib/navigation';
import { ThemeProvider } from '@/lib/theme';

function buildTabBarProps(activeIndex = 0) {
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

  const props = {
    state: {
      index: activeIndex,
      routes,
    },
    descriptors,
    emitter: { emit },
    navigateToTab,
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
  } as unknown as TrilouTabBarProps;

  return { props, navigateToTab, emit };
}

describe('Navegação principal com 5 abas (TrilouTabBar)', () => {
  it('configura exatamente as 5 abas na ordem definida em docs/telas.md', () => {
    expect(NAV_TABS.map((t) => t.label)).toEqual([
      'Início',
      'Biblioteca',
      'Adicionar',
      'Resumo',
      'Perfil',
    ]);
    expect(NAV_TABS[2]).toMatchObject({
      name: 'adicionar',
      featured: true,
      iconName: 'Plus',
      accessibilityLabel: 'Adicionar item',
    });
  });

  it('renderiza as 5 abas, estado selecionado de acessibilidade e navega ao tocar', async () => {
    const { props, navigateToTab, emit } = buildTabBarProps(0);
    const { getByTestId, getByLabelText, getByText } = await render(
      <ThemeProvider initialPreference="light">
        <TrilouTabBar {...props} />
      </ThemeProvider>
    );

    expect(getByText('Início')).toBeTruthy();
    expect(getByText('Biblioteca')).toBeTruthy();
    expect(getByLabelText('Adicionar item')).toBeTruthy();
    expect(getByText('Resumo')).toBeTruthy();
    expect(getByText('Perfil')).toBeTruthy();

    expect(getByTestId('tab-index').props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(getByTestId('tab-biblioteca').props.accessibilityState).toMatchObject({
      selected: false,
    });
    expect(getByTestId('tab-adicionar').props.accessibilityState).toMatchObject({
      selected: false,
    });

    await fireEvent.press(getByTestId('tab-biblioteca'));
    expect(emit).toHaveBeenCalledWith({
      type: 'tabPress',
      target: 'biblioteca-key',
      canPreventDefault: true,
    });
    expect(navigateToTab).toHaveBeenCalledWith('biblioteca-key');

    await fireEvent.press(getByTestId('tab-adicionar'));
    expect(navigateToTab).toHaveBeenCalledWith('adicionar-key');

    await fireEvent.press(getByTestId('tab-perfil'));
    expect(navigateToTab).toHaveBeenCalledWith('perfil-key');
  });

  it('destaca a borda da aba Adicionar focada com border-text-primary para manter contraste no tema escuro', async () => {
    const { props } = buildTabBarProps(2);
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <TrilouTabBar {...props} />
      </ThemeProvider>
    );

    expect(getByTestId('tab-adicionar').props.accessibilityState).toMatchObject({
      selected: true,
    });
    const pillClassName = String(getByTestId('tab-adicionar-pill').props.className ?? '');
    expect(pillClassName).toContain('bg-brand-amber');
    expect(pillClassName).toContain('border-text-primary');
    expect(pillClassName).not.toContain('border-tab-active');
  });
});
