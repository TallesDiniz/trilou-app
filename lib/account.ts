import { Platform, Share } from 'react-native';

import { formatTodayIsoDate } from './journey-schemas';
import { getSupabaseClient } from './supabase';
import type { ThemePreference } from './theme-tokens';

export type DbTema = 'claro' | 'escuro' | 'sistema';

export interface AccountActionResult {
  readonly ok: boolean;
  readonly error?: string;
}

export interface ExportDataResult extends AccountActionResult {
  readonly fileName?: string;
  readonly json?: string;
}

export function mapThemePreferenceToDb(preference: ThemePreference): DbTema {
  if (preference === 'light') return 'claro';
  if (preference === 'dark') return 'escuro';
  return 'sistema';
}

export function mapDbTemaToThemePreference(tema?: string | null): ThemePreference {
  if (tema === 'claro') return 'light';
  if (tema === 'escuro') return 'dark';
  return 'system';
}

function mapAccountError(
  error: { message?: string } | null | undefined,
  fallback: string
): string {
  const message = (error?.message ?? '').toLowerCase();
  if (
    message.includes('network') ||
    message.includes('failed to fetch') ||
    message.includes('fetch')
  ) {
    return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
  }
  return fallback;
}

export async function updateProfilePrivacy(
  userId: string,
  publico: boolean
): Promise<AccountActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { error } = await supabase
    .from('perfis')
    .update({ publico })
    .eq('id', userId);

  if (error) {
    return {
      ok: false,
      error: mapAccountError(
        error,
        'Não foi possível atualizar a privacidade do perfil.'
      ),
    };
  }

  return { ok: true };
}

export async function updateProfileTheme(
  userId: string,
  preference: ThemePreference
): Promise<AccountActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return { ok: true };
  }

  const { error } = await supabase
    .from('perfis')
    .update({ tema: mapThemePreferenceToDb(preference) })
    .eq('id', userId);

  if (error) {
    return {
      ok: false,
      error: mapAccountError(error, 'Não foi possível salvar sua preferência de tema.'),
    };
  }

  return { ok: true };
}

export async function buildUserDataExport(
  userId: string,
  email: string | null
): Promise<
  | { readonly ok: true; readonly payload: Record<string, unknown> }
  | { readonly ok: false; readonly error: string }
> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const [
    perfilRes,
    itensRes,
    jornadasRes,
    seguimentosRes,
    bloqueiosRes,
    reacoesRes,
  ] = await Promise.all([
    supabase
      .from('perfis')
      .select(
        'id, nome, username, bio, avatar_preset, avatar_url, publico, tema, created_at, updated_at'
      )
      .eq('id', userId)
      .maybeSingle(),
    supabase
      .from('itens')
      .select(
        'id, criado_por, tipo, titulo, capa, fonte_externa, external_id, capa_externa_url, criador_texto, duracao_minutos, total, unidade, created_at, updated_at'
      )
      .eq('criado_por', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('jornadas')
      .select(
        'id, usuario_id, item_id, status, nota, numero_ciclo, privado, comentario_publico, inicio, inicio_precisao, fim, fim_precisao, created_at, updated_at'
      )
      .eq('usuario_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('seguimentos')
      .select('seguidor_id, seguido_id, estado, created_at, updated_at')
      .or(`seguidor_id.eq.${userId},seguido_id.eq.${userId}`),
    supabase
      .from('bloqueios')
      .select('bloqueador_id, bloqueado_id, created_at')
      .eq('bloqueador_id', userId),
    supabase
      .from('reacoes')
      .select('usuario_id, registro_id, tipo, created_at')
      .eq('usuario_id', userId),
  ]);

  const firstError =
    perfilRes.error ??
    itensRes.error ??
    jornadasRes.error ??
    seguimentosRes.error ??
    bloqueiosRes.error ??
    reacoesRes.error;

  if (firstError) {
    return {
      ok: false,
      error: mapAccountError(
        firstError,
        'Não foi possível exportar seus dados. Tente novamente.'
      ),
    };
  }

  const jornadaIds = (jornadasRes.data ?? []).map((j) => j.id);
  let comentarios: unknown[] = [];
  let registros: unknown[] = [];

  if (jornadaIds.length > 0) {
    const [comentariosRes, registrosRes] = await Promise.all([
      supabase
        .from('comentarios')
        .select('jornada_id, texto, created_at, updated_at')
        .in('jornada_id', jornadaIds),
      supabase
        .from('registros')
        .select(
          'id, jornada_id, data, valor_atual, avanco, temporada, episodio, created_at'
        )
        .in('jornada_id', jornadaIds)
        .order('data', { ascending: true }),
    ]);

    if (comentariosRes.error || registrosRes.error) {
      return {
        ok: false,
        error: mapAccountError(
          comentariosRes.error ?? registrosRes.error,
          'Não foi possível exportar comentários e registros. Tente novamente.'
        ),
      };
    }

    comentarios = comentariosRes.data ?? [];
    registros = registrosRes.data ?? [];
  }

  return {
    ok: true,
    payload: {
      versao: 1,
      exportado_em: new Date().toISOString(),
      conta: {
        id: userId,
        email,
      },
      perfil: perfilRes.data ?? null,
      itens: itensRes.data ?? [],
      jornadas: jornadasRes.data ?? [],
      comentarios,
      registros,
      seguimentos: seguimentosRes.data ?? [],
      bloqueios: bloqueiosRes.data ?? [],
      reacoes: reacoesRes.data ?? [],
    },
  };
}

export async function exportUserDataJson(
  userId: string,
  email: string | null
): Promise<ExportDataResult> {
  const built = await buildUserDataExport(userId, email);
  if (!built.ok) {
    return { ok: false, error: built.error };
  }

  const fileName = `trilou-dados-${formatTodayIsoDate()}.json`;
  const json = JSON.stringify(built.payload, null, 2);

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    try {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      return {
        ok: false,
        error: 'Não foi possível iniciar o download do arquivo JSON.',
      };
    }
  } else {
    try {
      await Share.share({
        title: fileName,
        message: json,
      });
    } catch {
      return {
        ok: false,
        error: 'Não foi possível compartilhar seus dados exportados.',
      };
    }
  }

  return { ok: true, fileName, json };
}

async function extractFunctionErrorMessage(
  error: unknown,
  data: { readonly error?: unknown } | null | undefined
): Promise<string | null> {
  if (typeof data?.error === 'string' && data.error.trim().length > 0) {
    return data.error.trim();
  }

  if (error && typeof error === 'object' && 'context' in error) {
    const context = (error as { readonly context?: unknown }).context;
    if (context && typeof context === 'object') {
      try {
        const responseLike = context as {
          readonly clone?: () => {
            readonly json?: () => Promise<unknown>;
          };
          readonly json?: () => Promise<unknown>;
        };
        const target =
          typeof responseLike.clone === 'function'
            ? responseLike.clone()
            : responseLike;

        if (typeof target.json === 'function') {
          const parsed = await target.json();
          if (
            parsed &&
            typeof parsed === 'object' &&
            'error' in parsed &&
            typeof (parsed as { readonly error?: unknown }).error === 'string' &&
            (parsed as { readonly error: string }).error.trim().length > 0
          ) {
            return (parsed as { readonly error: string }).error.trim();
          }
        }
      } catch {
        // Ignora corpo não-JSON ou já consumido e segue para o fallback
      }
    }
  }

  return null;
}

export async function deleteUserAccount(): Promise<AccountActionResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const { data, error } = await supabase.functions.invoke<{
    ok?: boolean;
    error?: string;
  }>('excluir-conta', {
    method: 'POST',
  });

  if (error || !data?.ok) {
    const serverMessage = await extractFunctionErrorMessage(error, data);
    return {
      ok: false,
      error:
        serverMessage ??
        mapAccountError(
          error,
          'Não foi possível excluir sua conta agora. Tente novamente.'
        ),
    };
  }

  return { ok: true };
}
