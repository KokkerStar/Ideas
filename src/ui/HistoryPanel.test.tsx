// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createIdeaService, createSettingsService } from '../app';
import { createBackup, serializeBackup, type Idea } from '../domain';
import {
  createInMemoryIdeaRepository,
  createInMemorySettingsRepository,
  type IdeaRepository,
} from '../storage';
import App from './App';

afterEach(cleanup);

function makeIdea(overrides: Partial<Idea> & Pick<Idea, 'id' | 'title'>): Idea {
  return {
    description: '',
    tags: [],
    color: 'sand',
    status: 'new',
    createdAt: 1,
    updatedAt: 1,
    pinnedAt: null,
    ...overrides,
  };
}

function renderApp(repo: IdeaRepository) {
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

describe('HistoryPanel', () => {
  it('T09-H1: shows only new idea on board, History button, and Used/Archived sections in dialog', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Nowy pomysł', status: 'new', createdAt: 3 }),
      makeIdea({ id: 'b', title: 'Użyty pomysł', status: 'used', createdAt: 2 }),
      makeIdea({ id: 'c', title: 'Stary pomysł', status: 'archived', createdAt: 1 }),
    ]);
    renderApp(repo);

    const boardSection = await screen.findByRole('region', { name: 'Pomysły' });
    const boardCards = within(boardSection).getAllByRole('article');
    expect(boardCards).toHaveLength(1);
    expect(
      within(boardCards[0]!).getByRole('heading', { level: 2, name: 'Nowy pomysł' }),
    ).toBeDefined();

    const historyButton = screen.getByRole('button', { name: 'Historia' });
    await user.click(historyButton);

    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Zamknij' }));

    const usedSection = within(dialog).getByRole('region', { name: 'Wykorzystane (1)' });
    const archivedSection = within(dialog).getByRole('region', { name: 'Archiwum (1)' });

    expect(
      within(usedSection).getByRole('heading', { level: 2, name: 'Użyty pomysł' }),
    ).toBeDefined();
    expect(
      within(archivedSection).getByRole('heading', { level: 2, name: 'Stary pomysł' }),
    ).toBeDefined();
  });

  it('T09-H2: changing archived idea status to new moves card to board, updates section counts, and focuses History heading', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Nowy pomysł', status: 'new', createdAt: 3 }),
      makeIdea({ id: 'b', title: 'Użyty pomysł', status: 'used', createdAt: 2 }),
      makeIdea({ id: 'c', title: 'Stary pomysł', status: 'archived', createdAt: 1 }),
    ]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Historia' }));

    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    const statusSelect = within(dialog).getByLabelText('Status: Stary pomysł') as HTMLSelectElement;
    await user.selectOptions(statusSelect, 'new');

    const boardSection = screen.getByRole('region', { name: 'Pomysły' });
    await waitFor(() => {
      expect(within(boardSection).getAllByRole('article')).toHaveLength(2);
    });
    expect(
      within(boardSection).getByRole('heading', { level: 2, name: 'Stary pomysł' }),
    ).toBeDefined();

    expect(screen.getByRole('button', { name: 'Historia' })).toBeDefined();
    const archivedSection = within(dialog).getByRole('region', { name: 'Archiwum (0)' });
    expect(within(archivedSection).getByText('Brak pomysłów.')).toBeDefined();

    const historyHeading = within(dialog).getByRole('heading', { level: 2, name: 'Historia' });
    expect(document.activeElement).toBe(historyHeading);
  });

  it('T09-H3: changing status on board to used removes card, shows it in History Used section', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Do zrobienia', status: 'new', createdAt: 2 }),
      makeIdea({ id: 'b', title: 'Archiwalny', status: 'archived', createdAt: 1 }),
    ]);
    renderApp(repo);

    const statusSelect = (await screen.findByLabelText(
      'Status: Do zrobienia',
    )) as HTMLSelectElement;
    expect(screen.getByRole('button', { name: 'Historia' })).toBeDefined();

    await user.selectOptions(statusSelect, 'used');

    const boardSection = screen.getByRole('region', { name: 'Pomysły' });
    await waitFor(() => {
      expect(within(boardSection).queryAllByRole('article')).toHaveLength(0);
    });
    expect(
      within(boardSection).getByText(
        'Brak nowych pomysłów. Dodaj pomysł albo zajrzyj do Historii.',
      ),
    ).toBeDefined();
    expect(document.activeElement).toBe(boardSection);

    const historyButton = screen.getByRole('button', { name: 'Historia' });
    await user.click(historyButton);

    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    const usedSection = within(dialog).getByRole('region', { name: 'Wykorzystane (1)' });
    expect(
      within(usedSection).getByRole('heading', { level: 2, name: 'Do zrobienia' }),
    ).toBeDefined();
  });

  it('T09-H4: preserves open inline card edit draft in History across dialog close and reopen', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'b', title: 'Użyty pomysł', status: 'used', createdAt: 1 }),
    ]);
    renderApp(repo);

    const historyButton = await screen.findByRole('button', { name: 'Historia' });
    await user.click(historyButton);

    const dialog = screen.getByRole('dialog', { name: 'Historia' }) as HTMLDialogElement;
    await user.click(within(dialog).getByRole('button', { name: 'Edytuj: Użyty pomysł' }));

    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    await user.clear(titleInput);
    await user.type(titleInput, 'Zmieniony w trakcie');

    act(() => {
      dialog.close();
    });
    expect(dialog.open).toBe(false);

    await user.click(historyButton);
    expect(dialog.open).toBe(true);
    expect((within(dialog).getByLabelText('Tytuł') as HTMLInputElement).value).toBe(
      'Zmieniony w trakcie',
    );
  });

  it('T09-H5: shows empty history message when no used/archived ideas, and renders History card tags as plain text', async () => {
    const user = userEvent.setup();
    const emptyHistoryRepo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Nowy', status: 'new', tags: ['web'] }),
    ]);
    renderApp(emptyHistoryRepo);

    await user.click(await screen.findByRole('button', { name: 'Historia' }));
    const emptyDialog = screen.getByRole('dialog', { name: 'Historia' });
    expect(
      within(emptyDialog).getByText(
        'Historia jest pusta. Tu trafiają pomysły wykorzystane i zarchiwizowane.',
      ),
    ).toBeDefined();

    cleanup();

    const taggedHistoryRepo = createInMemoryIdeaRepository([
      makeIdea({ id: 'b', title: 'Z tagiem', status: 'used', tags: ['web', 'pwa'] }),
    ]);
    renderApp(taggedHistoryRepo);

    await user.click(await screen.findByRole('button', { name: 'Historia' }));
    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    const article = within(dialog).getByRole('article');

    expect(within(article).getByText('#web')).toBeDefined();
    expect(within(article).getByText('#pwa')).toBeDefined();
    expect(within(article).queryByRole('button', { name: 'Filtruj po tagu: web' })).toBeNull();
    expect(within(article).queryByRole('button', { name: 'Filtruj po tagu: pwa' })).toBeNull();
  });

  it('T09-H6: deleting an idea in History moves focus to History heading', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'b', title: 'Do usunięcia', status: 'used', createdAt: 1 }),
    ]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Historia' }));
    const dialog = screen.getByRole('dialog', { name: 'Historia' });

    await user.click(within(dialog).getByRole('button', { name: 'Usuń: Do usunięcia' }));
    await user.click(within(dialog).getByRole('button', { name: 'Usuń na stałe' }));

    await waitFor(() => {
      expect(
        within(dialog).getByText(
          'Historia jest pusta. Tu trafiają pomysły wykorzystane i zarchiwizowane.',
        ),
      ).toBeDefined();
    });

    const historyHeading = within(dialog).getByRole('heading', { level: 2, name: 'Historia' });
    expect(document.activeElement).toBe(historyHeading);
    expect(screen.getByRole('button', { name: 'Historia' })).toBeDefined();
  });

  it('T09-H7: importing backup with used and archived ideas shows them in History without reload', async () => {
    const user = userEvent.setup();
    const { container } = renderApp(createInMemoryIdeaRepository([]));

    expect(await screen.findByRole('button', { name: 'Historia' })).toBeDefined();

    const backup = createBackup(
      [
        makeIdea({ id: 'u1', title: 'Zaimportowany użyty', status: 'used', createdAt: 2 }),
        makeIdea({ id: 'a1', title: 'Zaimportowany stary', status: 'archived', createdAt: 1 }),
      ],
      500,
    );
    const file = new File([serializeBackup(backup)], 'kopia.json', { type: 'application/json' });
    await user.click(screen.getByRole('button', { name: 'Ustawienia' }));
    const settingsDialog = screen.getByRole('dialog', { name: 'Ustawienia' });

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

    await user.upload(fileInput, file);
    const backupSection = within(settingsDialog).getByRole('region', { name: 'Kopia zapasowa' });
    await user.click(await within(backupSection).findByRole('button', { name: 'Importuj' }));
    await within(backupSection).findByRole('status');
    await user.click(within(settingsDialog).getByRole('button', { name: 'Zamknij' }));

    const historyButton = await screen.findByRole('button', { name: 'Historia' });
    await user.click(historyButton);

    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    expect(
      within(dialog).getByRole('heading', { level: 2, name: 'Zaimportowany użyty' }),
    ).toBeDefined();
    expect(
      within(dialog).getByRole('heading', { level: 2, name: 'Zaimportowany stary' }),
    ).toBeDefined();
  });
});
