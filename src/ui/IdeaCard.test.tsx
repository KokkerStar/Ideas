// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createIdeaService, createSettingsService } from '../app';
import { type Idea } from '../domain';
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
    rank: null,
    ...overrides,
  };
}

function renderApp(repo: IdeaRepository) {
  let seq = 10;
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

describe('IdeaCard', () => {
  it('T05-U1: edits title in place, saves changes, and restores focus to Edit button', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    expect(titleInput.value).toBe('Apka');
    expect(document.activeElement).toBe(titleInput);

    await user.clear(titleInput);
    await user.type(titleInput, 'Apka 2');
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz zmiany' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Apka 2' })).toBeDefined();
    const editButton = screen.getByRole('button', { name: 'Edytuj: Apka 2' });
    expect(document.activeElement).toBe(editButton);
  });

  it('T05-U2: shows validation error on empty title and restores old title on cancel', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    await user.clear(titleInput);
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz zmiany' }));

    expect(await within(dialog).findByText('Wpisz tytuł pomysłu.')).toBeDefined();
    expect(titleInput.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(titleInput);

    await user.click(within(dialog).getByRole('button', { name: 'Anuluj' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Apka' })).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edytuj: Apka' }));
  });

  it('T14-U3: Escape in description and close button discard changes, skip save, and restore focus', async () => {
    const user = userEvent.setup();
    const baseRepo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Apka', description: 'Stary opis' }),
    ]);
    const saveSpy = vi.fn(baseRepo.save);
    const repo: IdeaRepository = { ...baseRepo, save: saveSpy };
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    const descriptionInput = within(dialog).getByLabelText('Opis') as HTMLTextAreaElement;
    await user.type(titleInput, ' zmienione');
    await user.click(descriptionInput);
    await user.type(descriptionInput, ' dopisane');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Edytuj pomysł' })).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Apka' })).toBeDefined();
    expect(screen.getByText('Stary opis')).toBeDefined();
    expect(saveSpy).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edytuj: Apka' }));

    await user.click(screen.getByRole('button', { name: 'Edytuj: Apka' }));
    const reopenedDialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    await user.type(within(reopenedDialog).getByLabelText('Tytuł'), ' znowu');
    await user.click(within(reopenedDialog).getByRole('button', { name: 'Zamknij' }));

    expect(screen.queryByRole('dialog', { name: 'Edytuj pomysł' })).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Apka' })).toBeDefined();
    expect(saveSpy).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edytuj: Apka' }));
  });

  it('T05-U4: edits tags and card color and updates rendered card', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Apka', color: 'sand' }),
    ]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    const tagsInput = within(dialog).getByLabelText('Tagi');
    await user.type(tagsInput, 'web, Nowy');
    await user.click(within(dialog).getByRole('radio', { name: 'Niebo' }));
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz zmiany' }));

    await waitFor(() => {
      expect(screen.getByRole('article').classList.contains('card--sky')).toBe(true);
    });

    const tagItems = within(screen.getByRole('article')).getAllByRole('listitem');
    expect(tagItems.map((item) => item.textContent)).toEqual(['#web', '#nowy']);
  });

  it('T05-U5: changes status to used via select, displays badge in History, and persists to repo', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    const statusSelect = (await screen.findByLabelText('Status: Apka')) as HTMLSelectElement;
    await user.selectOptions(statusSelect, 'used');

    await user.click(await screen.findByRole('button', { name: 'Historia' }));
    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    const article = within(dialog).getByRole('article');
    expect(
      await within(article).findByText('Wykorzystany', { selector: ':not(option)' }),
    ).toBeDefined();
    expect((await repo.list())[0]?.status).toBe('used');
  });

  it('T05-U6: changes status to archived, applies card--archived class and displays badge in History', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    const statusSelect = (await screen.findByLabelText('Status: Apka')) as HTMLSelectElement;
    await user.selectOptions(statusSelect, 'archived');

    await user.click(await screen.findByRole('button', { name: 'Historia' }));
    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    const article = await within(dialog).findByRole('article');
    await waitFor(() => {
      expect(article.classList.contains('card--archived')).toBe(true);
    });
    expect(within(article).getByText('Archiwum', { selector: ':not(option)' })).toBeDefined();
  });

  it('T05-U7: confirms deletion with focus on Cancel, deletes on confirm, and moves focus to board section', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Usuń: Apka' }));

    const article = screen.getByRole('article');
    expect(
      within(article).getByText('Usunąć ten pomysł? Tej operacji nie można cofnąć.'),
    ).toBeDefined();
    const cancelButton = within(article).getByRole('button', { name: 'Anuluj' });
    expect(document.activeElement).toBe(cancelButton);

    await user.click(within(article).getByRole('button', { name: 'Usuń na stałe' }));

    await waitFor(() => {
      expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
    expect(await repo.list()).toEqual([]);
    const boardSection = screen.getByRole('region', { name: 'Pomysły' });
    expect(document.activeElement).toBe(boardSection);
  });

  it('T05-U8: cancels deletion, keeps card, and restores focus to Delete button', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Usuń: Apka' }));
    await user.click(screen.getByRole('button', { name: 'Anuluj' }));

    expect(screen.getByRole('heading', { level: 2, name: 'Apka' })).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Usuń: Apka' }));
  });

  it('T05-U9: shows delete error alert and keeps card when repo.remove rejects', async () => {
    const user = userEvent.setup();
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]),
      remove: () => Promise.reject(new Error('storage error')),
    };
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Usuń: Apka' }));
    await user.click(screen.getByRole('button', { name: 'Usuń na stałe' }));

    const article = screen.getByRole('article');
    const alert = await within(article).findByRole('alert');
    expect(alert.textContent).toContain('Nie udało się usunąć pomysłu. Spróbuj ponownie.');
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('T05-U10: shows missing idea alert when status is changed on an idea removed externally', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    const statusSelect = (await screen.findByLabelText('Status: Apka')) as HTMLSelectElement;
    await repo.remove('a');

    await user.selectOptions(statusSelect, 'used');

    const article = screen.getByRole('article');
    const alert = await within(article).findByRole('alert');
    expect(alert.textContent).toContain('Ten pomysł już nie istnieje. Odśwież stronę.');
  });

  it('T05-RF1: preserves unsaved edit text on card A when card B status changes', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Karta A', createdAt: 2 }),
      makeIdea({ id: 'b', title: 'Karta B', createdAt: 1 }),
    ]);
    const { ideaService } = renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Karta A' }));
    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    const titleInputA = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    await user.type(titleInputA, ' w trakcie');

    await act(async () => {
      await ideaService.update('b', { status: 'used' });
    });

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(1);
    });

    expect(titleInputA.value).toBe('Karta A w trakcie');
  });

  it('T05-RF2: ignores double click on permanent delete while removal is in progress', async () => {
    const user = userEvent.setup();
    const baseRepo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    let resolveRemove!: () => void;
    const removeSpy = vi.fn(
      (id: string) =>
        new Promise<void>((resolve) => {
          resolveRemove = () => {
            void baseRepo.remove(id).then(resolve);
          };
        }),
    );
    const repo: IdeaRepository = { ...baseRepo, remove: removeSpy };
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Usuń: Apka' }));
    const confirmButton = screen.getByRole('button', {
      name: 'Usuń na stałe',
    }) as HTMLButtonElement;

    await user.dblClick(confirmButton);

    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(confirmButton.disabled).toBe(true);

    resolveRemove();
    await waitFor(() => {
      expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });

  it('T05-RF3: does not call repo.save on initial render or selecting the same status', async () => {
    const user = userEvent.setup();
    const baseRepo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Apka', status: 'new' }),
    ]);
    const saveSpy = vi.fn(baseRepo.save);
    const repo: IdeaRepository = { ...baseRepo, save: saveSpy };
    renderApp(repo);

    const statusSelect = (await screen.findByLabelText('Status: Apka')) as HTMLSelectElement;
    expect(saveSpy).not.toHaveBeenCalled();

    await user.selectOptions(statusSelect, 'new');
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('shows save error alert in edit mode and preserves input when repo.save rejects', async () => {
    const user = userEvent.setup();
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]),
      save: () => Promise.reject(new Error('quota')),
    };
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));
    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    await user.clear(titleInput);
    await user.type(titleInput, 'Nowy tytuł');
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz zmiany' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Nie udało się zapisać zmian. Spróbuj ponownie.');
    expect(titleInput.value).toBe('Nowy tytuł');
  });

  it('T14-U1: opens Edit dialog with focus on Title while card stays visible in view mode', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Apka', description: 'Krótki opis' }),
    ]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' }) as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    expect(titleInput.value).toBe('Apka');
    expect(document.activeElement).toBe(titleInput);

    const article = screen.getByRole('article');
    expect(within(article).getByRole('heading', { level: 2, name: 'Apka' })).toBeDefined();
    expect(within(article).getByText('Krótki opis', { selector: 'p' })).toBeDefined();
  });

  it('T14-U2: saves edited title, closes dialog, updates card and repo, and focuses Edit button', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    await user.clear(titleInput);
    await user.type(titleInput, 'Apka 2');
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz zmiany' }));

    expect(screen.queryByRole('dialog', { name: 'Edytuj pomysł' })).toBeNull();
    expect(await screen.findByRole('heading', { level: 2, name: 'Apka 2' })).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edytuj: Apka 2' }));
    expect((await repo.list())[0]?.title).toBe('Apka 2');
  });

  it('T14-U4: keeps Edit dialog open with validation error and focus on Title when title is empty', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' }) as HTMLDialogElement;
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    await user.clear(titleInput);
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz zmiany' }));

    expect(dialog.open).toBe(true);
    expect(await within(dialog).findByText('Wpisz tytuł pomysłu.')).toBeDefined();
    expect(titleInput.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(titleInput);
  });

  it('T14-U5: keeps Edit dialog open with alert and input value when repo.save rejects', async () => {
    const user = userEvent.setup();
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]),
      save: () => Promise.reject(new Error('storage error')),
    };
    renderApp(repo);

    await user.click(await screen.findByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' }) as HTMLDialogElement;
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    await user.clear(titleInput);
    await user.type(titleInput, 'Niezapisany tytuł');
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz zmiany' }));

    expect(dialog.open).toBe(true);
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain('Nie udało się zapisać zmian. Spróbuj ponownie.');
    expect(titleInput.value).toBe('Niezapisany tytuł');
  });

  it('T14-RF1: focuses board section when saving edit hides card from active search filter', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Apka' })]);
    renderApp(repo);

    const searchInput = await screen.findByLabelText('Szukaj');
    await user.type(searchInput, 'Apka');
    await user.click(screen.getByRole('button', { name: 'Edytuj: Apka' }));

    const dialog = screen.getByRole('dialog', { name: 'Edytuj pomysł' });
    const titleInput = within(dialog).getByLabelText('Tytuł') as HTMLInputElement;
    await user.clear(titleInput);
    await user.type(titleInput, 'Zupełnie inny');
    await user.click(within(dialog).getByRole('button', { name: 'Zapisz zmiany' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Edytuj pomysł' })).toBeNull();
      expect(screen.queryAllByRole('article')).toHaveLength(0);
    });
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Pomysły' }));
  });
});

