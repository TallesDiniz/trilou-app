import React from 'react';
import { render } from '@testing-library/react-native';

import RootLayout from '@/app/_layout';

jest.mock('../global.css', () => ({}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('expo-font', () => ({
  useFonts: jest.fn(() => [true, null]),
}));

let mockSegments: string[] = ['(tabs)'];
let mockAuthStatus: 'unauthenticated' | 'authenticated' = 'unauthenticated';
let mockViewportWidth = 390;

jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  const MockStack = ({ children }: { children?: React.ReactNode }) =>
    React.createElement(View, { testID: 'mock-stack' }, children);
  MockStack.displayName = 'MockStack';
  const MockStackScreen = () => null;
  MockStackScreen.displayName = 'MockStackScreen';
  MockStack.Screen = MockStackScreen;

  return {
    Stack: MockStack,
    router: { replace: jest.fn(), navigate: jest.fn(), push: jest.fn() },
    useSegments: () => mockSegments,
  };
});

jest.mock('@/lib/responsive', () => {
  const actual = jest.requireActual('@/lib/responsive');
  return {
    ...actual,
    useResponsiveLayout: () =>
      actual.computeResponsiveLayout(mockViewportWidth),
  };
});

jest.mock('@/lib/auth', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => ({
    status: mockAuthStatus,
    profile:
      mockAuthStatus === 'authenticated'
        ? {
            id: 'user-1',
            nome: 'Ana Silva',
            username: 'ana_silva',
            tema: 'claro',
          }
        : null,
    needsProfileCompletion: false,
    profileError: null,
    refreshProfile: jest.fn(),
    signOut: jest.fn(),
  }),
  useOptionalAuth: () => ({
    status: mockAuthStatus,
    profile:
      mockAuthStatus === 'authenticated'
        ? {
            id: 'user-1',
            nome: 'Ana Silva',
            username: 'ana_silva',
            tema: 'claro',
          }
        : null,
  }),
}));

jest.mock('@/lib/theme', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
  useTheme: jest.fn(() => ({
    isDark: false,
    setThemePreference: jest.fn(),
    colors: {
      background: '#F7F5F0',
      surface: '#FFFFFF',
      textPrimary: '#14213D',
      textSecondary: '#5F6675',
      border: '#DDD8CE',
      error: '#B42318',
      tabActive: '#14213D',
    },
    brand: { navy: '#14213D', amber: '#F2B53A', wine: '#8E2C48' },
  })),
}));

describe('RootLayout (UX-02 & UX-03)', () => {
  beforeEach(() => {
    mockSegments = ['(tabs)'];
    mockAuthStatus = 'unauthenticated';
    mockViewportWidth = 390;
  });

  it('oculta e desabilita interação/acessibilidade do Stack enquanto redirectTarget está pendente', async () => {
    const { getByTestId, queryByTestId } = await render(<RootLayout />);
    expect(queryByTestId('root-stack-container')).toBeNull();
    const container = getByTestId('root-stack-container', {
      includeHiddenElements: true,
    });

    expect(container.props.pointerEvents).toBe('none');
    expect(container.props['aria-hidden']).toBe(true);
    expect(container.props.accessibilityElementsHidden).toBe(true);
    expect(container.props.importantForAccessibility).toBe(
      'no-hide-descendants'
    );
  });

  it('exibe DesktopStandaloneSidebar em /configuracoes no desktop com item ativo', async () => {
    mockAuthStatus = 'authenticated';
    mockSegments = ['configuracoes'];
    mockViewportWidth = 1280;

    const { getByTestId } = await render(<RootLayout />);
    expect(getByTestId('desktop-standalone-sidebar')).toBeTruthy();
    const settingsBtn = getByTestId('sidebar-configuracoes-button');
    expect(settingsBtn.props['aria-current']).toBe('page');
    expect(settingsBtn.props.accessibilityState).toMatchObject({
      selected: true,
    });
  });

  it('não exibe DesktopStandaloneSidebar em (tabs) nem no mobile', async () => {
    mockAuthStatus = 'authenticated';
    mockSegments = ['(tabs)'];
    mockViewportWidth = 1280;

    const tabsView = await render(<RootLayout />);
    expect(tabsView.queryByTestId('desktop-standalone-sidebar')).toBeNull();
    await tabsView.unmount();

    mockSegments = ['configuracoes'];
    mockViewportWidth = 390;
    const mobileView = await render(<RootLayout />);
    expect(mobileView.queryByTestId('desktop-standalone-sidebar')).toBeNull();
  });
});
