export type AvatarPresetId =
  | 'leitor'
  | 'cinefilo'
  | 'maratonista'
  | 'gamer'
  | 'estudante'
  | 'noturno'
  | 'vintage'
  | 'minimal';

export interface AvatarPresetMeta {
  readonly id: AvatarPresetId;
  readonly label: string;
  readonly bgColor: string;
  readonly accentColor: string;
  readonly detailColor: string;
}

/**
 * 8 presets vetoriais locais do Trilou (paleta oficial trilou-design).
 * IDs compatíveis com check SQL: ^[a-z0-9_-]{2,40}$
 */
export const AVATAR_PRESETS: readonly AvatarPresetMeta[] = [
  {
    id: 'leitor',
    label: 'Leitor',
    bgColor: '#14213D',
    accentColor: '#F2B53A',
    detailColor: '#F7F5F0',
  },
  {
    id: 'cinefilo',
    label: 'Cinéfilo',
    bgColor: '#8E2C48',
    accentColor: '#F2B53A',
    detailColor: '#F7F5F0',
  },
  {
    id: 'maratonista',
    label: 'Maratonista',
    bgColor: '#3B6FD8',
    accentColor: '#F7F5F0',
    detailColor: '#F2B53A',
  },
  {
    id: 'gamer',
    label: 'Gamer',
    bgColor: '#2E7D5B',
    accentColor: '#F2B53A',
    detailColor: '#F7F5F0',
  },
  {
    id: 'estudante',
    label: 'Estudante',
    bgColor: '#7A4EAB',
    accentColor: '#F7F5F0',
    detailColor: '#F2B53A',
  },
  {
    id: 'noturno',
    label: 'Noturno',
    bgColor: '#152038',
    accentColor: '#F2B53A',
    detailColor: '#3B6FD8',
  },
  {
    id: 'vintage',
    label: 'Vintage',
    bgColor: '#F2B53A',
    accentColor: '#14213D',
    detailColor: '#8E2C48',
  },
  {
    id: 'minimal',
    label: 'Minimal',
    bgColor: '#F7F5F0',
    accentColor: '#14213D',
    detailColor: '#8E2C48',
  },
] as const;

export const AVATAR_PRESET_IDS: readonly AvatarPresetId[] = AVATAR_PRESETS.map(
  (p) => p.id
);

export const AVATAR_PRESET_MAP: Record<AvatarPresetId, AvatarPresetMeta> = {
  leitor: AVATAR_PRESETS[0]!,
  cinefilo: AVATAR_PRESETS[1]!,
  maratonista: AVATAR_PRESETS[2]!,
  gamer: AVATAR_PRESETS[3]!,
  estudante: AVATAR_PRESETS[4]!,
  noturno: AVATAR_PRESETS[5]!,
  vintage: AVATAR_PRESETS[6]!,
  minimal: AVATAR_PRESETS[7]!,
};

export function isValidAvatarPreset(
  raw: string | null | undefined
): raw is AvatarPresetId {
  return typeof raw === 'string' && raw in AVATAR_PRESET_MAP;
}
