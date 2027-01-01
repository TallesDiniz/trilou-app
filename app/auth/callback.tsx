import React, { useEffect, useMemo, useState } from 'react';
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
    type?: string | string[];
    error?: string | string[];
    error_description?: string | string[];
  }>();
  const { status, needsProfileCompletion } = useAuth();
  const [callbackError, setCallbackError] = useState<string | null>(null);

  const parsed = useMemo(() => {
    const webSearch =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.search
        : '';
    const webHash =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.hash
        : '';

    return parseOAuthCallbackParams({
      paramCode: params.code,
      paramType: params.type,
      paramError: params.error,
      paramErrorDescription: params.error_description,
      search: webSearch,
      hash: webHash,
    });
  }, [params.code, params.type, params.error, params.error_description]);

  // Mantém a detecção síncrona mesmo se o Supabase limpar a URL após trocar o código
  const [wasRecovery, setWasRecovery] = useState(
    () => parsed.type === 'recovery'
  );
  if (parsed.type === 'recovery' && !wasRecovery) {
    setWasRecovery(true);
  }
  const isRecovery = wasRecovery || parsed.type === 'recovery';
  const hasUrlError = Boolean(parsed.error || parsed.errorDescription);

  useEffect(() => {
    let active = true;

    async function finalizeOAuth() {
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
  }, [parsed]);

  useEffect(() => {
    if (callbackError || hasUrlError) {
      return;
    }
    if (status === 'authenticated') {
      if (isRecovery) {
        router.replace('/(auth)/redefinir-senha');
        return;
      }
      router.replace(
        needsProfileCompletion ? '/(auth)/completar-perfil' : '/(tabs)'
      );
    }
  }, [status, needsProfileCompletion, isRecovery, callbackError, hasUrlError]);

  return (
    <SessionLoadingView
      message="Concluindo seu login..."
      errorMessage={callbackError}
      onRetry={() => router.replace('/(auth)/entrar')}
    />
  );
}
