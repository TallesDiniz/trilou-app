import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import AuthCallbackScreen from '@/app/auth/callback';
import { AuthProvider, useAuth, type AuthActionResult } from '@/lib/auth';
import { ThemeProvider } from '@/lib/theme';

const mockRouterReplace = jest.fn();
const mockSearchParams: Record<string, string | undefined> = {};

jest.mock('expo-router', () => ({
  router: {
    replace: (...args: unknown[]) => mockRouterReplace(...args),
  },
  useLocalSearchParams: () => mockSearchParams,
}));

type AuthStateCallback = (event: string, session: unknown) => void;

const mockUnsubscribe = jest.fn();
let capturedAuthCallback: AuthStateCallback | null = null;

const mockGetSession = jest.fn();
const mockOnAuthStateChange = jest.fn((cb: AuthStateCallback) => {
  capturedAuthCallback = cb;
  return { data: { subscription: { unsubscribe: mockUnsubscribe } } };
});
const mockSignOut = jest.fn<
  Promise<{ error: { message: string } | null }>,
  [unknown?]
>(async () => ({ error: null }));
const mockUpdateUser = jest.fn();
const mockExchangeCodeForSession = jest.fn();
const mockMaybeSingle = jest.fn();
const mockUpsertSingle = jest.fn();
const mockFrom = jest.fn();

const mockSupabaseClient = {
  auth: {
    getSession: (...args: unknown[]) => mockGetSession(...args),
    onAuthStateChange: (cb: AuthStateCallback) => mockOnAuthStateChange(cb),
    signOut: (...args: unknown[]) => mockSignOut(...args),
    updateUser: (...args: unknown[]) => mockUpdateUser(...args),
    exchangeCodeForSession: (...args: unknown[]) =>
      mockExchangeCodeForSession(...args),
  },
  from: (...args: unknown[]) => mockFrom(...args),
};

jest.mock('@/lib/supabase', () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => mockSupabaseClient,
}));

function buildSession(userId = 'user-google-1') {
  return {
    access_token: 'token-1',
    user: {
      id: userId,
      email: 'google@trilou.app',
      app_metadata: { provider: 'google' },
      user_metadata: { full_name: 'Ana Google' },
    },
  };
}

function buildPerfil(userId = 'user-google-1', username = 'ana_google') {
  return {
    id: userId,
    nome: 'Ana Google',
    username,
    publico: false,
    tema: 'sistema',
    created_at: '2026-12-26T00:00:00Z',
    updated_at: '2026-12-26T00:00:00Z',
  };
}