describe('pin button (T13)', () => {
  function boardTitles(): string[] {
    const board = screen.getByRole('region', { name: 'Pomysły' });
    return within(board)
      .getAllByRole('article')
      .map((article) => within(article).getByRole('heading', { level: 2 }).textContent ?? '');
  }

  it('T13-U1: pinning the oldest idea moves it to the top, updates the button and keeps focus', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'a', title: 'Najnowszy', createdAt: 3 }),
        makeIdea({ id: 'b', title: 'Środkowy', createdAt: 2 }),
        makeIdea({ id: 'c', title: 'Najstarszy', createdAt: 1 }),
      ]),
    );

    const pinButton = await screen.findByRole('button', { name: 'Przypnij: Najstarszy' });
    expect(pinButton.getAttribute('aria-pressed')).toBe('false');
    await user.click(pinButton);

    await waitFor(() => {
      expect(boardTitles()).toEqual(['Najstarszy', 'Najnowszy', 'Środkowy']);
    });
    const unpinButton = screen.getByRole('button', { name: 'Odepnij: Najstarszy' });
    expect(unpinButton.getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(unpinButton);
  });

  it('T13-U2: unpinning returns the card to its date position', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'a', title: 'Najnowszy', createdAt: 3 }),
        makeIdea({ id: 'c', title: 'Najstarszy', createdAt: 1, pinnedAt: 9 }),
      ]),
    );

    expect((await screen.findAllByRole('article')).length).toBe(2);
    expect(boardTitles()).toEqual(['Najstarszy', 'Najnowszy']);
    await user.click(screen.getByRole('button', { name: 'Odepnij: Najstarszy' }));

    await waitFor(() => {
      expect(boardTitles()).toEqual(['Najnowszy', 'Najstarszy']);
    });
  });

  it('T13-U3: cards in History have no pin button', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([makeIdea({ id: 'u', title: 'Użyty', status: 'used' })]),
    );

    await user.click(await screen.findByRole('button', { name: 'Historia' }));
    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    expect(within(dialog).getByRole('article')).toBeDefined();
    expect(within(dialog).queryByRole('button', { name: /^(Przypnij|Odepnij):/ })).toBeNull();
  });
});

