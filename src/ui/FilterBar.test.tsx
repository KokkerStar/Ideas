// @vitest-environment jsdom
import { StrictMode } from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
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

function makeSeedIdeas(): Idea[] {
  return [
    makeIdea({
      id: 'apka',
      title: 'Apka',
      status: 'new',
      tags: ['web', 'pwa'],
      createdAt: 3,
    }),
    makeIdea({
      id: 'zolw',
      title: 'Żółw',
      status: 'used',
      tags: ['zoo'],
      createdAt: 2,
    }),
    makeIdea({
      id: 'stary',
      title: 'Stary',
      status: 'archived',
      tags: ['web'],
      createdAt: 1,
    }),
  ];
}

function renderApp(repo: IdeaRepository = createInMemoryIdeaRepository(makeSeedIdeas())) {
  let seq = 100;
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

function cardTitles(): string[] {
  return screen.queryAllByRole('article').map((article) => {
    const heading = within(article).getByRole('heading', { level: 2 });
    return heading.textContent ?? '';
  });
}

describe('FilterBar & board filtering', () => {
  it('T06-U1: shows only new ideas on start, displays counter, and hides reset button', async () => {
    renderApp();

    await screen.findByRole('search', { name: 'Filtry pomysłów' });

    expect(cardTitles()).toEqual(['Apka']);
    expect(screen.getByText('Widoczne pomysły: 1 z 1').getAttribute('role')).toBe('status');
    expect(screen.queryByRole('button', { name: 'Wyczyść filtry' })).toBeNull();
    expect(screen.queryByLabelText('Pokaż')).toBeNull();
  });

  it('T06-U2: shows used and archived ideas in History dialog', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole('button', { name: 'Historia' }));

    const dialog = screen.getByRole('dialog', { name: 'Historia' });
    const usedSection = within(dialog).getByRole('region', { name: 'Wykorzystane (1)' });
    const archivedSection = within(dialog).getByRole('region', { name: 'Archiwum (1)' });

    expect(within(usedSection).getByRole('heading', { level: 2, name: 'Żółw' })).toBeDefined();
    expect(within(archivedSection).getByRole('heading', { level: 2, name: 'Stary' })).toBeDefined();
  });

  it('T06-U3: searches case- and diacritic-insensitively and restores list when cleared', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'apka', title: 'Apka', status: 'new', createdAt: 2 }),
        makeIdea({ id: 'zolw', title: 'Żółw', status: 'new', createdAt: 1 }),
      ]),
    );

    const searchInput = (await screen.findByLabelText('Szukaj')) as HTMLInputElement;

    await user.type(searchInput, 'zolw');
    expect(cardTitles()).toEqual(['Żółw']);

    await user.clear(searchInput);
    expect(cardTitles()).toEqual(['Apka', 'Żółw']);
  });

  it('T06-U4: clicking card tag filters new cards, focuses remove-tag button, and removing returns focus to Search', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'apka', title: 'Apka', status: 'new', tags: ['web', 'pwa'], createdAt: 2 }),
        makeIdea({ id: 'zolw', title: 'Żółw', status: 'new', tags: ['zoo'], createdAt: 1 }),
      ]),
    );

    const tagButton = await screen.findByRole('button', { name: 'Filtruj po tagu: web' });
    await user.click(tagButton);

    expect(cardTitles()).toEqual(['Apka']);
    expect(screen.getByText('Tag: #web')).toBeDefined();

    const removeTagButton = screen.getByRole('button', { name: 'Usuń filtr tagu: web' });
    expect(document.activeElement).toBe(removeTagButton);

    await user.click(removeTagButton);

    expect(cardTitles()).toEqual(['Apka', 'Żółw']);
    expect(screen.queryByText('Tag: #web')).toBeNull();
    expect(document.activeElement).toBe(screen.getByLabelText('Szukaj'));
  });

  it('T06-U5: shows empty-filter message and resets all filters with focus back to Search', async () => {
    const user = userEvent.setup();
    renderApp();

    const searchInput = (await screen.findByLabelText('Szukaj')) as HTMLInputElement;

    await user.type(searchInput, 'xyz');

    const boardSection = screen.getByRole('region', { name: 'Pomysły' });
    expect(within(boardSection).getByText('Żaden pomysł nie pasuje do filtrów.')).toBeDefined();

    await user.click(within(boardSection).getByRole('button', { name: 'Wyczyść filtry' }));

    expect(searchInput.value).toBe('');
    expect(cardTitles()).toEqual(['Apka']);
    expect(document.activeElement).toBe(searchInput);
  });

  it('T06-U10: hides filter bar on empty board and keeps T04 empty message', async () => {
    renderApp(createInMemoryIdeaRepository([]));

    expect(
      await screen.findByText('Tablica jest pusta. Kliknij „Dodaj”, żeby zapisać pierwszy pomysł.'),
    ).toBeDefined();
    expect(screen.queryByRole('search', { name: 'Filtry pomysłów' })).toBeNull();
  });

  it('T06-U6: disables Pick Random Idea button when no cards match filters', async () => {
    const user = userEvent.setup();
    renderApp();

    const searchInput = await screen.findByLabelText('Szukaj');
    await user.type(searchInput, 'xyz');

    const pickButton = screen.getByRole('button', { name: 'Losuj pomysł' }) as HTMLButtonElement;
    expect(pickButton.disabled).toBe(true);
  });

  it('T06-U7: picks the only visible card, adds card--picked, moves focus to article, and announces title', async () => {
    const user = userEvent.setup();
    renderApp();

    const searchInput = await screen.findByLabelText('Szukaj');
    await user.type(searchInput, 'apka');

    await user.click(screen.getByRole('button', { name: 'Losuj pomysł' }));

    const article = screen.getByRole('article');
    expect(article.classList.contains('card--picked')).toBe(true);
    expect(document.activeElement).toBe(article);

    const statusNodes = screen.getAllByRole('status');
    expect(statusNodes.some((node) => node.textContent === 'Wylosowano: Apka')).toBe(true);
  });

  it('T06-U8: never repeats the previous card across three consecutive picks with two visible cards', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'apka', title: 'Apka', status: 'new', createdAt: 2 }),
        makeIdea({ id: 'zolw', title: 'Żółw', status: 'new', createdAt: 1 }),
      ]),
    );

    const pickButton = await screen.findByRole('button', { name: 'Losuj pomysł' });
    const pickedTitles: string[] = [];

    for (let i = 0; i < 3; i += 1) {
      await user.click(pickButton);
      const pickedCard = screen
        .getAllByRole('article')
        .find((article) => article.classList.contains('card--picked'));
      expect(pickedCard).toBeDefined();
      expect(document.activeElement).toBe(pickedCard);
      const title = within(pickedCard!).getByRole('heading', { level: 2 }).textContent ?? '';
      pickedTitles.push(title);
    }

    expect(pickedTitles[1]).not.toBe(pickedTitles[0]);
    expect(pickedTitles[2]).not.toBe(pickedTitles[1]);
  });

  it('T06-RF: clears picked state and announcement when search query changes', async () => {
    const user = userEvent.setup();
    renderApp();

    const pickButton = await screen.findByRole('button', { name: 'Losuj pomysł' });
    await user.click(pickButton);

    expect(
      screen.getAllByRole('article').some((article) => article.classList.contains('card--picked')),
    ).toBe(true);

    const searchInput = screen.getByLabelText('Szukaj');
    await user.type(searchInput, 'a');

    expect(
      screen.getAllByRole('article').some((article) => article.classList.contains('card--picked')),
    ).toBe(false);
    expect(screen.queryByText(/^Wylosowano:/)).toBeNull();
  });

  it('T06-U9: archiving active card removes it from board, restores focus to board section, and updates counter', async () => {
    const user = userEvent.setup();
    renderApp(
      createInMemoryIdeaRepository([
        makeIdea({ id: 'apka', title: 'Apka', status: 'new', createdAt: 3 }),
        makeIdea({ id: 'zolw', title: 'Żółw', status: 'new', createdAt: 2 }),
        makeIdea({ id: 'stary', title: 'Stary', status: 'archived', createdAt: 1 }),
      ]),
    );

    const statusSelect = (await screen.findByLabelText('Status: Apka')) as HTMLSelectElement;
    await user.selectOptions(statusSelect, 'archived');

    await waitFor(() => {
      expect(cardTitles()).toEqual(['Żółw']);
    });

    const boardSection = screen.getByRole('region', { name: 'Pomysły' });
    expect(document.activeElement).toBe(boardSection);
    expect(screen.getByText('Widoczne pomysły: 1 z 1').getAttribute('role')).toBe('status');
    expect(screen.getByRole('button', { name: 'Historia' })).toBeDefined();
  });

  it('T06-RF: archiving a picked card clears picked announcement and moves focus to board section', async () => {
    const user = userEvent.setup();
    renderApp();

    const searchInput = await screen.findByLabelText('Szukaj');
    await user.type(searchInput, 'apka');
    await user.click(screen.getByRole('button', { name: 'Losuj pomysł' }));
    expect(screen.getByText('Wylosowano: Apka')).toBeDefined();

    const statusSelect = screen.getByLabelText('Status: Apka') as HTMLSelectElement;
    await user.selectOptions(statusSelect, 'archived');

    await waitFor(() => {
      expect(cardTitles()).toEqual([]);
    });

    expect(screen.queryByText(/^Wylosowano:/)).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Pomysły' }));
  });

  it('T12-U3: keeps the "Wylosowano" live region mounted (empty) before the first pick', async () => {
    const user = userEvent.setup();
    renderApp();

    await screen.findByLabelText('Szukaj');
    const region = document.querySelector('.filter-bar__picked');
    expect(region).not.toBeNull();
    expect(region!.getAttribute('role')).toBe('status');
    expect(region!.textContent).toBe('');

    await user.click(screen.getByRole('button', { name: 'Losuj pomysł' }));

    expect(document.querySelector('.filter-bar__picked')).toBe(region);
    expect(region!.textContent).toMatch(/^Wylosowano: /);
  });
});

