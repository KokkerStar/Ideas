// @vitest-environment jsdom
import { StrictMode } from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createIdeaService, createSettingsService, type IdeaService } from '../app';
import { createBackup, parseBackup, serializeBackup, type Idea } from '../domain';
import {
  createInMemoryIdeaRepository,
  createInMemorySettingsRepository,
  StorageReadError,
  type IdeaRepository,
} from '../storage';
import App from './App';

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

function renderAppWithService(ideaService: IdeaService) {
  return render(
    <StrictMode>
      <App
        ideaService={ideaService}
        settingsService={createSettingsService({ repo: createInMemorySettingsRepository() })}
      />
    </StrictMode>,
  );
}

function getFileInput(container: HTMLElement): HTMLInputElement {
  const input = container.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('Expected hidden file input inside BackupPanel');
  }
  return input;
}

function makeBackupFile(content: string, name = 'kopia.json'): File {
  return new File([content], name, { type: 'application/json' });
}

async function openSettingsDialog(user: ReturnType<typeof userEvent.setup>) {
  const settingsButton = await screen.findByRole('button', { name: 'Ustawienia' });
  await user.click(settingsButton);
  return screen.getByRole('dialog', { name: 'Ustawienia' });
}

describe('BackupPanel', () => {
  let originalCreateObjectURL: typeof URL.createObjectURL;
  let originalRevokeObjectURL: typeof URL.revokeObjectURL;
  let createObjectURLMock: ReturnType<typeof vi.fn<(obj: Blob | MediaSource) => string>>;
  let revokeObjectURLMock: ReturnType<typeof vi.fn<(url: string) => void>>;

  beforeEach(() => {
    originalCreateObjectURL = URL.createObjectURL;
    originalRevokeObjectURL = URL.revokeObjectURL;
    createObjectURLMock = vi.fn<(obj: Blob | MediaSource) => string>(() => 'blob:ideas-backup');
    revokeObjectURLMock = vi.fn<(url: string) => void>();
    URL.createObjectURL = createObjectURLMock;
    URL.revokeObjectURL = revokeObjectURLMock;
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
    vi.restoreAllMocks();
    cleanup();
  });

  it('T07-U1: shows Backup section on empty board with Export disabled and Import enabled', async () => {
    const user = userEvent.setup();
    renderApp(createInMemoryIdeaRepository([]));

    const dialog = await openSettingsDialog(user);
    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });
    expect(
      within(section).getByRole('heading', { level: 3, name: 'Kopia zapasowa' }),
    ).toBeDefined();
    const exportButton = within(section).getByRole('button', {
      name: 'Eksportuj kopię',
    }) as HTMLButtonElement;
    const importButton = within(section).getByRole('button', {
      name: 'Importuj kopię',
    }) as HTMLButtonElement;

    expect(exportButton.disabled).toBe(true);
    expect(importButton.disabled).toBe(false);
    expect(within(section).queryByRole('status')).toBeNull();
    expect(within(section).queryByRole('alert')).toBeNull();
  });

  it('T07-U2: exports all ideas as application/json Blob, triggers dated download, and revokes URL', async () => {
    const user = userEvent.setup();
    const ideaA = makeIdea({ id: 'a', title: 'Pierwszy', createdAt: 200, updatedAt: 200 });
    const ideaB = makeIdea({
      id: 'b',
      title: 'Zarchiwizowany',
      status: 'archived',
      createdAt: 100,
      updatedAt: 100,
    });
    renderApp(createInMemoryIdeaRepository([ideaA, ideaB]));

    let clickedDownload = '';
    let clickedHref = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clickedDownload = this.download;
      clickedHref = this.href;
    });

    const dialog = await openSettingsDialog(user);
    const exportButton = within(dialog).getByRole('button', { name: 'Eksportuj kopię' });
    await user.click(exportButton);

    await waitFor(() => {
      expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    });

    const blob = createObjectURLMock.mock.calls[0]?.[0];
    expect(blob).toBeInstanceOf(Blob);
    expect((blob as Blob).type).toBe('application/json');

    const text = await (blob as Blob).text();
    const parsed = parseBackup(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.ideas).toEqual([ideaA, ideaB]);
    }

    expect(clickedDownload).toMatch(/^ideas-kopia-\d{4}-\d{2}-\d{2}\.json$/);
    expect(clickedHref).toBe('blob:ideas-backup');
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:ideas-backup');
  });

  it('T07-U3: previews merge counts without saving, focuses Import, then imports and focuses Import Backup', async () => {
    const user = userEvent.setup();
    const existing = makeIdea({ id: 'a', title: 'Stary tytuł', createdAt: 10, updatedAt: 10 });
    const repo = createInMemoryIdeaRepository([existing]);
    const { container } = renderApp(repo);

    const dialog = await openSettingsDialog(user);

    const incoming = createBackup(
      [
        makeIdea({ id: 'a', title: 'Nowy tytuł', createdAt: 10, updatedAt: 20 }),
        makeIdea({ id: 'b', title: 'Dodany pomysł', createdAt: 30, updatedAt: 30 }),
      ],
      500,
    );
    const file = makeBackupFile(serializeBackup(incoming));

    await user.upload(getFileInput(container), file);

    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });
    expect(
      await within(section).findByText(
        'Plik zawiera pomysły: 2. Nowe: 1 · Zaktualizowane: 1 · Bez zmian: 0. Import niczego nie usuwa.',
      ),
    ).toBeDefined();

    const confirmButton = within(section).getByRole('button', { name: 'Importuj' });
    expect(document.activeElement).toBe(confirmButton);
    expect(await repo.list()).toEqual([existing]);

    await user.click(confirmButton);

    expect(await screen.findByRole('heading', { level: 2, name: 'Dodany pomysł' })).toBeDefined();
    expect(screen.getByRole('heading', { level: 2, name: 'Nowy tytuł' })).toBeDefined();
    expect(within(section).getByRole('status').textContent).toBe(
      'Zaimportowano. Nowe: 1 · Zaktualizowane: 1.',
    );
    expect(document.activeElement).toBe(
      within(section).getByRole('button', { name: 'Importuj kopię' }),
    );
  });

  it('T07-U4: cancels preview without changing repository and returns focus to Import Backup', async () => {
    const user = userEvent.setup();
    const existing = makeIdea({ id: 'a', title: 'Istniejący' });
    const repo = createInMemoryIdeaRepository([existing]);
    const { container } = renderApp(repo);

    const dialog = await openSettingsDialog(user);

    const incoming = createBackup([makeIdea({ id: 'b', title: 'Nowy' })], 500);
    await user.upload(getFileInput(container), makeBackupFile(serializeBackup(incoming)));

    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });
    const cancelButton = await within(section).findByRole('button', { name: 'Anuluj' });
    await user.click(cancelButton);

    expect(within(section).queryByRole('button', { name: 'Importuj' })).toBeNull();
    expect(await repo.list()).toEqual([existing]);
    expect(document.activeElement).toBe(
      within(section).getByRole('button', { name: 'Importuj kopię' }),
    );
  });

  it('T07-U5: shows alerts for invalid JSON, unsupported version, and invalid ideas without changing repository', async () => {
    const user = userEvent.setup();
    const existing = makeIdea({ id: 'a', title: 'Bez zmian' });
    const repo = createInMemoryIdeaRepository([existing]);
    const { container } = renderApp(repo);

    const dialog = await openSettingsDialog(user);
    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });

    await user.upload(getFileInput(container), makeBackupFile('nie json'));
    expect((await within(section).findByRole('alert')).textContent).toBe(
      'To nie jest plik kopii aplikacji Ideas.',
    );

    await user.upload(
      getFileInput(container),
      makeBackupFile(
        JSON.stringify({ format: 'ideas-backup', version: 2, exportedAt: 1, ideas: [] }),
      ),
    );
    expect((await within(section).findByRole('alert')).textContent).toBe(
      'Ten plik pochodzi z nowszej wersji aplikacji. Zaktualizuj aplikację i spróbuj ponownie.',
    );

    await user.upload(
      getFileInput(container),
      makeBackupFile(
        JSON.stringify({ format: 'ideas-backup', version: 1, exportedAt: 1, ideas: [{ id: '' }] }),
      ),
    );
    expect((await within(section).findByRole('alert')).textContent).toBe(
      'Plik kopii jest uszkodzony. Nic nie zostało zaimportowane.',
    );

    expect(await repo.list()).toEqual([existing]);
  });

  it('T07-U6: shows nothing-to-import state with Close button for identical backup and returns focus on Close', async () => {
    const user = userEvent.setup();
    const existing = makeIdea({ id: 'a', title: 'Ten sam', updatedAt: 200 });
    const repo = createInMemoryIdeaRepository([existing]);
    const { container } = renderApp(repo);

    const dialog = await openSettingsDialog(user);
    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });

    const identical = createBackup([existing], 500);
    await user.upload(getFileInput(container), makeBackupFile(serializeBackup(identical)));

    expect(
      await within(section).findByText(
        'Wszystkie pomysły z pliku są już na tablicy w tej samej lub nowszej wersji.',
      ),
    ).toBeDefined();

    const closeButton = within(section).getByRole('button', { name: 'Zamknij' });
    expect(document.activeElement).toBe(closeButton);
    expect(within(section).queryByRole('button', { name: 'Importuj' })).toBeNull();

    await user.click(closeButton);

    expect(
      within(section).queryByText(
        'Wszystkie pomysły z pliku są już na tablicy w tej samej lub nowszej wersji.',
      ),
    ).toBeNull();
    expect(document.activeElement).toBe(
      within(section).getByRole('button', { name: 'Importuj kopię' }),
    );
  });

  it('T07-U7: allows selecting the same file a second time after Cancel', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([]);
    const { container } = renderApp(repo);

    const dialog = await openSettingsDialog(user);
    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });

    const file = makeBackupFile(
      serializeBackup(createBackup([makeIdea({ id: 'b', title: 'Nowy' })], 500)),
    );

    await user.upload(getFileInput(container), file);
    const cancelButton = await within(section).findByRole('button', { name: 'Anuluj' });
    await user.click(cancelButton);
    expect(within(section).queryByRole('button', { name: 'Importuj' })).toBeNull();

    await user.upload(getFileInput(container), file);
    expect(await within(section).findByRole('button', { name: 'Importuj' })).toBeDefined();
  });

  it('T07-U8: shows error alert and keeps board unchanged when saveMany rejects', async () => {
    const user = userEvent.setup();
    const existing = makeIdea({ id: 'a', title: 'Zostaje' });
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository([existing]),
      saveMany: () => Promise.reject(new Error('quota')),
    };
    const { container } = renderApp(repo);

    const dialog = await openSettingsDialog(user);
    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });
    const file = makeBackupFile(
      serializeBackup(createBackup([makeIdea({ id: 'b', title: 'Nie wejdzie' })], 500)),
    );

    await user.upload(getFileInput(container), file);
    await user.click(await within(section).findByRole('button', { name: 'Importuj' }));

    expect((await within(section).findByRole('alert')).textContent).toBe(
      'Nie udało się zaimportować kopii. Spróbuj ponownie.',
    );
    expect(screen.queryByRole('heading', { level: 2, name: 'Nie wejdzie' })).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Zostaje' })).toBeDefined();
  });

  it('T07-U9: rejects files larger than 5 000 000 bytes without calling previewImport', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([]);
    const baseService = createIdeaService({
      repo,
      now: () => 100,
      newId: () => 'id-1',
    });
    const previewSpy = vi.fn(baseService.previewImport);
    const service: IdeaService = { ...baseService, previewImport: previewSpy };
    const { container } = renderAppWithService(service);

    const dialog = await openSettingsDialog(user);
    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });

    const bigFile = makeBackupFile('{}', 'duzy.json');
    Object.defineProperty(bigFile, 'size', { value: 5_000_001 });

    await user.upload(getFileInput(container), bigFile);

    expect((await within(section).findByRole('alert')).textContent).toBe(
      'Plik jest za duży (maks. 5 MB).',
    );
    expect(previewSpy).not.toHaveBeenCalled();
  });

  it('does not render Backup section when initial storage read fails', async () => {
    const repo: IdeaRepository = {
      ...createInMemoryIdeaRepository(),
      list: () => Promise.reject(new StorageReadError('corrupt')),
    };
    renderApp(repo);

    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Ustawienia' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Kopia zapasowa' })).toBeNull();
  });

  it('shows export error alert when exportBackup fails', async () => {
    const user = userEvent.setup();
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'Pomysł' })]);
    const baseService = createIdeaService({
      repo,
      now: () => 100,
      newId: () => 'id-1',
    });
    const service: IdeaService = {
      ...baseService,
      exportBackup: () => Promise.reject(new Error('read-fail')),
    };
    renderAppWithService(service);

    const dialog = await openSettingsDialog(user);
    const section = within(dialog).getByRole('region', { name: 'Kopia zapasowa' });
    await user.click(within(section).getByRole('button', { name: 'Eksportuj kopię' }));

    expect((await within(section).findByRole('alert')).textContent).toBe(
      'Nie udało się przygotować kopii. Spróbuj ponownie.',
    );
  });
});
