// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIdeaService, createSettingsService } from '../app';
import { createBackup, serializeBackup, type Idea } from '../domain';
import {
  createInMemoryIdeaRepository,
  createInMemorySettingsRepository,
  type IdeaRepository,
} from '../storage';
import App from './App';

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

function makeIdea(overrides: Partial<Idea> & Pick<Idea, 'id' | 'title'>): Idea {
  return {
    description: '',
    tags: [],
    color: 'sand',
    status: 'new',
    createdAt: 100,
    updatedAt: 100,
    pinnedAt: null,
    rank: null,
    ...overrides,
  };
}

function renderApp(repo: IdeaRepository = createInMemoryIdeaRepository()) {
  let seq = 100;
  const ideaService = createIdeaService({
    repo,
    now: () => ++seq,
    newId: () => `id-${seq}`,
  });

  const view = render(
    <StrictMode>
      <App
        ideaService={ideaService}
        settingsService={createSettingsService({ repo: createInMemorySettingsRepository() })}
      />
    </StrictMode>,
  );

  return { ...view, ideaService };
}

function getFileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected hidden file input inside SettingsPanel');
  }
  return input;
}

describe('SettingsPanel', () => {
  it('T10-S1: renders Settings button after History in header and hides Backup section outside the dialog', async () => {
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Nowy pomysł', status: 'new', createdAt: 2 }),
      makeIdea({ id: 'b', title: 'Wykorzystany', status: 'used', createdAt: 1 }),
    ]);
    const { container } = renderApp(repo);

    const settingsButton = await screen.findByRole('button', { name: 'Ustawienia' });
    const historyButton = screen.getByRole('button', { name: 'Historia' });
    const addButton = screen.getByRole('button', { name: 'Dodaj pomysł' });

    expect(settingsButton.getAttribute('aria-haspopup')).toBe('dialog');
    expect(settingsButton.getAttribute('title')).toBe('Ustawienia');

    const header = container.querySelector('header');
    expect(header).not.toBeNull();
    const headerButtons = within(header!).getAllByRole('button');
    expect(headerButtons).toEqual([addButton, historyButton, settingsButton]);

    expect(screen.queryByRole('region', { name: 'Kopia zapasowa' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Kopiuj dane' })).toBeNull();
  });

  it('T10-S2: opens Settings dialog, focuses Close button, and renders Backup and Copy sections as h3', async () => {
    const user = userEvent.setup();
    renderApp(createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Pomysł' })]));

    await user.click(await screen.findByRole('button', { name: 'Ustawienia' }));

    const dialog = screen.getByRole('dialog', { name: 'Ustawienia' });
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Zamknij' }));

    const backupSection = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });
    const copySection = within(dialog).getByRole('region', { name: 'Kopiuj dane' });

    expect(
      within(backupSection).getByRole('heading', { level: 3, name: 'Kopia zapasowa' }),
    ).toBeDefined();
    expect(
      within(copySection).getByRole('heading', { level: 3, name: 'Kopiuj dane' }),
    ).toBeDefined();
    expect(
      Boolean(
        backupSection.compareDocumentPosition(copySection) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });

  it('T10-S3: shows T07 alert on invalid backup file, keeps dialog open, and does not call repo.saveMany', async () => {
    const user = userEvent.setup();
    const baseRepo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Zostaje' })]);
    const saveManySpy = vi.fn(baseRepo.saveMany);
    const repo: IdeaRepository = { ...baseRepo, saveMany: saveManySpy };
    const { container } = renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Ustawienia' }));
    const dialog = screen.getByRole('dialog', { name: 'Ustawienia' }) as HTMLDialogElement;

    const badFile = new File(['nie json'], 'zly.json', { type: 'application/json' });
    await user.upload(getFileInput(container), badFile);

    const backupSection = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });
    expect((await within(backupSection).findByRole('alert')).textContent).toBe(
      'To nie jest plik kopii aplikacji Ideas.',
    );
    expect(saveManySpy).not.toHaveBeenCalled();
    expect(dialog.open).toBe(true);
  });

  it('T10-S4: importing 1 archived idea shows it in History without changing board and keeps status visible', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'n1', title: 'Nowy na tablicy', status: 'new', createdAt: 10 }),
      makeIdea({ id: 'u1', title: 'Stary w historii', status: 'used', createdAt: 5 }),
    ]);
    const { container } = renderApp(repo);

    expect(await screen.findByRole('button', { name: 'Historia' })).toBeDefined();
    const settingsButton = screen.getByRole('button', { name: 'Ustawienia' });
    await user.click(settingsButton);

    const dialog = screen.getByRole('dialog', { name: 'Ustawienia' }) as HTMLDialogElement;
    const backup = createBackup(
      [makeIdea({ id: 'a1', title: 'Nowy z archiwum', status: 'archived', createdAt: 20 })],
      500,
    );
    const file = new File([serializeBackup(backup)], 'kopia.json', { type: 'application/json' });

    await user.upload(getFileInput(container), file);
    await user.click(await within(dialog).findByRole('button', { name: 'Importuj' }));

    expect((await within(dialog).findByRole('status')).textContent).toBe(
      'Zaimportowano. Nowe: 1 · Zaktualizowane: 0.',
    );
    expect(dialog.open).toBe(true);

    await user.click(within(dialog).getByRole('button', { name: 'Zamknij' }));
    await waitFor(() => {
      expect(dialog.open).toBe(false);
    });

    expect(screen.getByRole('button', { name: 'Historia' })).toBeDefined();
    const boardSection = screen.getByRole('region', { name: 'Pomysły' });
    const boardCards = within(boardSection).getAllByRole('article');
    expect(boardCards).toHaveLength(1);
    expect(
      within(boardCards[0]!).getByRole('heading', { level: 2, name: 'Nowy na tablicy' }),
    ).toBeDefined();

    await user.click(screen.getByRole('button', { name: 'Historia' }));
    const historyDialog = screen.getByRole('dialog', { name: 'Historia' });
    const archivedSection = within(historyDialog).getByRole('region', { name: 'Archiwum (1)' });
    expect(
      within(archivedSection).getByRole('heading', { level: 2, name: 'Nowy z archiwum' }),
    ).toBeDefined();
  });

  it('T10-S5: closing Settings dialog with native close() returns focus to Settings button and keeps pending import preview uncommitted', async () => {
    const user = userEvent.setup();
    const baseRepo = createInMemoryIdeaRepository([]);
    const saveManySpy = vi.fn(baseRepo.saveMany);
    const repo: IdeaRepository = { ...baseRepo, saveMany: saveManySpy };
    const { container } = renderApp(repo);

    const settingsButton = await screen.findByRole('button', { name: 'Ustawienia' });
    await user.click(settingsButton);

    const dialog = screen.getByRole('dialog', { name: 'Ustawienia' }) as HTMLDialogElement;
    const backup = createBackup([makeIdea({ id: 'b1', title: 'W podglądzie' })], 500);
    await user.upload(
      getFileInput(container),
      new File([serializeBackup(backup)], 'kopia.json', { type: 'application/json' }),
    );
    expect(await within(dialog).findByRole('button', { name: 'Importuj' })).toBeDefined();

    act(() => {
      dialog.close();
    });

    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(settingsButton);
    expect(saveManySpy).not.toHaveBeenCalled();

    await user.click(settingsButton);
    expect(dialog.open).toBe(true);
    expect(within(dialog).getByRole('button', { name: 'Importuj' })).toBeDefined();
  });
});
