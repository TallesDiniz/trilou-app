import {
  createSignedAvatarUrl,
  createSignedAvatarUrlMap,
  updateUserProfileDetails,
} from '@/lib/profile';
import {
  AVATAR_MAX_BYTES,
  PROFILE_BIO_MAX_LENGTH,
  profileEditSchema,
  validateAvatarCandidate,
} from '@/lib/profile-schemas';

const mockUpdate = jest.fn();
const mockUpdateEq = jest.fn();
const mockUpdateSelect = jest.fn();
const mockStorageUpload = jest.fn();
const mockStorageRemove = jest.fn();
const mockCreateSignedUrl = jest.fn();
const mockCreateSignedUrls = jest.fn();

jest.mock('@/lib/supabase', () => ({
  getSupabaseClient: () => ({
    from: () => ({
      update: (payload: unknown) => {
        mockUpdate(payload);
        return {
          eq: (...args: unknown[]) => {
            mockUpdateEq(...args);
            return {
              select: (...selArgs: unknown[]) => mockUpdateSelect(...selArgs),
            };
          },
        };
      },
    }),
    storage: {
      from: () => ({
        upload: (...args: unknown[]) => mockStorageUpload(...args),
        remove: (...args: unknown[]) => mockStorageRemove(...args),
        createSignedUrl: (...args: unknown[]) => mockCreateSignedUrl(...args),
        createSignedUrls: (...args: unknown[]) => mockCreateSignedUrls(...args),
      }),
    },
  }),
}));

describe('lib/profile-schemas — validação de avatar e bio', () => {
  it('rejeita MIME inválido e imagem acima de 300 KB, aceitando JPG/PNG/WebP', () => {
    expect(
      validateAvatarCandidate({
        uri: 'file:///avatar.gif',
        mimeType: 'image/gif',
        fileSize: 10_000,
      })
    ).toEqual({
      ok: false,
      error: 'Formato inválido. Use uma imagem JPG, PNG ou WebP.',
    });

    expect(
      validateAvatarCandidate({
        uri: 'file:///avatar.jpg',
        mimeType: 'image/jpeg',
        fileSize: AVATAR_MAX_BYTES + 1,
      })
    ).toEqual({
      ok: false,
      error: 'A foto de perfil deve ter no máximo 300 KB.',
    });

    expect(
      validateAvatarCandidate({
        uri: 'file:///avatar.jpg',
        mimeType: 'image/jpeg',
        fileSize: AVATAR_MAX_BYTES,
      })
    ).toEqual({ ok: true, mimeType: 'image/jpeg', extension: 'jpg' });

    expect(
      validateAvatarCandidate({
        uri: 'file:///avatar.png',
        mimeType: 'image/png',
        fileSize: 50_000,
      })
    ).toEqual({ ok: true, mimeType: 'image/png', extension: 'png' });

    expect(
      validateAvatarCandidate({
        uri: 'file:///avatar.webp',
        mimeType: 'image/webp',
        fileSize: 50_000,
      })
    ).toEqual({ ok: true, mimeType: 'image/webp', extension: 'webp' });
  });

  it('valida bio (trim, vazia -> null, limite 160) e presets de avatar', () => {
    expect(
      profileEditSchema.safeParse({ bio: '   ', avatarPreset: null })
    ).toEqual({
      success: true,
      data: { bio: null, avatarPreset: null },
    });

    expect(
      profileEditSchema.safeParse({
        bio: '  Leitor de ficção  ',
        avatarPreset: 'leitor',
      })
    ).toEqual({
      success: true,
      data: { bio: 'Leitor de ficção', avatarPreset: 'leitor' },
    });

    const tooLong = profileEditSchema.safeParse({
      bio: 'a'.repeat(PROFILE_BIO_MAX_LENGTH + 1),
      avatarPreset: null,
    });
    expect(tooLong.success).toBe(false);

    const invalidPreset = profileEditSchema.safeParse({
      bio: 'ok',
      avatarPreset: 'inexistente',
    });
    expect(invalidPreset.success).toBe(false);
  });
});