const PICK_ONE = 'Losuj pomysł';
const PICK_AGAIN = 'Losuj ponownie';

function twoIdeas(): Idea[] {
  return [
    makeIdea({ id: 'apka', title: 'Apka', createdAt: 2 }),
    makeIdea({ id: 'zolw', title: 'Żółw', createdAt: 1 }),
  ];
}

function pickedCard(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.card--picked');
}

function pickedTitle(): string | null {
  return pickedCard()?.querySelector('h2')?.textContent ?? null;
}

async function renderAndPick(ideas: Idea[] = twoIdeas()) {
  const user = userEvent.setup();
  const repo = createInMemoryIdeaRepository(ideas);
  renderApp(repo);
  await user.click(await screen.findByRole('button', { name: PICK_ONE }));
  expect(pickedCard()).not.toBeNull();
  return { user, repo };
}

function closePickButton(): HTMLElement {
  return screen.getByRole('button', { name: /^Zamknij wylosowany pomysł: / });
}

function expectPickClosed() {
  expect(pickedCard()).toBeNull();
  expect(screen.queryByRole('button', { name: /^Zamknij wylosowany pomysł: / })).toBeNull();
  expect(screen.queryByRole('button', { name: PICK_AGAIN })).toBeNull();
  const region = document.querySelector('.filter-bar__picked');
  expect(region).not.toBeNull();
  expect(region!.textContent).toBe('');
}

