// @vitest-environment jsdom
import { StrictMode } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIdeaService, createSettingsService } from '../app';
import { type Idea } from '../domain';
import {
  StorageWriteError,
  createInMemoryIdeaRepository,
  createInMemorySettingsRepository,
  type SettingsRepository,
} from '../storage';
import App from './App';

const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.accent;
  if (originalClipboardDescriptor) {
    Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }
});

const idea: Idea = {
  id: 'a',
  title: 'Pomysł',
  description: '',
  tags: [],
  color: 'sand',
  status: 'new',
  createdAt: 1,
  updatedAt: 1,
  pinnedAt: null,
  rank: null,
};

function renderApp(settingsRepo: SettingsRepository = createInMemorySettingsRepository()) {
  let seq = 100;
  const ideaService = createIdeaService({
    repo: createInMemoryIdeaRepository([idea]),
    now: () => ++seq,
    newId: () => `id-${seq}`,
  });
  const settingsService = createSettingsService({ repo: settingsRepo });

  render(
    <StrictMode>
      <App ideaService={ideaService} settingsService={settingsService} />
    </StrictMode>,
  );

  return { ideaService, settingsService };
}

async function openSettings(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Ustawienia' }));
  return screen.getByRole('dialog', { name: 'Ustawienia' });
}

function radio(name: string): HTMLInputElement {
  return screen.getByRole('radio', { name }) as HTMLInputElement;
}

describe('AppearancePanel', () => {
  it('T11-U1: Appearance is the first section in Settings; System and Granat are checked by default', async () => {
    const user = userEvent.setup();
    renderApp();
    const dialog = await openSettings(user);

    const headings = within(dialog).getAllByRole('heading', { level: 3 });
    expect(headings[0]!.textContent).toBe('Wygląd');
    const section = within(dialog).getByRole('region', { name: 'Wygląd' });

    const theme = within(section).getByRole('group', { name: 'Motyw' });
    expect(
      within(theme)
        .getAllByRole('radio')
        .map((r) => r.getAttribute('value')),
    ).toEqual(['system', 'light', 'dark']);
    const accent = within(section).getByRole('group', { name: 'Kolor akcentu' });
    expect(
      within(accent)
        .getAllByRole('radio')
        .map((r) => (r.closest('label') as HTMLElement).textContent),
    ).toEqual(['Granat', 'Zieleń', 'Śliwka', 'Terakota', 'Grafit']);

    expect(radio('Systemowy').checked).toBe(true);
    expect(radio('Granat').checked).toBe(true);
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    expect(document.documentElement.dataset.accent).toBe('granat');
  });

  it('T11-U2: choosing Dark and Terakota applies them to <html> and saves', async () => {
    const user = userEvent.setup();
    const repo = createInMemorySettingsRepository();
    renderApp(repo);
    await openSettings(user);

    await user.click(radio('Ciemny'));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(radio('Ciemny').checked).toBe(true);

    await user.click(radio('Terakota'));
    expect(document.documentElement.dataset.accent).toBe('terakota');
    expect(repo.load()).toEqual({ theme: 'dark', accent: 'terakota' });
    expect(screen.queryByRole('alert')).toBeNull();

    await user.click(radio('Systemowy'));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('T11-U3: save failure shows alert and still changes the theme', async () => {
    const user = userEvent.setup();
    const repo = createInMemorySettingsRepository();
    repo.save = () => {
      throw new StorageWriteError('quota');
    };
    renderApp(repo);
    const dialog = await openSettings(user);

    await user.click(radio('Ciemny'));
    expect(within(dialog).getByRole('alert').textContent).toBe(
      'Nie udało się zapisać ustawień. Zmiana działa do zamknięcia strony.',
    );
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(radio('Ciemny').checked).toBe(true);
  });

  it('T11-U4: stored light + grafit is checked and applied on start', async () => {
    const user = userEvent.setup();
    renderApp(createInMemorySettingsRepository({ theme: 'light', accent: 'grafit' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.dataset.accent).toBe('grafit');

    await openSettings(user);
    expect(radio('Jasny').checked).toBe(true);
    expect(radio('Grafit').checked).toBe(true);
  });

  it('T11-U5: export and JSON copy after a theme change contain no theme/accent keys', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const { ideaService } = renderApp();
    const dialog = await openSettings(user);

    await user.click(radio('Ciemny'));
    await user.click(radio('Śliwka'));
    await user.click(within(dialog).getByRole('button', { name: 'Kopiuj jako JSON' }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0]![0];
    expect(copied).toContain('Pomysł');
    expect(copied).not.toMatch(/"(theme|accent)"/);

    const exported = JSON.stringify(await ideaService.exportBackup());
    expect(exported).not.toMatch(/"(theme|accent)"/);
  });
});