describe('lib/profile — upload, rollback, presets, remoção e URLs assinadas', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    mockStorageUpload.mockResolvedValue({ error: null });
    mockStorageRemove.mockResolvedValue({ error: null });
    mockUpdateSelect.mockResolvedValue({ data: [{ id: 'user-1' }], error: null });
    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://signed.example/avatar.webp' },
      error: null,
    });
    mockCreateSignedUrls.mockResolvedValue({
      data: [{ path: 'user-1/avatar.jpg', signedUrl: 'https://signed.example/1.jpg' }],
      error: null,
    });
    globalThis.fetch = jest.fn(async () => ({
      ok: true,
      blob: async () => new Blob([new Uint8Array(1024)], { type: 'image/webp' }),
      arrayBuffer: async () => new ArrayBuffer(1024),
    })) as unknown as typeof fetch;
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
  });

  it('envia nova foto, limpa preset, atualiza perfis e remove arquivo antigo com extensão diferente', async () => {
    const res = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Amo cinema sci-fi',
      avatarPreset: null,
      currentAvatarUrl: 'user-1/avatar.png',
      newAvatar: {
        uri: 'file:///new.webp',
        mimeType: 'image/webp',
        extension: 'webp',
        fileName: 'new.webp',
        fileSize: 1024,
      },
    });

    expect(res).toEqual({ ok: true });
    expect(mockStorageUpload).toHaveBeenCalledWith(
      'user-1/avatar.webp',
      expect.anything(),
      { contentType: 'image/webp', upsert: true }
    );
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        bio: 'Amo cinema sci-fi',
        avatar_url: 'user-1/avatar.webp',
        avatar_preset: null,
      })
    );
    expect(mockUpdateEq).toHaveBeenCalledWith('id', 'user-1');
    expect(mockUpdateSelect).toHaveBeenCalledWith('id');
    expect(mockStorageRemove).toHaveBeenCalledWith(['user-1/avatar.png']);
  });

  it('falha quando UPDATE retorna 0 linhas (RLS) e faz rollback do novo arquivo enviado', async () => {
    mockUpdateSelect.mockResolvedValueOnce({ data: [], error: null });

    const res = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Teste rollback',
      avatarPreset: null,
      currentAvatarUrl: 'user-1/avatar.png',
      newAvatar: {
        uri: 'file:///new.webp',
        mimeType: 'image/webp',
        extension: 'webp',
        fileName: 'new.webp',
        fileSize: 1024,
      },
    });

    expect(res.ok).toBe(false);
    expect(mockStorageRemove).toHaveBeenCalledWith(['user-1/avatar.webp']);
  });

  it('seleciona preset SVG, zera avatar_url e remove foto antiga somente após sucesso no banco', async () => {
    // Falha no banco -> não deve apagar arquivo antigo
    mockUpdateSelect.mockResolvedValueOnce({
      data: null,
      error: { message: 'boom' },
    });
    const failed = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Bio',
      avatarPreset: 'cinefilo',
      currentAvatarUrl: 'user-1/avatar.jpg',
    });
    expect(failed.ok).toBe(false);
    expect(mockStorageRemove).not.toHaveBeenCalled();

    // Sucesso no banco -> zera avatar_url e apaga foto antiga
    mockUpdateSelect.mockResolvedValueOnce({ data: [{ id: 'user-1' }], error: null });
    const ok = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Bio atualizada',
      avatarPreset: 'cinefilo',
      currentAvatarUrl: 'user-1/avatar.jpg',
    });
    expect(ok).toEqual({ ok: true });
    expect(mockUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        bio: 'Bio atualizada',
        avatar_url: null,
        avatar_preset: 'cinefilo',
      })
    );
    expect(mockStorageRemove).toHaveBeenCalledWith(['user-1/avatar.jpg']);
  });

  it('atualiza apenas a bio sem tocar em avatar_url/avatar_preset e gera URLs assinadas', async () => {
    const res = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Nova bio',
      avatarPreset: null,
      currentAvatarUrl: 'user-1/avatar.jpg',
    });
    expect(res).toEqual({ ok: true });
    const payload = mockUpdate.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(payload.bio).toBe('Nova bio');
    expect(payload).not.toHaveProperty('avatar_url');
    expect(payload).not.toHaveProperty('avatar_preset');
    expect(mockStorageUpload).not.toHaveBeenCalled();
    expect(mockStorageRemove).not.toHaveBeenCalled();

    expect(await createSignedAvatarUrl('user-1/avatar.webp')).toBe(
      'https://signed.example/avatar.webp'
    );
    expect(await createSignedAvatarUrl(null)).toBeNull();

    const map = await createSignedAvatarUrlMap(['user-1/avatar.jpg', null, '']);
    expect(map.get('user-1/avatar.jpg')).toBe('https://signed.example/1.jpg');
  });

  it('não remove o arquivo no rollback quando previousPath é igual ao storagePath', async () => {
    mockUpdateSelect.mockResolvedValueOnce({ data: [], error: null });

    const res = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Sobrescrevendo mesma extensão',
      avatarPreset: null,
      currentAvatarUrl: 'user-1/avatar.webp',
      newAvatar: {
        uri: 'file:///new.webp',
        mimeType: 'image/webp',
        extension: 'webp',
        fileName: 'new.webp',
        fileSize: 1024,
      },
    });

    expect(res.ok).toBe(false);
    expect(mockStorageRemove).not.toHaveBeenCalled();
  });

  it('rejeita arquivo real acima de 300 KB e arquivo vazio (0 bytes) quando fileSize é omitido', async () => {
    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      blob: async () =>
        new Blob([new Uint8Array(AVATAR_MAX_BYTES + 1)], { type: 'image/png' }),
      arrayBuffer: async () => new ArrayBuffer(AVATAR_MAX_BYTES + 1),
    });

    const tooLarge = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Bio',
      avatarPreset: null,
      currentAvatarUrl: null,
      newAvatar: {
        uri: 'file:///big.png',
        mimeType: 'image/png',
        extension: 'png',
        fileName: 'big.png',
      },
    });
    expect(tooLarge).toEqual({
      ok: false,
      error: 'A foto de perfil deve ter no máximo 300 KB.',
    });
    expect(mockStorageUpload).not.toHaveBeenCalled();

    (globalThis.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      blob: async () => new Blob([], { type: 'image/png' }),
      arrayBuffer: async () => new ArrayBuffer(0),
    });

    const emptyFile = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Bio',
      avatarPreset: null,
      currentAvatarUrl: null,
      newAvatar: {
        uri: 'file:///empty.png',
        mimeType: 'image/png',
        extension: 'png',
        fileName: 'empty.png',
      },
    });
    expect(emptyFile).toEqual({
      ok: false,
      error: 'A imagem selecionada está vazia. Escolha outro arquivo.',
    });
    expect(mockStorageUpload).not.toHaveBeenCalled();
  });

  it('remove foto própria voltando para iniciais (avatar_url=null e avatar_preset=null)', async () => {
    const res = await updateUserProfileDetails({
      userId: 'user-1',
      bio: 'Sem foto',
      avatarPreset: null,
      currentAvatarUrl: 'user-1/avatar.jpg',
      removeCustomAvatar: true,
    });

    expect(res).toEqual({ ok: true });
    expect(mockUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        bio: 'Sem foto',
        avatar_url: null,
        avatar_preset: null,
      })
    );
    expect(mockStorageRemove).toHaveBeenCalledWith(['user-1/avatar.jpg']);
  });
});
