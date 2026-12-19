import { type AppSettings } from '../domain';

const THEME_COLOR_LIGHT = '#E4E1DB';
const THEME_COLOR_DARK = '#1C1B19';

/** Ustawia `data-theme` (usuwa przy `system`) i `data-accent` na `root` oraz kolor paska przeglądarki. */
export function applyAppearance(settings: AppSettings, root: HTMLElement): void {
  if (settings.theme === 'system') {
    delete root.dataset.theme;
  } else {
    root.dataset.theme = settings.theme;
  }
  root.dataset.accent = settings.accent;

  const metas = root.ownerDocument.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  for (const meta of metas) {
    if (settings.theme === 'system') {
      const isDarkMedia = (meta.getAttribute('media') ?? '').includes('dark');
      meta.content = isDarkMedia ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
    } else {
      meta.content = settings.theme === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
    }
  }
}
