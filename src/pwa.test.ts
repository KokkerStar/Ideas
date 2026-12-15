import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';
import manifestText from '../public/manifest.webmanifest?raw';

type ManifestIcon = {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
};

type WebManifest = {
  name: string;
  short_name: string;
  description: string;
  lang: string;
  start_url: string;
  scope: string;
  display: string;
  background_color: string;
  theme_color: string;
  icons: ManifestIcon[];
};

const publicIcons = new Set(
  Object.keys(import.meta.glob('../public/icons/*.png')).map((path) =>
    path.replace(/^\.\.\/public\//, ''),
  ),
);

describe('PWA manifest and index.html', () => {
  it('T08-P1: manifest.webmanifest is valid JSON with contract fields and existing PNG icons', () => {
    const manifest = JSON.parse(manifestText) as WebManifest;

    expect(manifest.name).toBe('Ideas — bank pomysłów');
    expect(manifest.short_name).toBe('Ideas');
    expect(manifest.description).toBe('Szybkie zapisywanie i przeglądanie pomysłów.');
    expect(manifest.lang).toBe('pl');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
    expect(manifest.display).toBe('standalone');
    expect(manifest.background_color).toBe('#E4E1DB');
    expect(manifest.theme_color).toBe('#E4E1DB');

    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    for (const icon of manifest.icons) {
      expect(icon.src.startsWith('/')).toBe(false);
      expect(publicIcons.has(icon.src)).toBe(true);
      expect(icon.type).toBe('image/png');
    }

    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
  });

  it('T08-P2: index.html links PWA metadata with relative paths only', () => {
    expect(indexHtml).toContain('rel="manifest"');
    expect(indexHtml).toContain('rel="apple-touch-icon"');
    expect(indexHtml).toContain('name="theme-color"');
    expect(indexHtml).toContain('name="description"');
    expect(indexHtml).not.toContain('href="/');
    expect(indexHtml).not.toContain('src="/');
  });
});