describe('AuthProvider — integridade de sessão, completeProfile e descarte de corrida', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    capturedAuthCallback = null;
    for (const key of Object.keys(mockSearchParams)) {
      delete mockSearchParams[key];
    }

    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => mockMaybeSingle(),
        }),
      }),
      upsert: () => ({
        select: () => ({
          single: () => mockUpsertSingle(),
        }),
      }),
    }));
  });

  it('retorna erro em completeProfile quando supabase.auth.updateUser falha (não prende o usuário sem aviso)', async () => {
    const session = buildSession('user-g1');
    const perfil = buildPerfil('user-g1', 'ana_g1');

    mockGetSession.mockResolvedValue({ data: { session } });
    mockMaybeSingle.mockResolvedValue({ data: perfil, error: null });
    mockUpsertSingle.mockResolvedValue({
      data: { ...perfil, username: 'ana_novo' },
      error: null,
    });
    mockUpdateUser.mockResolvedValue({
      data: { user: null },
      error: { message: 'Failed to fetch' },
    });

    let lastResult: AuthActionResult | null = null;

    function Harness() {
      const { status, needsProfileCompletion, completeProfile } = useAuth();
      return (
        <View>
          <Text testID="status">{status}</Text>
          <Text testID="needs-completion">
            {String(needsProfileCompletion)}
          </Text>
          <Pressable
            testID="run-complete"
            onPress={async () => {
              lastResult = await completeProfile({
                nome: 'Ana Google',
                username: 'ana_novo',
                publico: false,
              });
            }}
          />
        </View>
      );
    }

    const { getByTestId } = await render(
      <AuthProvider>
        <Harness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(getByTestId('status').props.children).toBe('authenticated');
    });
    expect(getByTestId('needs-completion').props.children).toBe('true');

    await fireEvent.press(getByTestId('run-complete'));

    await waitFor(() => {
      expect(lastResult).not.toBeNull();
    });
    expect(lastResult).toEqual({
      ok: false,
      error:
        'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
    });
    expect(getByTestId('needs-completion').props.children).toBe('true');
  });

  it('não chama supabase.from dentro de onAuthStateChange e descarta perfil lento resolvido após signOut', async () => {
    const session = buildSession('user-race');
    mockGetSession.mockResolvedValue({ data: { session: null } });

    let resolveSlowProfile: ((value: unknown) => void) | null = null;
    mockMaybeSingle.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSlowProfile = resolve;
        })
    );

    function Harness() {
      const { status, profile, signOut } = useAuth();
      return (
        <View>
          <Text testID="status">{status}</Text>
          <Text testID="profile-username">{profile?.username ?? 'none'}</Text>
          <Pressable testID="do-signout" onPress={() => void signOut()} />
        </View>
      );
    }

    const { getByTestId } = await render(
      <AuthProvider>
        <Harness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(getByTestId('status').props.children).toBe('unauthenticated');
    });

    // Emite SIGNED_IN e verifica que onAuthStateChange não disparou from() sincronamente dentro do callback
    const fromCountBefore = mockFrom.mock.calls.length;
    await act(async () => {
      capturedAuthCallback?.('SIGNED_IN', session);
    });
    // O efeito de perfil executa após o commit de sessão (fora do callback onAuthStateChange)
    expect(mockFrom.mock.calls.length).toBe(fromCountBefore + 1);
    expect(getByTestId('status').props.children).toBe('loading');

    // Usuário clica em Sair antes da resposta lenta de perfis retornar
    await fireEvent.press(getByTestId('do-signout'));
    await waitFor(() => {
      expect(getByTestId('status').props.children).toBe('unauthenticated');
    });

    // Resposta obsoleta chega depois do signOut e precisa ser descartada
    await act(async () => {
      resolveSlowProfile?.({
        data: buildPerfil('user-race', 'stale_user'),
        error: null,
      });
    });

    expect(getByTestId('status').props.children).toBe('unauthenticated');
    expect(getByTestId('profile-username').props.children).toBe('none');
  });

  it('exibe erro em pt-BR no AuthCallbackScreen quando o OAuth retorna erro no fragmento #hash', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null } });

    const originalOS = Platform.OS;
    const originalWindow = globalThis.window;

    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    Object.defineProperty(globalThis, 'window', {
      value: {
        location: {
          search: '',
          hash: '#error=access_denied&error_description=User+denied',
          origin: 'http://localhost:8081',
        },
      },
      configurable: true,
    });

    try {
      const { getByText } = await render(
        <ThemeProvider initialPreference="light">
          <AuthProvider>
            <AuthCallbackScreen />
          </AuthProvider>
        </ThemeProvider>
      );

      await waitFor(() => {
        expect(
          getByText(
            'Login com Google cancelado ou não autorizado. Tente novamente.'
          )
        ).toBeTruthy();
      });
      expect(mockRouterReplace).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: originalOS,
        configurable: true,
      });
      Object.defineProperty(globalThis, 'window', {
        value: originalWindow,
        configurable: true,
      });
    }
  });

  it('usa scope local em signOut({ localOnly: true }) e faz fallback local quando signOut global falha', async () => {
    const session = buildSession('user-so');
    const perfil = buildPerfil('user-so', 'ana_so');

    mockGetSession.mockResolvedValue({ data: { session } });
    mockMaybeSingle.mockResolvedValue({ data: perfil, error: null });

    function Harness() {
      const { status, signOut } = useAuth();
      return (
        <View>
          <Text testID="so-status">{status}</Text>
          <Pressable
            testID="btn-local-signout"
            onPress={() => void signOut({ localOnly: true })}
          />
          <Pressable
            testID="btn-global-signout"
            onPress={() => void signOut()}
          />
        </View>
      );
    }

    const { getByTestId } = await render(
      <AuthProvider>
        <Harness />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(getByTestId('so-status').props.children).toBe('authenticated');
    });

    // 1. Chamada localOnly (ex.: pós-exclusão LGPD) limpa localmente sem depender de logout remoto
    mockSignOut.mockResolvedValueOnce({ error: null });
    await fireEvent.press(getByTestId('btn-local-signout'));
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
      expect(getByTestId('so-status').props.children).toBe('unauthenticated');
    });

    // 2. Falha no logout global faz fallback automático para scope: 'local'
    mockSignOut.mockClear();
    mockSignOut
      .mockResolvedValueOnce({ error: { message: 'Failed to fetch' } })
      .mockResolvedValueOnce({ error: null });
    await fireEvent.press(getByTestId('btn-global-signout'));
    await waitFor(() => {
      expect(mockSignOut).toHaveBeenNthCalledWith(1);
      expect(mockSignOut).toHaveBeenNthCalledWith(2, { scope: 'local' });
    });
  });
});
