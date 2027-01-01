import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { Session, User } from '@supabase/supabase-js';

import {
  detectUsernameCollision,
  isUsernameUniqueViolation,
  mapAuthErrorMessage,
  mapOAuthCallbackErrorMessage,
  normalizeUsernameInput,
  parseOAuthCallbackParams,
  type AuthStatus,
  type CompleteProfileInput,
  type LoginInput,
  type SignupInput,
  type UsernameCollisionNotice,
} from './auth-schemas';
import type { Tables } from './database.types';
import { clearSignedUrlCache } from './signed-url-cache';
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
  readonly usernameCollision: UsernameCollisionNotice | null;
  readonly signInWithEmail: (input: LoginInput) => Promise<AuthActionResult>;
  readonly signUpWithEmail: (
    input: SignupInput,
    themeMode?: ThemeMode
  ) => Promise<AuthActionResult>;
  readonly signInWithGoogle: () => Promise<AuthActionResult>;
  readonly completeProfile: (
    input: CompleteProfileInput
  ) => Promise<AuthActionResult>;
  readonly requestPasswordReset: (email: string) => Promise<AuthActionResult>;
  readonly updatePassword: (newPassword: string) => Promise<AuthActionResult>;
  readonly signOut: (options?: { readonly localOnly?: boolean }) => Promise<void>;
  readonly refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function computeNeedsProfileCompletion(
  user: User | null,
  profile: Perfil | null,
  usernameCollision: UsernameCollisionNotice | null
): boolean {
  if (!user) return false;
  if (!profile) return true;
  if (usernameCollision) return true;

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

function parseNativeCallbackUrl(url: string) {
  try {
    const parsed = new URL(url);
    return parseOAuthCallbackParams({
      search: parsed.search,
      hash: parsed.hash,
    });
  } catch {
    return { code: null, error: null, errorDescription: null };
  }
}

export interface AuthProviderProps {
  readonly children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [authInitialized, setAuthInitialized] = useState(
    () => !isSupabaseConfigured()
  );
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Perfil | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileLoadedForUserId, setProfileLoadedForUserId] = useState<
    string | null
  >(null);

  // Controle de sequência para descartar respostas obsoletas (ex.: após signOut ou troca de conta)
  const profileRequestIdRef = useRef(0);

  const applyProfileResult = useCallback(
    (
      requestId: number,
      targetUserId: string,
      data: Perfil | null,
      error: { code?: string; message?: string } | null
    ) => {
      if (requestId !== profileRequestIdRef.current) {
        return;
      }

      if (error) {
        setProfile(null);
        setProfileError(mapAuthErrorMessage(error));
      } else {
        setProfile(data);
        setProfileError(null);
      }
      setProfileLoadedForUserId(targetUserId);
    },
    []
  );

  const fetchProfileForUser = useCallback(
    async (targetUserId: string) => {
      const requestId = ++profileRequestIdRef.current;
      const supabase = getSupabaseClient();

      if (!supabase) {
        return null;
      }

      const { data, error } = await supabase
        .from('perfis')
        .select(
          'id, nome, username, publico, tema, bio, avatar_preset, avatar_url, created_at, updated_at'
        )
        .eq('id', targetUserId)
        .maybeSingle();

      applyProfileResult(requestId, targetUserId, data, error);
      return error ? null : data;
    },
    [applyProfileResult]
  );

  // Assinatura de sessão sem chamadas de banco dentro do callback onAuthStateChange
  useEffect(() => {
    let active = true;
    const supabase = getSupabaseClient();

    if (!supabase) {
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session ?? null);
        setAuthInitialized(true);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setAuthInitialized(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        clearSignedUrlCache();
      }
      setSession(nextSession ?? null);
      setAuthInitialized(true);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const user = session?.user ?? null;
  const userId = user?.id ?? null;

  // Carrega public.perfis fora do lock de onAuthStateChange sempre que o userId mudar
  const lastCacheUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastCacheUserIdRef.current !== userId) {
      if (lastCacheUserIdRef.current !== null || !userId) {
        clearSignedUrlCache();
      }
      lastCacheUserIdRef.current = userId;
    }

    if (!userId) {
      profileRequestIdRef.current += 1;
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      return;
    }

    const requestId = ++profileRequestIdRef.current;

    void Promise.resolve(
      supabase
        .from('perfis')
        .select(
          'id, nome, username, publico, tema, bio, avatar_preset, avatar_url, created_at, updated_at'
        )
        .eq('id', userId)
        .maybeSingle()
    )
      .then(({ data, error }) => {
        applyProfileResult(requestId, userId, data, error);
      })
      .catch(() => {
        applyProfileResult(requestId, userId, null, {
          message: 'Failed to fetch',
        });
      });
  }, [userId, applyProfileResult]);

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

      setSession(data.session);
      setAuthInitialized(true);
      return { ok: true };
    },
    []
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

      setSession(data.session);
      setAuthInitialized(true);

      return {
        ok: true,
        requiresEmailConfirmation: false,
      };
    },
    []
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

    const parsedCallback = parseNativeCallbackUrl(result.url);
    if (parsedCallback.error || parsedCallback.errorDescription) {
      return {
        ok: false,
        error: mapOAuthCallbackErrorMessage(
          parsedCallback.error,
          parsedCallback.errorDescription
        ),
      };
    }

    if (!parsedCallback.code) {
      return {
        ok: false,
        error: 'Não foi possível concluir o retorno do Google. Tente novamente.',
      };
    }

    const { data: exchangeData, error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(parsedCallback.code);

    if (exchangeError || !exchangeData.session) {
      return {
        ok: false,
        error: mapAuthErrorMessage(exchangeError),
      };
    }

    setSession(exchangeData.session);
    setAuthInitialized(true);
    return { ok: true };
  }, []);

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
        .select(
          'id, nome, username, publico, tema, bio, avatar_preset, avatar_url, created_at, updated_at'
        )
        .single();

      if (upsertError) {
        const conflict = isUsernameUniqueViolation(upsertError);
        return {
          ok: false,
          usernameConflict: conflict,
          error: mapAuthErrorMessage(upsertError),
        };
      }

      setProfile(upserted);
      setProfileError(null);
      setProfileLoadedForUserId(session.user.id);

      const { data: updatedUser, error: updateUserError } =
        await supabase.auth.updateUser({
          data: {
            nome: input.nome,
            username: upserted.username,
            publico: input.publico,
            trilou_onboarding_concluido: true,
          },
        });

      if (updateUserError) {
        return {
          ok: false,
          error: mapAuthErrorMessage(updateUserError),
        };
      }

      if (updatedUser.user) {
        setSession((prev) =>
          prev ? { ...prev, user: updatedUser.user } : prev
        );
      }

      return { ok: true, assignedUsername: upserted.username };
    },
    [session]
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
        };
      }

      const redirectTo = `${getOAuthRedirectUrl()}?type=recovery`;
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      });

      if (error) {
        return {
          ok: false,
          error: mapAuthErrorMessage(error),
        };
      }

      return { ok: true };
    },
    []
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
        };
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        return {
          ok: false,
          error: mapAuthErrorMessage(error),
        };
      }

      return { ok: true };
    },
    []
  );

  const signOut = useCallback(
    async (options?: { readonly localOnly?: boolean }) => {
      profileRequestIdRef.current += 1;
      clearSignedUrlCache();
      const supabase = getSupabaseClient();
      if (supabase) {
        if (options?.localOnly) {
          try {
            await supabase.auth.signOut({ scope: 'local' });
          } catch {
            // Estado em memória será limpo logo abaixo
          }
        } else {
          try {
            const { error } = await supabase.auth.signOut();
            if (error) {
              await supabase.auth.signOut({ scope: 'local' });
            }
          } catch {
            try {
              await supabase.auth.signOut({ scope: 'local' });
            } catch {
              // Garante limpeza mesmo em caso de falha de rede/storage
            }
          }
        }
      }
      setSession(null);
      setProfile(null);
      setProfileError(null);
      setProfileLoadedForUserId(null);
      setAuthInitialized(true);
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    await fetchProfileForUser(userId);
  }, [userId, fetchProfileForUser]);

  const effectiveProfile =
    userId && profileLoadedForUserId === userId ? profile : null;
  const effectiveProfileError =
    userId && profileLoadedForUserId === userId ? profileError : null;

  const status: AuthStatus = useMemo(() => {
    if (!authInitialized) return 'loading';
    if (!userId) return 'unauthenticated';
    if (profileLoadedForUserId !== userId) return 'loading';
    return 'authenticated';
  }, [authInitialized, userId, profileLoadedForUserId]);

  const usernameCollision = useMemo(
    () =>
      status === 'authenticated' && !effectiveProfileError
        ? detectUsernameCollision(
            user?.user_metadata?.username,
            effectiveProfile?.username
          )
        : null,
    [status, effectiveProfileError, user, effectiveProfile]
  );

  const needsProfileCompletion = useMemo(
    () =>
      status === 'authenticated' &&
      !effectiveProfileError &&
      computeNeedsProfileCompletion(user, effectiveProfile, usernameCollision),
    [status, effectiveProfileError, user, effectiveProfile, usernameCollision]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      user,
      profile: effectiveProfile,
      profileError: effectiveProfileError,
      needsProfileCompletion,
      usernameCollision,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      completeProfile,
      requestPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
    }),
    [
      status,
      session,
      user,
      effectiveProfile,
      effectiveProfileError,
      needsProfileCompletion,
      usernameCollision,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      completeProfile,
      requestPasswordReset,
      updatePassword,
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
