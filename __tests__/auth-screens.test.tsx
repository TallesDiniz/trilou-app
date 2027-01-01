import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import CadastrarScreen from '@/app/(auth)/cadastrar';
import CompletarPerfilScreen from '@/app/(auth)/completar-perfil';
import EntrarScreen from '@/app/(auth)/entrar';
import { ThemeProvider } from '@/lib/theme';
import type { AuthContextValue } from '@/lib/auth';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => false);

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  router: {
    replace: (...args: unknown[]) => mockReplace(...args),
    back: (...args: unknown[]) => mockBack(...args),
    canGoBack: () => mockCanGoBack(),
  },
}));

const mockAuth: AuthContextValue = {
  status: 'unauthenticated',
  session: null,
  user: null,
  profile: null,
  profileError: null,
  needsProfileCompletion: false,
  usernameCollision: null,
  signInWithEmail: jest.fn(async () => ({ ok: true })),
  signUpWithEmail: jest.fn(async () => ({ ok: true })),
  signInWithGoogle: jest.fn(async () => ({ ok: true })),
  completeProfile: jest.fn(async () => ({ ok: true })),
  requestPasswordReset: jest.fn(async () => ({ ok: true })),
  updatePassword: jest.fn(async () => ({ ok: true })),
  signOut: jest.fn(async () => undefined),
  refreshProfile: jest.fn(async () => undefined),
};

jest.mock('@/lib/auth', () => ({
  useAuth: () => mockAuth,
  useOptionalAuth: () => mockAuth,
}));

