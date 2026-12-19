// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createIdeaService, createSettingsService } from '../app';
import { type Idea } from '../domain';
import {
  createInMemoryIdeaRepository,
  createInMemorySettingsRepository,
  type IdeaRepository,
} from '../storage';
import App from './App';

afterEach(cleanup);

function makeIdea(overrides: Partial<Idea> & Pick<Idea, 'id' | 'title' | 'createdAt'>): Idea {
  return {
    description: '',
    tags: [],
    color: 'sand',
    status: 'new',
    updatedAt: overrides.createdAt,
    pinnedAt: null,
    rank: null,
    ...overrides,
  };
}

function renderApp(repo: IdeaRepository = createInMemoryIdeaRepository()) {
  let seq = 0;
  const ideaService = createIdeaService({
    repo,
    now: () => ++seq,
    newId: () => `id-${seq}`,
  });

  render(
    <StrictMode>
      <App
        ideaService={ideaService}
        settingsService={createSettingsService({ repo: createInMemorySettingsRepository() })}
      />
    </StrictMode>,
  );

  return { ideaService };
}

async function openAddDialog(user: ReturnType<typeof userEvent.setup>) {
  const openButton = await screen.findByRole('button', { name: 'Dodaj pomysł' });
  await user.click(openButton);
  const dialog = screen.getByRole('dialog', { name: 'Nowy pomysł' }) as HTMLDialogElement;
  const titleInput = within(dialog).getByLabelText('Co ci wpadło do głowy?') as HTMLInputElement;
  return { openButton, dialog, titleInput };
}

