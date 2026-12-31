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
    router: { replace: jest.fn() },
    useSegments: jest.fn(() => ['(tabs)']),
  };
});

jest.mock('@/lib/auth', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: jest.fn(() => ({
    status: 'unauthenticated',
    profile: null,
    needsProfileCompletion: false,
    profileError: null,
    refreshProfile: jest.fn(),
    signOut: jest.fn(),
  })),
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

describe('RootLayout (UX-02)', () => {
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
});
