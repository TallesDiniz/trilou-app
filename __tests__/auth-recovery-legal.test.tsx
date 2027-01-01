import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import EsqueciSenhaScreen from '@/app/(auth)/esqueci-senha';
import RedefinirSenhaScreen from '@/app/(auth)/redefinir-senha';
import AuthCallbackScreen from '@/app/auth/callback';
import PrivacidadeScreen from '@/app/privacidade';
import TermosScreen from '@/app/termos';
import {
  forgotPasswordSchema,
  parseOAuthCallbackParams,
  resetPasswordSchema,
  resolveAuthRedirect,
} from '@/lib/auth-schemas';
import { ThemeProvider } from '@/lib/theme';

const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockCanGoBack = true;
let mockSearchParams: Record<string, string | undefined> = {};
const mockRequestPasswordReset = jest.fn();
const mockUpdatePassword = jest.fn();
let mockAuthStatus: 'loading' | 'unauthenticated' | 'authenticated' =
  'unauthenticated';

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  useLocalSearchParams: () => mockSearchParams,
  router: {
    replace: (...args: unknown[]) => mockReplace(...args),
    back: (...args: unknown[]) => mockBack(...args),
    canGoBack: () => mockCanGoBack,
  },
}));

jest.mock('@/lib/auth', () => ({
  useAuth: () => ({
    status: mockAuthStatus,
    needsProfileCompletion: false,
    requestPasswordReset: (...args: unknown[]) =>
      mockRequestPasswordReset(...args),
    updatePassword: (...args: unknown[]) => mockUpdatePassword(...args),
  }),
  useOptionalAuth: () => ({
    status: mockAuthStatus,
  }),
}));

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: () => ({
    auth: {
      exchangeCodeForSession: jest.fn(async () => ({ error: null })),
      getSession: jest.fn(async () => ({ data: { session: { user: { id: 'u1' } } } })),
    },
  }),
}));

describe('Recuperação de senha e rotas legais (Termos / Privacidade)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack = true;
    mockSearchParams = {};
    mockAuthStatus = 'unauthenticated';
    mockRequestPasswordReset.mockResolvedValue({ ok: true });
    mockUpdatePassword.mockResolvedValue({ ok: true });
  });

  it('valida forgotPasswordSchema, resetPasswordSchema, callback type=recovery e resolveAuthRedirect', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'invalido' }).success).toBe(
      false
    );
    expect(
      forgotPasswordSchema.safeParse({ email: 'marina@trilou.app' }).success
    ).toBe(true);

    expect(
      resetPasswordSchema.safeParse({
        password: '123',
        confirmPassword: '123',
      }).success
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        password: 'nova-senha-123',
        confirmPassword: 'outra-senha-123',
      }).success
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        password: 'nova-senha-123',
        confirmPassword: 'nova-senha-123',
      }).success
    ).toBe(true);

    expect(
      parseOAuthCallbackParams({ search: '?code=abc&type=recovery' })
    ).toEqual({
      code: 'abc',
      type: 'recovery',
      error: null,
      errorDescription: null,
    });

    // Rotas legais nunca sofrem redirect (logado ou deslogado)
    expect(
      resolveAuthRedirect({
        status: 'unauthenticated',
        needsProfileCompletion: false,
        inAuthGroup: false,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
        isPublicLegalRoute: true,
      })
    ).toBeNull();

    // Redefinir senha: permitido quando autenticado (sessão de recovery), bloqueado quando deslogado
    expect(
      resolveAuthRedirect({
        status: 'authenticated',
        needsProfileCompletion: false,
        inAuthGroup: true,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
        isResetPasswordRoute: true,
      })
    ).toBeNull();
    expect(
      resolveAuthRedirect({
        status: 'unauthenticated',
        needsProfileCompletion: false,
        inAuthGroup: true,
        isCallbackRoute: false,
        isCompleteProfileRoute: false,
        isResetPasswordRoute: true,
      })
    ).toBe('/(auth)/entrar');
  });

  it('redireciona AuthCallbackScreen com type=recovery para /(auth)/redefinir-senha mesmo quando já autenticado no primeiro render', async () => {
    mockAuthStatus = 'authenticated';
    mockSearchParams = { type: 'recovery', code: 'rec-123' };

    const view = await render(
      <ThemeProvider initialPreference="light">
        <AuthCallbackScreen />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/(auth)/redefinir-senha');
    });
    expect(mockReplace).not.toHaveBeenCalledWith('/(tabs)');
    await view.unmount();
  });

  it('envia solicitação de recuperação de senha em EsqueciSenhaScreen sem vazar existência do e-mail', async () => {
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <EsqueciSenhaScreen />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('forgot-submit-button'));
    expect(getByTestId('forgot-email-error')).toBeTruthy();
    expect(mockRequestPasswordReset).not.toHaveBeenCalled();

    await fireEvent.changeText(
      getByTestId('forgot-email-input'),
      'marina@trilou.app'
    );
    await fireEvent.press(getByTestId('forgot-submit-button'));

    await waitFor(() => {
      expect(mockRequestPasswordReset).toHaveBeenCalledWith('marina@trilou.app');
      expect(getByTestId('forgot-success-state')).toBeTruthy();
    });
  });

  it('atualiza senha em RedefinirSenhaScreen e navega para /(tabs)', async () => {
    const { getByTestId } = await render(
      <ThemeProvider initialPreference="dark">
        <RedefinirSenhaScreen />
      </ThemeProvider>
    );

    await fireEvent.changeText(
      getByTestId('reset-password-input'),
      'senha-segura-123'
    );
    await fireEvent.changeText(
      getByTestId('reset-confirm-password-input'),
      'diferente-123'
    );
    await fireEvent.press(getByTestId('reset-submit-button'));
    expect(getByTestId('reset-confirm-password-error')).toBeTruthy();
    expect(mockUpdatePassword).not.toHaveBeenCalled();

    await fireEvent.changeText(
      getByTestId('reset-confirm-password-input'),
      'senha-segura-123'
    );
    await fireEvent.press(getByTestId('reset-submit-button'));

    await waitFor(() => {
      expect(mockUpdatePassword).toHaveBeenCalledWith('senha-segura-123');
      expect(getByTestId('reset-success-state')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('reset-continue-button'));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
  });

  it('renderiza Termos de Uso e Política de Privacidade e respeita fallback do botão voltar', async () => {
    const termosView = await render(
      <ThemeProvider initialPreference="light">
        <TermosScreen />
      </ThemeProvider>
    );
    expect(termosView.getByTestId('termos-content')).toBeTruthy();
    await fireEvent.press(termosView.getByTestId('termos-back-button'));
    expect(mockBack).toHaveBeenCalledTimes(1);
    await termosView.unmount();

    mockCanGoBack = false;
    mockAuthStatus = 'authenticated';
    const privView = await render(
      <ThemeProvider initialPreference="dark">
        <PrivacidadeScreen />
      </ThemeProvider>
    );
    expect(privView.getByTestId('privacidade-content')).toBeTruthy();
    await fireEvent.press(privView.getByTestId('privacidade-back-button'));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
    await privView.unmount();
  });
});