describe('T18 closing the picked idea', () => {
  it('T18-U1: close button hides the pick, keeps the board and data, and focuses the pick button', async () => {
    const { user, repo } = await renderAndPick();
    const before = await repo.list();

    await user.click(closePickButton());

    expectPickClosed();
    expect(cardTitles()).toEqual(['Apka', 'Żółw']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: PICK_ONE }));
    expect(await repo.list()).toEqual(before);
  });

  it('T18-U2: Escape closes the pick and keeps the empty live region mounted', async () => {
    const { user, repo } = await renderAndPick();
    const before = await repo.list();
    const region = document.querySelector('.filter-bar__picked');

    await user.keyboard('{Escape}');

    expectPickClosed();
    expect(document.querySelector('.filter-bar__picked')).toBe(region);
    expect(cardTitles()).toEqual(['Apka', 'Żółw']);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: PICK_ONE }));
    expect(await repo.list()).toEqual(before);
  });

  it('T18-U3: Escape in the edit dialog closes only the dialog; the next one closes the pick', async () => {
    const { user } = await renderAndPick();
    await user.click(within(pickedCard()!).getByRole('button', { name: /^Edytuj: / }));
    expect(document.querySelector('dialog[open]')).not.toBeNull();

    await user.keyboard('{Escape}');
    expect(document.querySelector('dialog[open]')).toBeNull();
    expect(pickedCard()).not.toBeNull();

    await user.keyboard('{Escape}');
    expectPickClosed();
  });

  it('T18-U4: Escape in the search field keeps the pick', async () => {
    const { user } = await renderAndPick();
    await user.click(screen.getByLabelText('Szukaj'));

    await user.keyboard('{Escape}');

    expect(pickedCard()).not.toBeNull();
  });

  it('T18-U5: pick again moves the pick and focus to the other card', async () => {
    const { user } = await renderAndPick();
    const first = pickedTitle();

    await user.click(screen.getByRole('button', { name: PICK_AGAIN }));

    expect(pickedTitle()).not.toBe(first);
    expect(document.activeElement).toBe(pickedCard());
  });

  it('T18-U6: the next pick after closing skips the card just closed', async () => {
    const { user } = await renderAndPick();

    for (let i = 0; i < 6; i += 1) {
      const closed = pickedTitle();
      await user.click(closePickButton());
      await user.click(screen.getByRole('button', { name: PICK_ONE }));
      expect(pickedTitle()).not.toBe(closed);
      expect(document.activeElement).toBe(pickedCard());
    }
  });

  it('T18-U7: a single visible card can be closed but not picked again from the card', async () => {
    await renderAndPick([makeIdea({ id: 'apka', title: 'Apka' })]);

    expect(closePickButton()).toBeDefined();
    expect(screen.queryByRole('button', { name: PICK_AGAIN })).toBeNull();
  });

  it('T18-U8: closing the pick during delete confirmation keeps the question and the idea', async () => {
    const { user, repo } = await renderAndPick();
    await user.click(within(pickedCard()!).getByRole('button', { name: /^Usuń: / }));

    await user.click(closePickButton());

    expectPickClosed();
    expect(screen.getByText('Usunąć ten pomysł? Tej operacji nie można cofnąć.')).toBeDefined();
    expect(await repo.list()).toHaveLength(2);
  });
});
