import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { SessionLoadingView } from '@/components/SessionLoadingView';
import { useAuth } from '@/lib/auth';
import { mapAuthErrorMessage } from '@/lib/auth-schemas';
import { getSupabaseClient } from '@/lib/supabase';

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{
    code?: string;
    error_description?: string;
  }>();
  const { status, needsProfileCompletion } = useAuth();
  const [callbackError, setCallbackError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function finalizeOAuth() {
      const searchParams =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search)
          : null;

      const errorDescription =
        (typeof params.error_description === 'string' &&
          params.error_description) ||
        searchParams?.get('error_description') ||
        searchParams?.get('error');

      if (errorDescription) {
        if (active) {
          setCallbackError(
            'Não foi possível concluir o login com Google. Tente novamente.'
          );
        }
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        if (active) {
          setCallbackError('Configuração do Supabase ausente neste ambiente.');
        }
        return;
      }

      const codeFromParams =
        typeof params.code === 'string' ? params.code : null;
      const codeFromWeb = searchParams?.get('code') ?? null;
      const code = codeFromParams ?? codeFromWeb;

      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error && active) {
          // detectSessionInUrl pode já ter trocado o código antes do effect; confere sessão ativa
          const { data } = await supabase.auth.getSession();
          if (!data.session) {
            setCallbackError(mapAuthErrorMessage(error));
          }
        }
        return;
      }

      const { data } = await supabase.auth.getSession();
      if (!data.session && active) {
        router.replace('/(auth)/entrar');
      }
    }

    void finalizeOAuth();
    return () => {
      active = false;
    };
  }, [params.code, params.error_description]);

  useEffect(() => {
    if (status === 'authenticated') {
      router.replace(
        needsProfileCompletion ? '/(auth)/completar-perfil' : '/(tabs)'
      );
    }
  }, [status, needsProfileCompletion]);

  return (
    <SessionLoadingView
      message="Concluindo seu login..."
      errorMessage={callbackError}
      onRetry={() => router.replace('/(auth)/entrar')}
    />
  );
}