describe('Telas de autenticação — Entrar, Cadastrar e Completar perfil', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(mockAuth, {
      status: 'unauthenticated',
      session: null,
      user: null,
      profile: null,
      profileError: null,
      needsProfileCompletion: false,
      usernameCollision: null,
    });
  });

  it('valida campos com Zod na tela Entrar e exibe erro de credenciais inválidas', async () => {
    (mockAuth.signInWithEmail as jest.Mock).mockResolvedValueOnce({
      ok: false,
      error:
        'E-mail ou senha incorretos. Confira seus dados e tente novamente.',
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <EntrarScreen />
      </ThemeProvider>
    );

    // Envio vazio gera erros inline Zod sem chamar signInWithEmail
    await fireEvent.press(getByTestId('login-submit-button'));
    expect(getByTestId('login-email-error')).toBeTruthy();
    expect(getByTestId('login-password-error')).toBeTruthy();
    expect(mockAuth.signInWithEmail).not.toHaveBeenCalled();

    // Alternar visibilidade da senha
    const passwordInput = getByTestId('login-password-input');
    expect(passwordInput.props.secureTextEntry).toBe(true);
    await fireEvent.press(getByTestId('login-toggle-password'));
    expect(getByTestId('login-password-input').props.secureTextEntry).toBe(
      false
    );

    // Preenche dados válidos e recebe erro do Supabase
    await fireEvent.changeText(
      getByTestId('login-email-input'),
      'leitor@trilou.app'
    );
    await fireEvent.changeText(
      getByTestId('login-password-input'),
      'SenhaIncorreta123'
    );
    await fireEvent.press(getByTestId('login-submit-button'));

    expect(mockAuth.signInWithEmail).toHaveBeenCalledWith({
      email: 'leitor@trilou.app',
      password: 'SenhaIncorreta123',
    });
    expect(queryByTestId('login-email-error')).toBeNull();
    expect(getByTestId('login-error-banner')).toBeTruthy();
  });

  it('aciona login com Google na tela Entrar e exibe feedback quando provedor não está ativo', async () => {
    (mockAuth.signInWithGoogle as jest.Mock).mockResolvedValueOnce({
      ok: false,
      error: 'O login com Google ainda não está habilitado neste ambiente.',
    });

    const { getByTestId, getByText } = await render(
      <ThemeProvider initialPreference="light">
        <EntrarScreen />
      </ThemeProvider>
    );

    await fireEvent.press(getByTestId('login-google-button'));
    expect(mockAuth.signInWithGoogle).toHaveBeenCalledTimes(1);
    expect(
      getByText('O login com Google ainda não está habilitado neste ambiente.')
    ).toBeTruthy();
  });

  it('mantém perfil privado selecionado por padrão no cadastro, permite mudar para público e exibe confirmação de e-mail', async () => {
    (mockAuth.signUpWithEmail as jest.Mock).mockResolvedValueOnce({
      ok: true,
      requiresEmailConfirmation: true,
    });

    const { getByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <CadastrarScreen />
      </ThemeProvider>
    );

    expect(
      getByTestId('privacy-option-private').props.accessibilityState
    ).toMatchObject({ checked: true });
    expect(
      getByTestId('privacy-option-public').props.accessibilityState
    ).toMatchObject({ checked: false });

    // Alterna para Perfil público
    await fireEvent.press(getByTestId('privacy-option-public'));
    expect(
      getByTestId('privacy-option-public').props.accessibilityState
    ).toMatchObject({ checked: true });

    await fireEvent.changeText(getByTestId('signup-name-input'), 'Clara Lima');
    await fireEvent.changeText(
      getByTestId('signup-username-input'),
      'clara_lima'
    );
    await fireEvent.changeText(
      getByTestId('signup-email-input'),
      'clara@trilou.app'
    );
    await fireEvent.changeText(
      getByTestId('signup-password-input'),
      'SenhaSegura123'
    );

    await fireEvent.press(getByTestId('signup-submit-button'));

    expect(mockAuth.signUpWithEmail).toHaveBeenCalledWith(
      {
        nome: 'Clara Lima',
        username: 'clara_lima',
        email: 'clara@trilou.app',
        password: 'SenhaSegura123',
        publico: true,
      },
      'light'
    );
    expect(getByTestId('signup-confirmation-banner')).toBeTruthy();
    expect(
      getByTestId('signup-confirmation-banner').props.accessibilityRole
    ).toBe('alert');
  });

  it('exibe aviso de colisão de username e sincroniza perfil assíncrono em CompletarPerfilScreen', async () => {
    Object.assign(mockAuth, {
      status: 'authenticated',
      needsProfileCompletion: true,
      usernameCollision: {
        requested: 'rls_dono',
        assigned: 'rls_dono_e7d2',
      },
      user: {
        id: 'user-2',
        email: 'novo@trilou.app',
        app_metadata: { provider: 'email' },
        user_metadata: { nome: 'Novo Usuário', username: 'rls_dono' },
      },
      profile: null,
    });

    const { getByTestId, rerender } = await render(
      <ThemeProvider initialPreference="light">
        <CompletarPerfilScreen />
      </ThemeProvider>
    );

    expect(getByTestId('complete-profile-collision-notice')).toBeTruthy();

    // Simula chegada assíncrona do perfil após montagem inicial
    Object.assign(mockAuth, {
      profile: {
        id: 'user-2',
        nome: 'Novo Usuário',
        username: 'rls_dono_e7d2',
        publico: true,
        tema: 'claro',
        created_at: '2026-12-26T00:00:00Z',
        updated_at: '2026-12-26T00:00:00Z',
      },
    });

    await rerender(
      <ThemeProvider initialPreference="light">
        <CompletarPerfilScreen />
      </ThemeProvider>
    );

    expect(getByTestId('complete-profile-username-input').props.value).toBe(
      'rls_dono_e7d2'
    );
    expect(
      getByTestId('privacy-option-public').props.accessibilityState
    ).toMatchObject({ checked: true });
  });

  it('exibe erro inline de username duplicado em CompletarPerfilScreen', async () => {
    Object.assign(mockAuth, {
      status: 'authenticated',
      needsProfileCompletion: true,
      user: {
        id: 'user-1',
        email: 'google.user@trilou.app',
        app_metadata: { provider: 'google' },
        user_metadata: { full_name: 'Ana Souza' },
      },
      profile: {
        id: 'user-1',
        nome: 'Ana Souza',
        username: 'ana_souza',
        publico: false,
        tema: 'sistema',
        created_at: '2026-12-26T00:00:00Z',
        updated_at: '2026-12-26T00:00:00Z',
      },
    });

    (mockAuth.completeProfile as jest.Mock).mockResolvedValueOnce({
      ok: false,
      usernameConflict: true,
      error: 'Este nome de usuário já está em uso. Tente outro.',
    });

    const { getByTestId, getByText } = await render(
      <ThemeProvider initialPreference="dark">
        <CompletarPerfilScreen />
      </ThemeProvider>
    );

    expect(
      getByTestId('privacy-option-private').props.accessibilityState
    ).toMatchObject({ checked: true });

    await fireEvent.press(getByTestId('complete-profile-submit-button'));

    expect(mockAuth.completeProfile).toHaveBeenCalledWith({
      nome: 'Ana Souza',
      username: 'ana_souza',
      publico: false,
    });
    expect(getByTestId('complete-profile-username-error')).toBeTruthy();
    expect(
      getByText('Este nome de usuário já está em uso. Tente outro.')
    ).toBeTruthy();
  });

  it('em CadastrarScreen, validação Zod exibe erros inline + hint sem poluir signup-error-banner e erro de servidor aparece junto ao submit', async () => {
    (mockAuth.signUpWithEmail as jest.Mock).mockResolvedValueOnce({
      ok: false,
      error: 'Informe um endereço de e-mail válido.',
    });

    const { getByTestId, queryByTestId } = await render(
      <ThemeProvider initialPreference="light">
        <CadastrarScreen />
      </ThemeProvider>
    );

    // Submit vazio: apenas erros inline + signup-validation-hint, sem signup-error-banner
    await fireEvent.press(getByTestId('signup-submit-button'));
    expect(getByTestId('signup-name-error')).toBeTruthy();
    expect(getByTestId('signup-username-error')).toBeTruthy();
    expect(getByTestId('signup-email-error')).toBeTruthy();
    expect(getByTestId('signup-password-error')).toBeTruthy();
    expect(
      getByTestId('signup-validation-hint').props.accessibilityRole
    ).toBe('alert');
    expect(queryByTestId('signup-error-banner')).toBeNull();

    // Dados válidos mas servidor retorna erro -> exibe signup-error-banner
    await fireEvent.changeText(getByTestId('signup-name-input'), 'Clara Lima');
    await fireEvent.changeText(
      getByTestId('signup-username-input'),
      'clara_lima'
    );
    await fireEvent.changeText(
      getByTestId('signup-email-input'),
      'clara@trilou.app'
    );
    await fireEvent.changeText(
      getByTestId('signup-password-input'),
      'SenhaSegura123'
    );
    await fireEvent.press(getByTestId('signup-submit-button'));

    expect(queryByTestId('signup-validation-hint')).toBeNull();
    expect(getByTestId('signup-error-banner')).toBeTruthy();
    expect(getByTestId('signup-error-banner').props.accessibilityRole).toBe(
      'alert'
    );
  });

  it('encadeia returnKeyType e onSubmitEditing em EntrarScreen, CadastrarScreen e CompletarPerfilScreen', async () => {
    const { TextInput } = jest.requireActual('react-native') as {
      TextInput: { prototype: { focus?: () => void } };
    };
    const origFocus = TextInput.prototype.focus;
    const focusSpy = jest.fn();
    TextInput.prototype.focus = focusSpy;

    try {
      const entrar = await render(
        <ThemeProvider initialPreference="light">
          <EntrarScreen />
        </ThemeProvider>
      );

      expect(entrar.getByTestId('login-email-input').props.returnKeyType).toBe(
        'next'
      );
      expect(
        entrar.getByTestId('login-password-input').props.returnKeyType
      ).toBe('done');
      await fireEvent(entrar.getByTestId('login-email-input'), 'submitEditing');
      expect(focusSpy).toHaveBeenCalledTimes(1);
      await entrar.unmount();

      focusSpy.mockClear();
      const cadastrar = await render(
        <ThemeProvider initialPreference="light">
          <CadastrarScreen />
        </ThemeProvider>
      );
      expect(
        cadastrar.getByTestId('signup-name-input').props.returnKeyType
      ).toBe('next');
      expect(
        cadastrar.getByTestId('signup-username-input').props.returnKeyType
      ).toBe('next');
      expect(
        cadastrar.getByTestId('signup-email-input').props.returnKeyType
      ).toBe('next');
      expect(
        cadastrar.getByTestId('signup-password-input').props.returnKeyType
      ).toBe('done');
      await fireEvent(
        cadastrar.getByTestId('signup-name-input'),
        'submitEditing'
      );
      await fireEvent(
        cadastrar.getByTestId('signup-username-input'),
        'submitEditing'
      );
      await fireEvent(
        cadastrar.getByTestId('signup-email-input'),
        'submitEditing'
      );
      expect(focusSpy).toHaveBeenCalledTimes(3);
      await cadastrar.unmount();

      focusSpy.mockClear();
      Object.assign(mockAuth, {
        status: 'authenticated',
        needsProfileCompletion: true,
        user: {
          id: 'user-3',
          email: 'teste@trilou.app',
          app_metadata: { provider: 'email' },
          user_metadata: { nome: 'Teste' },
        },
        profile: {
          id: 'user-3',
          nome: 'Teste',
          username: 'teste_user',
          publico: false,
          tema: 'claro',
          created_at: '2026-12-26T00:00:00Z',
          updated_at: '2026-12-26T00:00:00Z',
        },
      });
      const completar = await render(
        <ThemeProvider initialPreference="light">
          <CompletarPerfilScreen />
        </ThemeProvider>
      );
      expect(
        completar.getByTestId('complete-profile-name-input').props.returnKeyType
      ).toBe('next');
      expect(
        completar.getByTestId('complete-profile-username-input').props
          .returnKeyType
      ).toBe('done');
      await fireEvent(
        completar.getByTestId('complete-profile-name-input'),
        'submitEditing'
      );
      expect(focusSpy).toHaveBeenCalledTimes(1);
      await completar.unmount();
    } finally {
      TextInput.prototype.focus = origFocus;
    }
  });

  it('aplica trilou-input-group e hover unificado nos campos de senha em Entrar e Cadastrar', async () => {
    const entrar = await render(
      <ThemeProvider initialPreference="light">
        <EntrarScreen />
      </ThemeProvider>
    );
    const loginPasswordGroup = entrar.getByTestId('login-password-group');
    expect(String(loginPasswordGroup.props.className ?? '')).toContain(
      'trilou-input-group'
    );
    expect(String(loginPasswordGroup.props.className ?? '')).toContain(
      'hover:border-tab-active/50'
    );
    await entrar.unmount();

    const cadastrar = await render(
      <ThemeProvider initialPreference="light">
        <CadastrarScreen />
      </ThemeProvider>
    );
    const signupPasswordGroup = cadastrar.getByTestId('signup-password-group');
    expect(String(signupPasswordGroup.props.className ?? '')).toContain(
      'trilou-input-group'
    );
    expect(String(signupPasswordGroup.props.className ?? '')).toContain(
      'hover:border-tab-active/50'
    );
    const signupUsernameGroup = cadastrar.getByTestId('signup-username-group');
    expect(String(signupUsernameGroup.props.className ?? '')).toContain(
      'trilou-input-group'
    );
    expect(String(signupUsernameGroup.props.className ?? '')).toContain(
      'hover:border-tab-active/50'
    );
    await cadastrar.unmount();
  });
});
