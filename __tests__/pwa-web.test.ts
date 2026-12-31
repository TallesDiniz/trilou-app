interface FsLike {
  existsSync(filePath: string): boolean;
  readFileSync(filePath: string, encoding: 'utf8'): string;
  readFileSync(filePath: string): Uint8Array;
}

interface PathLike {
  join(...segments: string[]): string;
}

declare function require(name: 'node:fs'): FsLike;
declare function require(name: 'node:path'): PathLike;

const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = process.cwd();
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

function readPngDimensions(filePath: string): {
  readonly width: number;
  readonly height: number;
} {
  const bytes = fs.readFileSync(filePath);
  expect(Array.from(bytes.slice(0, 8))).toEqual([...PNG_SIGNATURE]);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    width: view.getUint32(16, false),
    height: view.getUint32(20, false),
  };
}

describe('Polimento Web e PWA (Tarefa 1.4)', () => {
  it('manifest.webmanifest é válido e todos os ícones PNG existem com dimensões exatas', () => {
    const manifestPath = path.join(ROOT_DIR, 'public', 'manifest.webmanifest');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      name: string;
      short_name: string;
      lang: string;
      start_url: string;
      scope: string;
      display: string;
      orientation: string;
      theme_color: string;
      background_color: string;
      icons: {
        src: string;
        sizes: string;
        type: string;
        purpose?: string;
      }[];
    };

    expect(manifest.name.trim().length).toBeGreaterThan(0);
    expect(manifest.short_name).toBe('Trilou');
    expect(manifest.lang).toBe('pt-BR');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('portrait');
    expect(manifest.theme_color).toBe('#14213D');
    expect(manifest.background_color).toBe('#F7F5F0');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    for (const icon of manifest.icons) {
      const iconRel = icon.src.replace(/^\//, '');
      const iconPath = path.join(ROOT_DIR, 'public', iconRel);
      expect(fs.existsSync(iconPath)).toBe(true);
      expect(icon.type).toBe('image/png');

      const [expectedW, expectedH] = icon.sizes.split('x').map(Number);
      const dims = readPngDimensions(iconPath);
      expect(dims).toEqual({ width: expectedW, height: expectedH });
    }

    expect(
      manifest.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any')
    ).toBe(true);
    expect(
      manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any')
    ).toBe(true);
    expect(
      manifest.icons.some(
        (i) => i.sizes === '512x512' && i.purpose === 'maskable'
      )
    ).toBe(true);

    const appleTouchPath = path.join(
      ROOT_DIR,
      'public',
      'apple-touch-icon.png'
    );
    expect(fs.existsSync(appleTouchPath)).toBe(true);
    expect(readPngDimensions(appleTouchPath)).toEqual({
      width: 180,
      height: 180,
    });
  });

  it('app/+html.tsx declara manifest, apple-touch-icon e mantém zoom de acessibilidade', () => {
    const htmlPath = path.join(ROOT_DIR, 'app', '+html.tsx');
    const html = fs.readFileSync(htmlPath, 'utf8');

    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html).toContain(
      'rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png"'
    );
    expect(html).toContain('name="theme-color"');
    expect(html).toContain('name="mobile-web-app-capable" content="yes"');
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('name="apple-mobile-web-app-title" content="Trilou"');
    expect(html).not.toContain('user-scalable=no');
    expect(html).not.toContain('maximum-scale=1');
  });

  it('global.css garante font-size >= 16px e line-height confortável em inputs/textareas/selects no mobile web', () => {
    const cssPath = path.join(ROOT_DIR, 'global.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    expect(css).toContain(
      '@media (hover: none) and (pointer: coarse), (max-width: 767px)'
    );
    expect(css).toMatch(/input[\s\S]*textarea[\s\S]*select/);
    expect(css).toContain('font-size: max(16px, 1rem) !important;');
    expect(css).toContain('line-height: max(24px, 1.5rem) !important;');
  });

  it('public/favicon.svg usa o emblema 2:3 oficial de TrilouBrandMark (sem círculo antigo)', () => {
    const faviconPath = path.join(ROOT_DIR, 'public', 'favicon.svg');
    const svg = fs.readFileSync(faviconPath, 'utf8');

    expect(svg).toContain('<rect');
    expect(svg).toContain('#F2B53A');
    expect(svg).toContain('#14213D');
    expect(svg).not.toContain('<circle');
  });

  it('global.css declara :focus-visible usando --color-tab-active (UX-08)', () => {
    const cssPath = path.join(ROOT_DIR, 'global.css');
    const css = fs.readFileSync(cssPath, 'utf8');

    expect(css).toContain(':focus-visible');
    expect(css).toContain('rgb(var(--color-tab-active))');
    expect(css).toContain('outline-offset: 2px;');
  });
});
