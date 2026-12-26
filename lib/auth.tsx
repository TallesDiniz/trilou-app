import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { Session, User } from '@supabase/supabase-js';

import {
  isUsernameUniqueViolation,
  mapAuthErrorMessage,
  normalizeUsernameInput,
  type AuthStatus,
  type CompleteProfileInput,
  type LoginInput,
  type SignupInput,
} from './auth-schemas';
import type { Tables } from './database.types';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';
import type { ThemeMode } from './theme-tokens';

WebBrowser.maybeCompleteAuthSession();

export type Perfil = Tables<'perfis'>;

export interface AuthActionResult {
  readonly ok: boolean;
  readonly error?: string;
  readonly requiresEmailConfirmation?: boolean;
  readonly usernameConflict?: boolean;
  readonly assignedUsername?: string;
}

export interface AuthContextValue {
  readonly status: AuthStatus;
  readonly session: Session | null;
  readonly user: User | null;
  readonly profile: Perfil | null;
  readonly profileError: string | null;
  readonly needsProfileCompletion: boolean;
  readonly signInWithEmail: (input: LoginInput) => Promise<AuthActionResult>;
  readonly signUpWithEmail: (
    input: SignupInput,
    themeMode?: ThemeMode
  ) => Promise<AuthActionResult>;
  readonly signInWithGoogle: () => Promise<AuthActionResult>;
  readonly completeProfile: (
    input: CompleteProfileInput
  ) => Promise<AuthActionResult>;
  readonly signOut: () => Promise<void>;
  readonly refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function computeNeedsProfileCompletion(
  user: User | null,
  profile: Perfil | null
): boolean {
  if (!user) return false;
  if (!profile) return true;

  const provider =
    typeof user.app_metadata?.provider === 'string'
      ? user.app_metadata.provider
      : undefined;
  const onboardingDone =
    user.user_metadata?.trilou_onboarding_concluido === true;

  if (provider === 'google' && !onboardingDone) {
    return true;
  }

  return false;
}

function mapThemeModeToDb(mode?: ThemeMode): 'claro' | 'escuro' | 'sistema' {
  if (mode === 'light') return 'claro';
  if (mode === 'dark') return 'escuro';
  return 'sistema';
}

function getOAuthRedirectUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.origin}/auth/callback`;
  }
  return Linking.createURL('/auth/callback');
}

function extractCodeFromCallbackUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.searchParams.get('code');
  } catch {
    return null;
  }
}

export interface AuthProviderProps {
  readonly children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>(() =>
    isSupabaseConfigured() ? 'loading' : 'unauthenticated'
  );
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Perfil | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadProfileForUser = useCallback(async (userId: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setProfile(null);
      setProfileError(
        'Configuração do Supabase ausente. Defina EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY.'
      );
      return null;
    }

    setProfileError(null);
    const { data, error } = await supabase
      .from('perfis')
      .select('id, nome, username, publico, tema, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      setProfileError(mapAuthErrorMessage(error));
      return null;
    }

    setProfile(data);
    return data;
  }, []);

  const syncSession = useCallback(
    async (nextSession: Session | null) => {
      setSession(nextSession);

      if (!nextSession?.user) {
        setProfile(null);
        setProfileError(null);
        setStatus('unauthenticated');
        return;
      }

      await loadProfileForUser(nextSession.user.id);
      setStatus('authenticated');
    },
    [loadProfileForUser]
  );

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseClient();

    if (!supabase) {
      return;
    }

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        await syncSession(data.session ?? null);
      })
      .catch(() => {
        if (!active) return;
        setStatus('unauthenticated');
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      void syncSession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [syncSession]);

  const signInWithEmail = useCallback(
    async (input: LoginInput): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
        };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });

      if (error || !data.session) {
        return {
          ok: false,
          error: mapAuthErrorMessage(error),
        };
      }

      await syncSession(data.session);
      return { ok: true };
    },
    [syncSession]
  );

  const signUpWithEmail = useCallback(
    async (
      input: SignupInput,
      themeMode?: ThemeMode
    ): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
        };
      }

      const normalizedUsername = normalizeUsernameInput(input.username);

      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          emailRedirectTo: getOAuthRedirectUrl(),
          data: {
            nome: input.nome,
            username: normalizedUsername,
            publico: input.publico,
            tema: mapThemeModeToDb(themeMode),
            trilou_onboarding_concluido: true,
          },
        },
      });

      if (error) {
        return {
          ok: false,
          error: mapAuthErrorMessage(error),
        };
      }

      if (!data.session) {
        return {
          ok: true,
          requiresEmailConfirmation: true,
        };
      }

      const loaded = await loadProfileForUser(data.session.user.id);
      setSession(data.session);
      setStatus('authenticated');

      return {
        ok: true,
        requiresEmailConfirmation: false,
        assignedUsername: loaded?.username,
      };
    },
    [loadProfileForUser]
  );

  const signInWithGoogle = useCallback(async (): Promise<AuthActionResult> => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        ok: false,
        error:
          'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
      };
    }

    const redirectTo = getOAuthRedirectUrl();

    if (Platform.OS === 'web') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });

      if (error) {
        return { ok: false, error: mapAuthErrorMessage(error) };
      }

      return { ok: true };
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: true,
      },
    });

    if (error || !data?.url) {
      return { ok: false, error: mapAuthErrorMessage(error) };
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== 'success' || !result.url) {
      return {
        ok: false,
        error: 'Login com Google cancelado.',
      };
    }

    const code = extractCodeFromCallbackUrl(result.url);
    if (!code) {
      return {
        ok: false,
        error: 'Não foi possível concluir o retorno do Google. Tente novamente.',
      };
    }

    const { data: exchangeData, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(code);

    if (exchangeError || !exchangeData.session) {
      return {
        ok: false,
        error: mapAuthErrorMessage(exchangeError),
      };
    }

    await syncSession(exchangeData.session);
    return { ok: true };
  }, [syncSession]);

  const completeProfile = useCallback(
    async (input: CompleteProfileInput): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase || !session?.user) {
        return {
          ok: false,
          error: 'Sua sessão expirou. Entre novamente para continuar.',
        };
      }

      const normalizedUsername = normalizeUsernameInput(input.username);

      const { data: upserted, error: upsertError } = await supabase
        .from('perfis')
        .upsert(
          {
            id: session.user.id,
            nome: input.nome,
            username: normalizedUsername,
            publico: input.publico,
          },
          { onConflict: 'id' }
        )
        .select('id, nome, username, publico, tema, created_at, updated_at')
        .single();

      if (upsertError) {
        const conflict = isUsernameUniqueViolation(upsertError);
        return {
          ok: false,
          usernameConflict: conflict,
          error: mapAuthErrorMessage(upsertError),
        };
      }

      const { data: updatedUser } = await supabase.auth.updateUser({
        data: {
          nome: input.nome,
          username: normalizedUsername,
          publico: input.publico,
          trilou_onboarding_concluido: true,
        },
      });

      if (updatedUser.user) {
        setSession((prev) =>
          prev ? { ...prev, user: updatedUser.user } : prev
        );
      }

      setProfile(upserted);
      setProfileError(null);
      return { ok: true, assignedUsername: upserted.username };
    },
    [session]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setProfileError(null);
    setStatus('unauthenticated');
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) return;
    await loadProfileForUser(session.user.id);
  }, [session, loadProfileForUser]);

  const user = session?.user ?? null;
  const needsProfileCompletion = useMemo(
    () =>
      status === 'authenticated' &&
      !profileError &&
      computeNeedsProfileCompletion(user, profile),
    [status, profileError, user, profile]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user,
      profile,
      profileError,
      needsProfileCompletion,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      completeProfile,
      signOut,
      refreshProfile,
    }),
    [
      status,
      session,
      user,
      profile,
      profileError,
      needsProfileCompletion,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      completeProfile,
      signOut,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.');
  }
  return ctx;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