describe('manual reorder handle and keyboard (T15)', () => {
  function boardTitles(): string[] {
    const board = screen.getByRole('region', { name: 'Pomysły' });
    return within(board)
      .getAllByRole('article')
      .map((article) => within(article).getByRole('heading', { level: 2 }).textContent ?? '');
  }

  it('T15-U1: ArrowUp on handle moves card up, keeps focus on handle, and announces new position', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'a', title: 'A', createdAt: 3 }),
        makeIdea({ id: 'b', title: 'B', createdAt: 2 }),
        makeIdea({ id: 'c', title: 'C', createdAt: 1 }),
      ]),
    );

    expect((await screen.findAllByRole('article')).length).toBe(3);
    expect(boardTitles()).toEqual(['A', 'B', 'C']);

    const handleC = screen.getByRole('button', { name: 'Zmień kolejność: C' });
    handleC.focus();
    await user.keyboard('{ArrowUp}');

    await waitFor(() => {
      expect(boardTitles()).toEqual(['A', 'C', 'B']);
    });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zmień kolejność: C' }));
    const statuses = screen.getAllByRole('status');
    expect(statuses.some((el) => el.textContent === 'Przeniesiono: C, miejsce 2 z 3.')).toBe(true);
  });

  it('T15-U2: Home moves card to first and End moves card to last while keeping focus on handle', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'a', title: 'A', createdAt: 3 }),
        makeIdea({ id: 'b', title: 'B', createdAt: 2 }),
        makeIdea({ id: 'c', title: 'C', createdAt: 1 }),
      ]),
    );

    expect((await screen.findAllByRole('article')).length).toBe(3);

    screen.getByRole('button', { name: 'Zmień kolejność: C' }).focus();
    await user.keyboard('{Home}');

    await waitFor(() => {
      expect(boardTitles()).toEqual(['C', 'A', 'B']);
    });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zmień kolejność: C' }));

    await user.keyboard('{End}');

    await waitFor(() => {
      expect(boardTitles()).toEqual(['A', 'B', 'C']);
    });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zmień kolejność: C' }));
  });

  it('T15-U3: ArrowUp on first unpinned card below pinned zone does nothing and skips saveMany', async () => {
    const user = userEvent.setup();
    const baseRepo = createInMemoryIdeaRepository([
      makeIdea({ id: 'p', title: 'P', createdAt: 1, pinnedAt: 50 }),
      makeIdea({ id: 'a', title: 'A', createdAt: 3 }),
      makeIdea({ id: 'b', title: 'B', createdAt: 2 }),
    ]);
    const saveManySpy = vi.fn(baseRepo.saveMany);
    renderApp({ ...baseRepo, saveMany: saveManySpy });

    expect((await screen.findAllByRole('article')).length).toBe(3);
    expect(boardTitles()).toEqual(['P', 'A', 'B']);

    screen.getByRole('button', { name: 'Zmień kolejność: A' }).focus();
    await user.keyboard('{ArrowUp}');

    expect(boardTitles()).toEqual(['P', 'A', 'B']);
    expect(saveManySpy).not.toHaveBeenCalled();
    const statuses = screen.queryAllByRole('status');
    expect(statuses.some((el) => el.textContent?.includes('Przeniesiono:'))).toBe(false);
  });

  it('T15-U4: hides reorder handle in History and on a board with only one visible card', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'n', title: 'Jedyny', createdAt: 2 }),
        makeIdea({ id: 'u', title: 'Użyty', status: 'used', createdAt: 1 }),
      ]),
    );

    expect((await screen.findAllByRole('article')).length).toBe(1);
    expect(screen.queryByRole('button', { name: /^Zmień kolejność:/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Historia' }));
    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    expect(within(dialog).getByRole('article')).toBeDefined();
    expect(within(dialog).queryByRole('button', { name: /^Zmień kolejność:/ })).toBeNull();
  });
});

