import { Platform } from 'react-native';

import { type AvatarPresetId } from './avatar-presets';
import { type AllowedCoverMimeType } from './library-schemas';
import {
  AVATAR_MAX_BYTES,
  profileEditSchema,
  validateAvatarCandidate,
} from './profile-schemas';
import {
  getCachedSignedUrl,
  invalidateCachedSignedUrl,
  setCachedSignedUrl,
} from './signed-url-cache';
import { getSupabaseClient } from './supabase';

export interface SelectedAvatarAsset {
  readonly uri: string;
  readonly mimeType: AllowedCoverMimeType;
  readonly extension: 'jpg' | 'png' | 'webp';
  readonly fileName: string;
  readonly fileSize?: number | null;
  readonly webFile?: File | null;
}

export interface UpdateProfileResult {
  readonly ok: boolean;
  readonly error?: string;
}

function mapProfileError(
  error: { message?: string; code?: string } | null | undefined,
  fallback: string
): string {
  const message = (error?.message ?? '').toLowerCase();
  const code = (error?.code ?? '').toLowerCase();

  if (
    message.includes('network') ||
    message.includes('failed to fetch') ||
    message.includes('fetch')
  ) {
    return 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.';
  }
  if (
    message.includes('payload too large') ||
    message.includes('file size') ||
    message.includes('exceeded the maximum allowed size')
  ) {
    return 'A foto de perfil excede o limite de 300 KB.';
  }
  if (message.includes('mime') || message.includes('content type')) {
    return 'Formato não aceito. Use JPG, PNG ou WebP.';
  }
  if (code === '42501' || message.includes('row-level security')) {
    return 'Sem permissão para atualizar este perfil. Entre novamente na sua conta.';
  }
  return fallback;
}

async function resolveAvatarUploadBody(avatar: SelectedAvatarAsset): Promise<
  | { readonly ok: true; readonly body: Blob | ArrayBuffer }
  | { readonly ok: false; readonly error: string }
> {
  if (Platform.OS === 'web' && avatar.webFile) {
    if (avatar.webFile.size === 0) {
      return {
        ok: false,
        error: 'A imagem selecionada está vazia. Escolha outro arquivo.',
      };
    }
    if (avatar.webFile.size > AVATAR_MAX_BYTES) {
      return {
        ok: false,
        error: 'A foto de perfil deve ter no máximo 300 KB.',
      };
    }
    return { ok: true, body: avatar.webFile };
  }

  try {
    const response = await fetch(avatar.uri);
    if (!response.ok) {
      return {
        ok: false,
        error: 'Não foi possível ler a imagem selecionada. Escolha outro arquivo.',
      };
    }

    if (Platform.OS === 'web') {
      const blob = await response.blob();
      if (blob.size === 0) {
        return {
          ok: false,
          error: 'A imagem selecionada está vazia. Escolha outro arquivo.',
        };
      }
      if (blob.size > AVATAR_MAX_BYTES) {
        return {
          ok: false,
          error: 'A foto de perfil deve ter no máximo 300 KB.',
        };
      }
      return { ok: true, body: blob };
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength === 0) {
      return {
        ok: false,
        error: 'A imagem selecionada está vazia. Escolha outro arquivo.',
      };
    }
    if (buffer.byteLength > AVATAR_MAX_BYTES) {
      return {
        ok: false,
        error: 'A foto de perfil deve ter no máximo 300 KB.',
      };
    }
    return { ok: true, body: buffer };
  } catch {
    return {
      ok: false,
      error: 'Não foi possível ler a imagem selecionada. Tente novamente.',
    };
  }
}

export async function createSignedAvatarUrl(
  avatarPath: string | null | undefined
): Promise<string | null> {
  if (!avatarPath || avatarPath.trim().length === 0) {
    return null;
  }
  const cached = getCachedSignedUrl('avatares', avatarPath);
  if (cached) return cached;

  const supabase = getSupabaseClient();
  if (!supabase) return null;

  try {
    const { data, error } = await supabase.storage
      .from('avatares')
      .createSignedUrl(avatarPath, 3600);
    if (error || !data?.signedUrl) return null;
    setCachedSignedUrl('avatares', avatarPath, data.signedUrl);
    return data.signedUrl;
  } catch {
    return null;
  }
}

