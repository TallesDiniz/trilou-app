import { z } from 'zod';

import {
  AVATAR_PRESET_IDS,
  isValidAvatarPreset,
  type AvatarPresetId,
} from './avatar-presets';
import {
  getCoverExtensionForMime,
  normalizeCoverMimeType,
  type AllowedCoverMimeType,
} from './library-schemas';

export const AVATAR_MAX_BYTES = 300 * 1024; // 307200 bytes (bucket `avatares`)
export const PROFILE_BIO_MAX_LENGTH = 160;

export interface AvatarCandidate {
  readonly uri: string;
  readonly mimeType?: string | null;
  readonly fileName?: string | null;
  readonly fileSize?: number | null;
}

export type AvatarValidationResult =
  | {
      readonly ok: true;
      readonly mimeType: AllowedCoverMimeType;
      readonly extension: 'jpg' | 'png' | 'webp';
    }
  | { readonly ok: false; readonly error: string };

export function validateAvatarCandidate(
  candidate: AvatarCandidate
): AvatarValidationResult {
  const normalizedMime = normalizeCoverMimeType(
    candidate.mimeType,
    candidate.fileName ?? candidate.uri
  );

  if (!normalizedMime) {
    return {
      ok: false,
      error: 'Formato inválido. Use uma imagem JPG, PNG ou WebP.',
    };
  }

  if (
    typeof candidate.fileSize === 'number' &&
    candidate.fileSize > AVATAR_MAX_BYTES
  ) {
    return {
      ok: false,
      error: 'A foto de perfil deve ter no máximo 300 KB.',
    };
  }

  return {
    ok: true,
    mimeType: normalizedMime,
    extension: getCoverExtensionForMime(normalizedMime),
  };
}

export function formatAvatarLimitPtBr(): string {
  return 'JPG, PNG ou WebP · até 300 KB';
}

export const profileBioSchema = z
  .string()
  .trim()
  .max(
    PROFILE_BIO_MAX_LENGTH,
    `A bio pode ter no máximo ${PROFILE_BIO_MAX_LENGTH} caracteres.`
  )
  .transform((val) => (val.length > 0 ? val : null));

export const profileEditSchema = z.object({
  bio: profileBioSchema,
  avatarPreset: z
    .string()
    .nullable()
    .optional()
    .refine(
      (val) => val === null || val === undefined || isValidAvatarPreset(val),
      'Preset de avatar inválido.'
    )
    .transform((val): AvatarPresetId | null =>
      val && (AVATAR_PRESET_IDS as readonly string[]).includes(val)
        ? (val as AvatarPresetId)
        : null
    ),
});

export type ProfileEditInput = z.input<typeof profileEditSchema>;
