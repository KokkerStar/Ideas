// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyAppearance } from './appearance';

function addMeta(media: string) {
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.setAttribute('media', media);
  meta.content = media.includes('dark') ? '#1C1B19' : '#E4E1DB';
  document.head.append(meta);
  return meta;
}

let lightMeta: HTMLMetaElement;
let darkMeta: HTMLMetaElement;

beforeEach(() => {
  lightMeta = addMeta('(prefers-color-scheme: light)');
  darkMeta = addMeta('(prefers-color-scheme: dark)');
});

afterEach(() => {
  lightMeta.remove();
  darkMeta.remove();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.accent;
});

describe('applyAppearance', () => {
  it('T11-X1: system removes data-theme; light/dark set it; data-accent always set', () => {
    const root = document.documentElement;

    applyAppearance({ theme: 'dark', accent: 'zielen' }, root);
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.accent).toBe('zielen');

    applyAppearance({ theme: 'light', accent: 'grafit' }, root);
    expect(root.dataset.theme).toBe('light');
    expect(root.dataset.accent).toBe('grafit');

    applyAppearance({ theme: 'system', accent: 'granat' }, root);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.dataset.accent).toBe('granat');
  });

  it('T11-X2: explicit theme sets both theme-color metas; system restores them per media', () => {
    const root = document.documentElement;

    applyAppearance({ theme: 'dark', accent: 'granat' }, root);
    expect(lightMeta.content).toBe('#1C1B19');
    expect(darkMeta.content).toBe('#1C1B19');

    applyAppearance({ theme: 'light', accent: 'granat' }, root);
    expect(lightMeta.content).toBe('#E4E1DB');
    expect(darkMeta.content).toBe('#E4E1DB');

    applyAppearance({ theme: 'system', accent: 'granat' }, root);
    expect(lightMeta.content).toBe('#E4E1DB');
    expect(darkMeta.content).toBe('#1C1B19');
  });
});