export async function createSignedAvatarUrlMap(
  avatarPaths: readonly (string | null | undefined)[]
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const uniquePaths = Array.from(
    new Set(
      avatarPaths.filter(
        (path): path is string =>
          typeof path === 'string' && path.trim().length > 0
      )
    )
  );
  if (uniquePaths.length === 0) {
    return result;
  }

  const missingPaths: string[] = [];
  for (const path of uniquePaths) {
    const cached = getCachedSignedUrl('avatares', path);
    if (cached) {
      result.set(path, cached);
    } else {
      missingPaths.push(path);
    }
  }

  if (missingPaths.length === 0) {
    return result;
  }

  const supabase = getSupabaseClient();
  if (!supabase) return result;

  try {
    const { data: signedList } = await supabase.storage
      .from('avatares')
      .createSignedUrls(missingPaths, 3600);
    for (const item of signedList ?? []) {
      if (item.path && item.signedUrl) {
        setCachedSignedUrl('avatares', item.path, item.signedUrl);
        result.set(item.path, item.signedUrl);
      }
    }
  } catch {
    // Falha silenciosa: UI cai para preset SVG ou iniciais
  }

  return result;
}

export async function updateUserProfileDetails(params: {
  readonly userId: string;
  readonly bio: string;
  readonly avatarPreset: AvatarPresetId | null;
  readonly currentAvatarUrl: string | null;
  readonly newAvatar?: SelectedAvatarAsset | null;
  readonly removeCustomAvatar?: boolean;
}): Promise<UpdateProfileResult> {
  const parsed = profileEditSchema.safeParse({
    bio: params.bio,
    avatarPreset: params.avatarPreset,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        'Verifique os dados informados do perfil.',
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error:
        'Ambiente Supabase não configurado. Verifique as variáveis EXPO_PUBLIC_SUPABASE_*.',
    };
  }

  const previousPath = params.currentAvatarUrl;

  // Caso 1: envio de nova foto própria
  if (params.newAvatar) {
    const validation = validateAvatarCandidate(params.newAvatar);
    if (!validation.ok) {
      return { ok: false, error: validation.error };
    }

    const resolved = await resolveAvatarUploadBody(params.newAvatar);
    if (!resolved.ok) {
      return { ok: false, error: resolved.error };
    }

    const storagePath = `${params.userId}/avatar.${validation.extension}`;
    const { error: uploadError } = await supabase.storage
      .from('avatares')
      .upload(storagePath, resolved.body, {
        contentType: validation.mimeType,
        upsert: true,
      });

    if (uploadError) {
      return {
        ok: false,
        error: mapProfileError(
          uploadError,
          'Não foi possível enviar a foto de perfil. Tente novamente.'
        ),
      };
    }

    const { data: updatedRows, error: updateError } = await supabase
      .from('perfis')
      .update({
        bio: parsed.data.bio,
        avatar_url: storagePath,
        avatar_preset: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.userId)
      .select('id');

    if (updateError || !updatedRows || updatedRows.length === 0) {
      if (previousPath !== storagePath) {
        try {
          await supabase.storage.from('avatares').remove([storagePath]);
        } catch {
          // Limpeza best-effort
        }
      }
      return {
        ok: false,
        error: mapProfileError(
          updateError,
          'Não foi possível salvar sua foto de perfil. Tente novamente.'
        ),
      };
    }

    // Invalida cache da foto nova/anterior após persistência bem-sucedida
    invalidateCachedSignedUrl('avatares', storagePath);
    if (previousPath && previousPath !== storagePath) {
      invalidateCachedSignedUrl('avatares', previousPath);
      try {
        await supabase.storage.from('avatares').remove([previousPath]);
      } catch {
        // Não mascara o salvamento já concluído no banco
      }
    }

    return { ok: true };
  }

  // Caso 2: escolha explícita de preset ou remoção da foto própria
  const shouldClearCustomAvatar =
    Boolean(params.removeCustomAvatar) || parsed.data.avatarPreset !== null;

  if (shouldClearCustomAvatar) {
    const { data: updatedRows, error: updateError } = await supabase
      .from('perfis')
      .update({
        bio: parsed.data.bio,
        avatar_url: null,
        avatar_preset: parsed.data.avatarPreset,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.userId)
      .select('id');

    if (updateError || !updatedRows || updatedRows.length === 0) {
      return {
        ok: false,
        error: mapProfileError(
          updateError,
          'Não foi possível atualizar seu perfil. Tente novamente.'
        ),
      };
    }

    if (previousPath) {
      invalidateCachedSignedUrl('avatares', previousPath);
      try {
        await supabase.storage.from('avatares').remove([previousPath]);
      } catch {
        // Remoção best-effort após sucesso no banco
      }
    }

    return { ok: true };
  }

  // Caso 3: apenas edição de bio (mantém foto ou preset atual)
  const { data: updatedRows, error: updateError } = await supabase
    .from('perfis')
    .update({
      bio: parsed.data.bio,
      updated_at: new Date().toISOString(),
    })
    .eq('id', params.userId)
    .select('id');

  if (updateError || !updatedRows || updatedRows.length === 0) {
    return {
      ok: false,
      error: mapProfileError(
        updateError,
        'Não foi possível atualizar sua bio. Tente novamente.'
      ),
    };
  }

  return { ok: true };
}
