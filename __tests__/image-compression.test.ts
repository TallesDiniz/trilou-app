import { Platform } from 'react-native';

import {
  COVER_COMPRESSION_THRESHOLD_BYTES,
  compressCoverBlobIfNeeded,
} from '@/lib/image-compression';

describe('lib/image-compression — compressão opcional de capas no web', () => {
  const originalPlatformOS = Platform.OS;
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  afterEach(() => {
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: originalPlatformOS,
    });
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    jest.restoreAllMocks();
  });

  it('mantém o blob original quando está abaixo do limiar de 350 KB ou fora do web', async () => {
    const smallBlob = new Blob([new Uint8Array(100 * 1024)], {
      type: 'image/jpeg',
    });

    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    const smallRes = await compressCoverBlobIfNeeded(smallBlob, 'image/jpeg');
    expect(smallRes.compressed).toBe(false);
    expect(smallRes.blob).toBe(smallBlob);

    const bigBlob = new Blob(
      [new Uint8Array(COVER_COMPRESSION_THRESHOLD_BYTES + 10_000)],
      { type: 'image/png' }
    );
    Object.defineProperty(Platform, 'OS', {
      configurable: true,
      value: 'android',
    });
    const nativeRes = await compressCoverBlobIfNeeded(bigBlob, 'image/png');
    expect(nativeRes.compressed).toBe(false);
    expect(nativeRes.blob).toBe(bigBlob);
    expect(nativeRes.extension).toBe('png');
  });

  it('comprime capa grande no web, converte para JPEG menor e sempre revoga objectUrl', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    const bigBlob = new Blob(
      [new Uint8Array(COVER_COMPRESSION_THRESHOLD_BYTES + 200_000)],
      { type: 'image/png' }
    );
    const smallerBlob = new Blob([new Uint8Array(120 * 1024)], {
      type: 'image/jpeg',
    });

    const mockRevoke = jest.fn();
    URL.createObjectURL = jest.fn(() => 'blob:mock-cover');
    URL.revokeObjectURL = mockRevoke;

    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: jest.fn() }),
      toBlob: (cb: (b: Blob | null) => void) => cb(smallerBlob),
    };
    const origDocument = globalThis.document;
    const origWindow = globalThis.window;

    class MockImage {
      naturalWidth = 1200;
      naturalHeight = 1800;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        this.onload?.();
      }
    }

    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { createElement: () => fakeCanvas },
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { Image: MockImage },
    });

    try {
      const res = await compressCoverBlobIfNeeded(bigBlob, 'image/png');
      expect(res.compressed).toBe(true);
      expect(res.blob).toBe(smallerBlob);
      expect(res.mimeType).toBe('image/jpeg');
      expect(res.extension).toBe('jpg');
      expect(fakeCanvas.height).toBe(900);
      expect(fakeCanvas.width).toBe(600);
      expect(mockRevoke).toHaveBeenCalledWith('blob:mock-cover');
    } finally {
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: origDocument,
      });
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: origWindow,
      });
    }
  });

  it('faz fallback seguro para o original e revoga objectUrl se a imagem falhar ou não reduzir tamanho', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'web' });
    const bigBlob = new Blob(
      [new Uint8Array(COVER_COMPRESSION_THRESHOLD_BYTES + 50_000)],
      { type: 'image/webp' }
    );

    const mockRevoke = jest.fn();
    URL.createObjectURL = jest.fn(() => 'blob:mock-err');
    URL.revokeObjectURL = mockRevoke;

    const origDocument = globalThis.document;
    const origWindow = globalThis.window;

    class FailingImage {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        this.onerror?.();
      }
    }

    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: { createElement: jest.fn() },
    });
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { Image: FailingImage },
    });

    try {
      const res = await compressCoverBlobIfNeeded(bigBlob, 'image/webp');
      expect(res.compressed).toBe(false);
      expect(res.blob).toBe(bigBlob);
      expect(res.mimeType).toBe('image/webp');
      expect(mockRevoke).toHaveBeenCalledWith('blob:mock-err');
    } finally {
      Object.defineProperty(globalThis, 'document', {
        configurable: true,
        value: origDocument,
      });
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: origWindow,
      });
    }
  });
});