describe('in-progress status (T16)', () => {
  it('T16-U1: changing status to "W trakcie" keeps the card on the board with badge, pin and handle; not in History', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([
      makeIdea({ id: 'a', title: 'Apka', createdAt: 2 }),
      makeIdea({ id: 'b', title: 'Blog', createdAt: 1 }),
    ]);
    renderApp(repo);

    const statusSelect = (await screen.findByLabelText('Status: Apka')) as HTMLSelectElement;
    expect(Array.from(statusSelect.options).map((option) => option.textContent)).toEqual([
      'Nowy',
      'W trakcie',
      'Wykorzystany',
      'Archiwum',
    ]);
    await user.selectOptions(statusSelect, 'inProgress');

    await waitFor(async () => {
      expect((await repo.list()).find((idea) => idea.id === 'a')?.status).toBe('inProgress');
    });
    const board = screen.getByRole('region', { name: 'Pomysły' });
    const article = within(board).getByRole('article', { name: 'Apka' });
    expect(within(article).getByText('W trakcie', { selector: ':not(option)' })).toBeDefined();
    expect(within(article).getByRole('button', { name: 'Przypnij: Apka' })).toBeDefined();
    expect(within(article).getByRole('button', { name: 'Zmień kolejność: Apka' })).toBeDefined();

    await user.click(screen.getByRole('button', { name: 'Historia' }));
    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    expect(within(dialog).queryByRole('article', { name: 'Apka' })).toBeNull();
  });
});
