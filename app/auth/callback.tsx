import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { SessionLoadingView } from '@/components/SessionLoadingView';
import { useAuth } from '@/lib/auth';
import {
  mapAuthErrorMessage,
  mapOAuthCallbackErrorMessage,
  parseOAuthCallbackParams,
} from '@/lib/auth-schemas';
import { getSupabaseClient } from '@/lib/supabase';

export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{
    code?: string | string[];
    error?: string | string[];
    error_description?: string | string[];
  }>();
  const { status, needsProfileCompletion } = useAuth();
  const [callbackError, setCallbackError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function finalizeOAuth() {
      const webSearch =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.search
          : '';
      const webHash =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.hash
          : '';

      const parsed = parseOAuthCallbackParams({
        paramCode: params.code,
        paramError: params.error,
        paramErrorDescription: params.error_description,
        search: webSearch,
        hash: webHash,
      });

      if (parsed.error || parsed.errorDescription) {
        if (active) {
          setCallbackError(
            mapOAuthCallbackErrorMessage(parsed.error, parsed.errorDescription)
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

      if (parsed.code) {
        const { error } = await supabase.auth.exchangeCodeForSession(
          parsed.code
        );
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
  }, [params.code, params.error, params.error_description]);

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
