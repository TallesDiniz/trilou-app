import {
  SIGNED_URL_CACHE_MAX_ENTRIES,
  SIGNED_URL_TTL_MS,
  clearSignedUrlCache,
  getCachedSignedUrl,
  getSignedUrlCacheSize,
  invalidateCachedSignedUrl,
  setCachedSignedUrl,
} from '@/lib/signed-url-cache';

describe('lib/signed-url-cache — cache em memória de URLs assinadas', () => {
  beforeEach(() => {
    clearSignedUrlCache();
  });

  it('armazena, recupera dentro do TTL e expira após SIGNED_URL_TTL_MS', () => {
    const t0 = 1_000_000;
    setCachedSignedUrl('capas', 'u1/i1.jpg', 'https://signed.example/i1.jpg', t0);

    expect(getCachedSignedUrl('capas', 'u1/i1.jpg', t0 + 1000)).toBe(
      'https://signed.example/i1.jpg'
    );
    expect(getCachedSignedUrl('avatares', 'u1/i1.jpg', t0 + 1000)).toBeNull();
    expect(
      getCachedSignedUrl('capas', 'u1/i1.jpg', t0 + SIGNED_URL_TTL_MS)
    ).toBeNull();
    expect(getSignedUrlCacheSize()).toBe(0);
  });

  it('invalida item específico e limpa todo o cache no signOut', () => {
    const t0 = 1_000_000;
    setCachedSignedUrl('avatares', 'u1/avatar.jpg', 'https://signed.example/a.jpg', t0);
    setCachedSignedUrl('capas', 'u1/c1.jpg', 'https://signed.example/c1.jpg', t0);

    invalidateCachedSignedUrl('avatares', 'u1/avatar.jpg');
    expect(getCachedSignedUrl('avatares', 'u1/avatar.jpg', t0 + 10)).toBeNull();
    expect(getCachedSignedUrl('capas', 'u1/c1.jpg', t0 + 10)).toBe(
      'https://signed.example/c1.jpg'
    );

    clearSignedUrlCache();
    expect(getSignedUrlCacheSize()).toBe(0);
  });

  it('respeita o limite máximo de entradas removendo a mais antiga', () => {
    const t0 = 1_000_000;
    for (let i = 0; i < SIGNED_URL_CACHE_MAX_ENTRIES + 5; i += 1) {
      setCachedSignedUrl('capas', `u/item-${i}.jpg`, `https://signed.example/${i}.jpg`, t0);
    }

    expect(getSignedUrlCacheSize()).toBe(SIGNED_URL_CACHE_MAX_ENTRIES);
    expect(getCachedSignedUrl('capas', 'u/item-0.jpg', t0 + 10)).toBeNull();
    expect(
      getCachedSignedUrl(
        'capas',
        `u/item-${SIGNED_URL_CACHE_MAX_ENTRIES + 4}.jpg`,
        t0 + 10
      )
    ).toBe(`https://signed.example/${SIGNED_URL_CACHE_MAX_ENTRIES + 4}.jpg`);
  });
});