describe('App', () => {
  it('T04-U1: shows empty board message and no cards when repository is empty', async () => {
    renderApp();

    expect(
      await screen.findByText('Tablica jest pusta. Kliknij „Dodaj”, żeby zapisać pierwszy pomysł.'),
    ).toBeDefined();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('T04-U2: saves an idea on Enter, clears title input, and restores focus to Add button', async () => {
    const user = userEvent.setup();
    renderApp();

    const { openButton, titleInput } = await openAddDialog(user);
    await user.type(titleInput, 'Apka do przepisów{Enter}');

    const heading = await screen.findByRole('heading', { level: 2, name: 'Apka do przepisów' });
    expect(heading).toBeDefined();
    expect(titleInput.value).toBe('');
    expect(document.activeElement).toBe(openButton);
  });

  it('T04-U3: shows validation error and marks title invalid on whitespace-only submit', async () => {
    const user = userEvent.setup();
    renderApp();

    const { dialog, titleInput } = await openAddDialog(user);
    await user.type(titleInput, '   {Enter}');

    const errorEl = await within(dialog).findByText('Wpisz tytuł pomysłu.');
    expect(errorEl).toBeDefined();
    expect(titleInput.getAttribute('aria-invalid')).toBe('true');
    expect(titleInput.getAttribute('aria-describedby')).toContain(errorEl.id);
    expect(document.activeElement).toBe(titleInput);
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('T04-RF3: clears validation error after submitting a valid title', async () => {
    const user = userEvent.setup();
    renderApp();

    const { dialog, titleInput } = await openAddDialog(user);
    await user.type(titleInput, '   {Enter}');
    expect(await within(dialog).findByText('Wpisz tytuł pomysłu.')).toBeDefined();

    await user.clear(titleInput);
    await user.type(titleInput, 'Dobry pomysł{Enter}');

    expect(await screen.findByRole('heading', { level: 2, name: 'Dobry pomysł' })).toBeDefined();
    expect(within(dialog).queryByText('Wpisz tytuł pomysłu.')).toBeNull();
    expect(titleInput.getAttribute('aria-invalid')).toBeNull();
  });

  it('T04-U4: saves optional description, normalized tags, and selected card color', async () => {
    const user = userEvent.setup();
    renderApp();

    const { openButton, dialog, titleInput } = await openAddDialog(user);
    const detailsToggle = within(dialog).getByRole('button', { name: 'Dodaj szczegóły' });
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('false');

    await user.click(detailsToggle);
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('true');

    await user.type(titleInput, 'Planer zakupów');
    await user.type(within(dialog).getByLabelText('Opis'), 'Lista zakupów');
    await user.type(within(dialog).getByLabelText('Tagi'), 'Web, AI, web');
    await user.click(within(dialog).getByRole('radio', { name: 'Mięta' }));
    await user.click(within(dialog).getByRole('button', { name: 'Dodaj pomysł' }));

    const article = await screen.findByRole('article');
    expect(article.classList.contains('card--mint')).toBe(true);
    expect(
      within(article).getByRole('heading', { level: 2, name: 'Planer zakupów' }),
    ).toBeDefined();
    expect(within(article).getByText('Lista zakupów')).toBeDefined();

    const tagItems = within(article).getAllByRole('listitem');
    expect(tagItems.map((item) => item.textContent)).toEqual(['#web', '#ai']);

    await user.click(openButton);
    expect(
      (within(dialog).getByRole('radio', { name: 'Piasek' }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('true');
  });

  it('T04-U5: renders ideas newest first (createdAt descending) under StrictMode', async () => {
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Starszy pomysł', createdAt: 1 }),
      makeIdea({ id: 'b', title: 'Nowszy pomysł', createdAt: 2 }),
    ]);

    renderApp(repo);

    const articles = await screen.findAllByRole('article');
    expect(articles).toHaveLength(2);
    const [firstCard, secondCard] = articles;
    expect(firstCard).toBeDefined();
    expect(secondCard).toBeDefined();
    expect(
      within(firstCard!).getByRole('heading', { level: 2, name: 'Nowszy pomysł' }),
    ).toBeDefined();
    expect(
      within(secondCard!).getByRole('heading', { level: 2, name: 'Starszy pomysł' }),
    ).toBeDefined();
  });

  it('T04-U6: shows read error alert and hides quick-add input and header actions when list() rejects', async () => {
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository(),
      list: () => Promise.reject(new Error('corrupt storage')),
    };

    renderApp(repo);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(
      'Nie udało się odczytać zapisanych pomysłów. Zapisane dane zostały nienaruszone.',
    );
    expect(screen.queryByLabelText('Co ci wpadło do głowy?')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Dodaj pomysł' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Historia/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ustawienia' })).toBeNull();
  });

  it('T04-U7: shows save error alert, preserves input text, and does not add a card when save() rejects', async () => {
    const user = userEvent.setup();
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository(),
      save: () => Promise.reject(new Error('quota')),
    };

    renderApp(repo);

    const { dialog, titleInput } = await openAddDialog(user);
    await user.type(titleInput, 'Ważny pomysł{Enter}');

    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Nie udało się zapisać pomysłu. Spróbuj ponownie.');
    expect(titleInput.value).toBe('Ważny pomysł');
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('T04-RF2: ignores a second submit while a save is already in progress', async () => {
    const user = userEvent.setup();
    const baseRepo = createInMemoryIdeaRepository();
    let resolveSave!: () => void;
    let saveCalls = 0;

    const repo: IdeaRepository = {
      ...baseRepo,
      save: (idea) => {
        saveCalls += 1;
        return new Promise<void>((resolve) => {
          resolveSave = () => {
            void baseRepo.save(idea).then(resolve);
          };
        });
      },
    };

    renderApp(repo);

    const { dialog, titleInput } = await openAddDialog(user);
    await user.type(titleInput, 'Jeden pomysł');
    await user.keyboard('{Enter}{Enter}');

    expect(saveCalls).toBe(1);
    expect(
      (within(dialog).getByRole('button', { name: 'Dodaj pomysł' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    resolveSave();

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(1);
    });
    expect(saveCalls).toBe(1);
  });

  it('T09-A1: shows Add and History buttons on start and hides title input from accessibility tree', async () => {
    renderApp();

    const addButton = await screen.findByRole('button', { name: 'Dodaj pomysł' });
    const historyButton = screen.getByRole('button', { name: 'Historia' });

    expect(addButton.textContent).toBe('Dodaj');
    expect(addButton.getAttribute('aria-haspopup')).toBe('dialog');
    expect(historyButton.getAttribute('aria-haspopup')).toBe('dialog');
    expect(screen.queryByRole('textbox', { name: 'Co ci wpadło do głowy?' })).toBeNull();
  });

  it('T09-A2: submitting in Add dialog closes it, shows status, adds card, and returns focus to Add button', async () => {
    const user = userEvent.setup();
    renderApp();

    const { openButton, dialog, titleInput } = await openAddDialog(user);
    expect(document.activeElement).toBe(titleInput);

    await user.type(titleInput, 'Szybki pomysł{Enter}');

    await waitFor(() => {
      expect(dialog.open).toBe(false);
    });
    expect(screen.getByRole('heading', { level: 2, name: 'Szybki pomysł' })).toBeDefined();
    expect(
      screen.getAllByRole('status').some((node) => node.textContent === 'Dodano pomysł.'),
    ).toBe(true);
    expect(document.activeElement).toBe(openButton);

    await user.click(openButton);
    expect(screen.queryByText('Dodano pomysł.')).toBeNull();
  });

  it('T09-A3: preserves draft after native close and clears draft on Cancel', async () => {
    const user = userEvent.setup();
    renderApp();

    const { openButton, dialog, titleInput } = await openAddDialog(user);
    await user.type(titleInput, 'Szkic pomysłu');

    act(() => {
      dialog.close();
    });
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(openButton);

    await user.click(openButton);
    expect(dialog.open).toBe(true);
    expect(titleInput.value).toBe('Szkic pomysłu');

    await user.click(within(dialog).getByRole('button', { name: 'Anuluj' }));
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(openButton);

    await user.click(openButton);
    expect(titleInput.value).toBe('');
  });

  it('T09-A4: keeps Add dialog open with alert and draft when save rejects', async () => {
    const user = userEvent.setup();
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository(),
      save: () => Promise.reject(new Error('quota')),
    };
    renderApp(repo);

    const { dialog, titleInput } = await openAddDialog(user);
    await user.type(titleInput, 'Nieudany zapis{Enter}');

    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Nie udało się zapisać pomysłu. Spróbuj ponownie.');
    expect(dialog.open).toBe(true);
    expect(titleInput.value).toBe('Nieudany zapis');
  });

  it('T12-U1: reloads the board when ideas change outside this tab (refresh)', async () => {
    const repo = createInMemoryIdeaRepository();
    const { ideaService } = renderApp(repo);
    const boardSection = await screen.findByRole('region', { name: 'Pomysły' });
    expect(within(boardSection).queryAllByRole('article')).toHaveLength(0);

    await repo.save(makeIdea({ id: 'other-tab', title: 'Z innej karty', createdAt: 50 }));
    act(() => {
      ideaService.refresh();
    });

    expect(
      await within(boardSection).findByRole('heading', { level: 2, name: 'Z innej karty' }),
    ).toBeDefined();
  });

  it('T12-U2: Cancel in Add dialog collapses the details section', async () => {
    const user = userEvent.setup();
    renderApp();

    const { openButton, dialog } = await openAddDialog(user);
    const toggle = within(dialog).getByRole('button', { name: 'Dodaj szczegóły' });
    await user.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    await user.click(within(dialog).getByRole('button', { name: 'Anuluj' }));
    await user.click(openButton);

    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('T15-U5: preserves manual card order after remounting App on the same repository', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Pierwszy', createdAt: 3 }),
      makeIdea({ id: 'b', title: 'Drugi', createdAt: 2 }),
      makeIdea({ id: 'c', title: 'Trzeci', createdAt: 1 }),
    ]);

    renderApp(repo);
    const boardBefore = await screen.findByRole('region', { name: 'Pomysły' });
    expect(
      within(boardBefore)
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(['Pierwszy', 'Drugi', 'Trzeci']);

    screen.getByRole('button', { name: 'Zmień kolejność: Trzeci' }).focus();
    await user.keyboard('{Home}');

    await waitFor(() => {
      expect(
        within(boardBefore)
          .getAllByRole('heading', { level: 2 })
          .map((h) => h.textContent),
      ).toEqual(['Trzeci', 'Pierwszy', 'Drugi']);
    });

    cleanup();
    renderApp(repo);

    const boardAfter = await screen.findByRole('region', { name: 'Pomysły' });
    expect(
      within(boardAfter)
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(['Trzeci', 'Pierwszy', 'Drugi']);
  });
});

describe('in-progress status on the board (T16)', () => {
  it('T16-U2: board with only inProgress ideas shows cards and filter bar, not the empty state', async () => {
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'p', title: 'Robię', createdAt: 1, status: 'inProgress' }),
      ]),
    );

    expect(await screen.findByRole('article', { name: 'Robię' })).toBeDefined();
    expect(screen.getByRole('search', { name: 'Filtry pomysłów' })).toBeDefined();
    expect(screen.queryByText(/Tablica jest pusta/)).toBeNull();
  });
});
