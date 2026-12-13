// @vitest-environment jsdom
import { StrictMode } from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createIdeaService } from '../app';
import { type Idea } from '../domain';
import { createInMemoryIdeaRepository, type IdeaRepository } from '../storage';
import App from './App';

afterEach(cleanup);

function makeIdea(overrides: Partial<Idea> & Pick<Idea, 'id' | 'title' | 'createdAt'>): Idea {
  return {
    description: '',
    tags: [],
    color: 'sand',
    status: 'new',
    updatedAt: overrides.createdAt,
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
      <App ideaService={ideaService} />
    </StrictMode>,
  );

  return { ideaService };
}

describe('App', () => {
  it('T04-U1: shows empty board message and no cards when repository is empty', async () => {
    renderApp();

    expect(
      await screen.findByText('Tablica jest pusta. Zapisz pierwszy pomysł w polu powyżej.'),
    ).toBeDefined();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('T04-U2: saves an idea on Enter, clears title input, and restores focus to it', async () => {
    const user = userEvent.setup();
    renderApp();

    const titleInput = (await screen.findByLabelText('Co ci wpadło do głowy?')) as HTMLInputElement;
    await user.type(titleInput, 'Apka do przepisów{Enter}');

    const heading = await screen.findByRole('heading', { level: 2, name: 'Apka do przepisów' });
    expect(heading).toBeDefined();
    expect(titleInput.value).toBe('');
    expect(document.activeElement).toBe(titleInput);
  });

  it('T04-U3: shows validation error and marks title invalid on whitespace-only submit', async () => {
    const user = userEvent.setup();
    renderApp();

    const titleInput = (await screen.findByLabelText('Co ci wpadło do głowy?')) as HTMLInputElement;
    await user.type(titleInput, '   {Enter}');

    const errorEl = await screen.findByText('Wpisz tytuł pomysłu.');
    expect(errorEl).toBeDefined();
    expect(titleInput.getAttribute('aria-invalid')).toBe('true');
    expect(titleInput.getAttribute('aria-describedby')).toContain(errorEl.id);
    expect(document.activeElement).toBe(titleInput);
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });

  it('T04-RF3: clears validation error after submitting a valid title', async () => {
    const user = userEvent.setup();
    renderApp();

    const titleInput = (await screen.findByLabelText('Co ci wpadło do głowy?')) as HTMLInputElement;
    await user.type(titleInput, '   {Enter}');
    expect(await screen.findByText('Wpisz tytuł pomysłu.')).toBeDefined();

    await user.clear(titleInput);
    await user.type(titleInput, 'Dobry pomysł{Enter}');

    expect(await screen.findByRole('heading', { level: 2, name: 'Dobry pomysł' })).toBeDefined();
    expect(screen.queryByText('Wpisz tytuł pomysłu.')).toBeNull();
    expect(titleInput.getAttribute('aria-invalid')).toBeNull();
  });

  it('T04-U4: saves optional description, normalized tags, and selected card color', async () => {
    const user = userEvent.setup();
    renderApp();

    const titleInput = await screen.findByLabelText('Co ci wpadło do głowy?');
    const detailsToggle = screen.getByRole('button', { name: 'Dodaj szczegóły' });
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('false');

    await user.click(detailsToggle);
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('true');

    await user.type(titleInput, 'Planer zakupów');
    await user.type(screen.getByLabelText('Opis'), 'Lista zakupów');
    await user.type(screen.getByLabelText('Tagi'), 'Web, AI, web');
    await user.click(screen.getByRole('radio', { name: 'Mięta' }));
    await user.click(screen.getByRole('button', { name: 'Dodaj pomysł' }));

    const article = await screen.findByRole('article');
    expect(article.classList.contains('card--mint')).toBe(true);
    expect(
      within(article).getByRole('heading', { level: 2, name: 'Planer zakupów' }),
    ).toBeDefined();
    expect(within(article).getByText('Lista zakupów')).toBeDefined();

    const tagItems = within(article).getAllByRole('listitem');
    expect(tagItems.map((item) => item.textContent)).toEqual(['#web', '#ai']);

    expect((screen.getByRole('radio', { name: 'Piasek' }) as HTMLInputElement).checked).toBe(true);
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

  it('T04-U6: shows read error alert and hides quick-add input when list() rejects', async () => {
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
  });

  it('T04-U7: shows save error alert, preserves input text, and does not add a card when save() rejects', async () => {
    const user = userEvent.setup();
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository(),
      save: () => Promise.reject(new Error('quota')),
    };

    renderApp(repo);

    const titleInput = (await screen.findByLabelText('Co ci wpadło do głowy?')) as HTMLInputElement;
    await user.type(titleInput, 'Ważny pomysł{Enter}');

    const alert = await screen.findByRole('alert');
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

    const titleInput = (await screen.findByLabelText('Co ci wpadło do głowy?')) as HTMLInputElement;
    await user.type(titleInput, 'Jeden pomysł');
    await user.keyboard('{Enter}{Enter}');

    expect(saveCalls).toBe(1);
    expect(
      (screen.getByRole('button', { name: 'Dodaj pomysł' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    resolveSave();

    await waitFor(() => {
      expect(screen.getAllByRole('article')).toHaveLength(1);
    });
    expect(saveCalls).toBe(1);
  });
});
