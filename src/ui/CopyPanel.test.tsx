// @vitest-environment jsdom
import { StrictMode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseBackup, type Idea } from '../domain';
import { CopyPanel } from './CopyPanel';

const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

afterEach(() => {
  vi.restoreAllMocks();
  if (originalClipboardDescriptor !== undefined) {
    Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
  } else {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
      writable: true,
    });
  }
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

function renderCopyPanel(ideas: readonly Idea[]) {
  return render(
    <StrictMode>
      <CopyPanel ideas={ideas} />
    </StrictMode>,
  );
}

describe('CopyPanel', () => {
  it('T10-C1: copies all ideas as valid importable JSON backup and shows pluralized status', async () => {
    const user = userEvent.setup();
    const ideas: Idea[] = [
      makeIdea({
        id: 'a',
        title: 'Pierwszy pomysł',
        description: 'Krótki opis',
        tags: ['web'],
        status: 'new',
        createdAt: 200,
        updatedAt: 200,
      }),
      makeIdea({
        id: 'b',
        title: 'Zarchiwizowany',
        status: 'archived',
        createdAt: 100,
        updatedAt: 100,
      }),
    ];
    renderCopyPanel(ideas);

    await user.click(screen.getByRole('button', { name: 'Kopiuj jako JSON' }));

    const status = await screen.findByRole('status');
    expect(status.textContent).toBe('Skopiowano 2 pomysły jako JSON.');

    const clipboardText = await navigator.clipboard.readText();
    const parsed = parseBackup(clipboardText);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.ideas).toEqual(ideas);
    }
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Tekst do skopiowania' })).toBeNull();
  });

  it('T10-C2: copies all ideas as Markdown and shows status', async () => {
    const user = userEvent.setup();
    const ideas: Idea[] = [
      makeIdea({ id: 'a', title: 'Nowy pomysł', description: 'Opis', tags: ['mobile'] }),
    ];
    renderCopyPanel(ideas);

    await user.click(screen.getByRole('button', { name: 'Kopiuj jako Markdown' }));

    const status = await screen.findByRole('status');
    expect(status.textContent).toBe('Skopiowano 1 pomysł jako Markdown.');

    const clipboardText = await navigator.clipboard.readText();
    expect(clipboardText.startsWith('# Ideas — pomysły (')).toBe(true);
    expect(clipboardText).toContain('### Nowy pomysł');
    expect(clipboardText).toContain('Tagi: mobile');
  });

  it('T10-C3: shows alert and focused, selected readOnly textarea when navigator.clipboard is missing', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    const ideas: Idea[] = [makeIdea({ id: 'a', title: 'Pomysł bez schowka' })];
    renderCopyPanel(ideas);

    await user.click(screen.getByRole('button', { name: 'Kopiuj jako JSON' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(
      'Nie udało się skopiować do schowka. Zaznaczyliśmy tekst poniżej — skopiuj go ręcznie (Ctrl+C albo „Kopiuj” w menu).',
    );

    const textarea = screen.getByRole('textbox', {
      name: 'Tekst do skopiowania',
    }) as HTMLTextAreaElement;
    expect(textarea.readOnly).toBe(true);
    expect(document.activeElement).toBe(textarea);
    expect(textarea.selectionStart).toBe(0);
    expect(textarea.selectionEnd).toBe(textarea.value.length);

    const parsed = parseBackup(textarea.value);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.ideas).toEqual(ideas);
    }
  });

  it('T10-C4: shows fallback when writeText rejects, then removes fallback and shows status on subsequent success', async () => {
    const user = userEvent.setup();
    const writeSpy = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockRejectedValueOnce(new Error('denied'));
    const ideas: Idea[] = [
      makeIdea({ id: 'a', title: 'Jeden' }),
      makeIdea({ id: 'b', title: 'Dwa' }),
      makeIdea({ id: 'c', title: 'Trzy' }),
      makeIdea({ id: 'd', title: 'Cztery' }),
      makeIdea({ id: 'e', title: 'Pięć' }),
    ];
    renderCopyPanel(ideas);

    await user.click(screen.getByRole('button', { name: 'Kopiuj jako Markdown' }));

    expect(await screen.findByRole('alert')).toBeDefined();
    const textarea = screen.getByRole('textbox', {
      name: 'Tekst do skopiowania',
    }) as HTMLTextAreaElement;
    expect(textarea.value.startsWith('# Ideas — pomysły (')).toBe(true);
    expect(document.activeElement).toBe(textarea);

    writeSpy.mockResolvedValueOnce(undefined);
    await user.click(screen.getByRole('button', { name: 'Kopiuj jako Markdown' }));

    const status = await screen.findByRole('status');
    expect(status.textContent).toBe('Skopiowano 5 pomysłów jako Markdown.');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Tekst do skopiowania' })).toBeNull();
  });

  it('T10-C5: disables both copy buttons when ideas list is empty', () => {
    renderCopyPanel([]);

    const jsonButton = screen.getByRole('button', {
      name: 'Kopiuj jako JSON',
    }) as HTMLButtonElement;
    const markdownButton = screen.getByRole('button', {
      name: 'Kopiuj jako Markdown',
    }) as HTMLButtonElement;

    expect(jsonButton.disabled).toBe(true);
    expect(markdownButton.disabled).toBe(true);
  });

  it('T10-C6: disables copy buttons while copy is in progress and ignores rapid double click', async () => {
    const user = userEvent.setup();
    let resolveWrite!: () => void;
    const writeSpy = vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveWrite = resolve;
        }),
    );

    renderCopyPanel([makeIdea({ id: 'a', title: 'Szybki klik' })]);

    const jsonButton = screen.getByRole('button', {
      name: 'Kopiuj jako JSON',
    }) as HTMLButtonElement;
    const markdownButton = screen.getByRole('button', {
      name: 'Kopiuj jako Markdown',
    }) as HTMLButtonElement;

    await user.click(jsonButton);

    expect(writeSpy).toHaveBeenCalledTimes(1);
    expect(jsonButton.disabled).toBe(true);
    expect(markdownButton.disabled).toBe(true);

    await user.click(jsonButton);
    expect(writeSpy).toHaveBeenCalledTimes(1);

    resolveWrite();

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toBe('Skopiowano 1 pomysł jako JSON.');
    });
    expect(jsonButton.disabled).toBe(false);
    expect(markdownButton.disabled).toBe(false);
  });
});
