import { describe, expect, it, vi } from 'vitest';
import { createBackup, serializeBackup, type Idea } from '../domain';
import { createInMemoryIdeaRepository } from '../storage';
import { IdeaNotFoundError, createIdeaService } from './ideaService';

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

describe('createIdeaService', () => {
  it('T04-S1: adds a valid idea and returns it from list()', async () => {
    const repo = createInMemoryIdeaRepository();
    const service = createIdeaService({
      repo,
      now: () => 5,
      newId: () => 'x',
    });

    const result = await service.add({ title: 'Apka' });

    expect(result).toEqual({
      ok: true,
      idea: {
        id: 'x',
        title: 'Apka',
        description: '',
        tags: [],
        color: 'sand',
        status: 'new',
        createdAt: 5,
        updatedAt: 5,
        pinnedAt: null,
        rank: null,
      },
    });
    expect(await service.list()).toEqual([
      {
        id: 'x',
        title: 'Apka',
        description: '',
        tags: [],
        color: 'sand',
        status: 'new',
        createdAt: 5,
        updatedAt: 5,
        pinnedAt: null,
        rank: null,
      },
    ]);
  });

  it('T04-S2: rejects invalid draft without saving or notifying listeners', async () => {
    const repo = createInMemoryIdeaRepository();
    const service = createIdeaService({
      repo,
      now: () => 5,
      newId: () => 'x',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    const result = await service.add({ title: ' ' });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'title', code: 'required' }],
    });
    expect(await service.list()).toEqual([]);
    expect(listener).not.toHaveBeenCalled();
  });

  it('T04-S3: notifies listener once per successful add and stops after unsubscribe', async () => {
    const repo = createInMemoryIdeaRepository();
    let seq = 0;
    const service = createIdeaService({
      repo,
      now: () => ++seq,
      newId: () => `id-${seq}`,
    });
    const listener = vi.fn();
    const unsubscribe = service.subscribe(listener);

    await service.add({ title: 'Pierwszy' });
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();

    await service.add({ title: 'Drugi' });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('T04-S4: rejects when repo.save rejects and does not notify listeners', async () => {
    const repo = {
      ...createInMemoryIdeaRepository(),
      save: () => Promise.reject(new Error('quota')),
    };
    const service = createIdeaService({
      repo,
      now: () => 5,
      newId: () => 'x',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    await expect(service.add({ title: 'Apka' })).rejects.toThrow('quota');
    expect(listener).not.toHaveBeenCalled();
  });

  it('T05-S1: updates idea, bumps updatedAt, persists to repo, and notifies listener once', async () => {
    const existing = makeIdea({ id: 'a', title: 'Stary', createdAt: 1, updatedAt: 1 });
    const repo = createInMemoryIdeaRepository([existing]);
    const service = createIdeaService({
      repo,
      now: () => 10,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    const result = await service.update('a', { title: 'Nowy' });

    expect(result).toEqual({
      ok: true,
      idea: {
        ...existing,
        title: 'Nowy',
        updatedAt: 10,
        pinnedAt: null,
        rank: null,
      },
    });
    expect(await service.list()).toEqual([
      {
        ...existing,
        title: 'Nowy',
        updatedAt: 10,
        pinnedAt: null,
        rank: null,
      },
    ]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('T05-S2: returns validation error on invalid update without saving or notifying', async () => {
    const existing = makeIdea({ id: 'a', title: 'Apka', createdAt: 1, updatedAt: 1 });
    const baseRepo = createInMemoryIdeaRepository([existing]);
    const saveSpy = vi.fn(baseRepo.save);
    const repo = { ...baseRepo, save: saveSpy };
    const service = createIdeaService({
      repo,
      now: () => 10,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    const result = await service.update('a', { title: '' });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'title', code: 'required' }],
    });
    expect(saveSpy).not.toHaveBeenCalled();
    expect(await service.list()).toEqual([existing]);
    expect(listener).not.toHaveBeenCalled();
  });

  it('T05-S3: returns ok without saving or notifying when patch makes no changes', async () => {
    const existing = makeIdea({ id: 'a', title: 'Apka', createdAt: 1, updatedAt: 1 });
    const baseRepo = createInMemoryIdeaRepository([existing]);
    const saveSpy = vi.fn(baseRepo.save);
    const repo = { ...baseRepo, save: saveSpy };
    const service = createIdeaService({
      repo,
      now: () => 10,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    const result = await service.update('a', { title: existing.title });

    expect(result).toEqual({ ok: true, idea: existing });
    expect(saveSpy).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
  });

  it('T05-S4: rejects with IdeaNotFoundError when updating a missing id', async () => {
    const repo = createInMemoryIdeaRepository();
    const service = createIdeaService({
      repo,
      now: () => 10,
      newId: () => 'unused',
    });

    await expect(service.update('brak', { title: 'Nowy' })).rejects.toBeInstanceOf(
      IdeaNotFoundError,
    );
  });

  it('T05-S5: removes idea from repo and notifies listener once', async () => {
    const existing = makeIdea({ id: 'a', title: 'Apka' });
    const repo = createInMemoryIdeaRepository([existing]);
    const service = createIdeaService({
      repo,
      now: () => 10,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    await service.remove('a');

    expect(await service.list()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('T05-S6: rejects without notifying listeners when repo.save or repo.remove rejects', async () => {
    const existing = makeIdea({ id: 'a', title: 'Apka' });
    const repo = {
      ...createInMemoryIdeaRepository([existing]),
      save: () => Promise.reject(new Error('save-fail')),
      remove: () => Promise.reject(new Error('remove-fail')),
    };
    const service = createIdeaService({
      repo,
      now: () => 10,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    await expect(service.update('a', { title: 'Nowy' })).rejects.toThrow('save-fail');
    await expect(service.remove('a')).rejects.toThrow('remove-fail');
    expect(listener).not.toHaveBeenCalled();
  });

  it('T07-S1: exportBackup includes all ideas (including archived) with exportedAt from now()', async () => {
    const active = makeIdea({ id: 'a', title: 'Aktywny', status: 'new', createdAt: 20 });
    const archived = makeIdea({ id: 'b', title: 'Archiwalny', status: 'archived', createdAt: 10 });
    const repo = createInMemoryIdeaRepository([active, archived]);
    const service = createIdeaService({
      repo,
      now: () => 9999,
      newId: () => 'unused',
    });

    const backup = await service.exportBackup();

    expect(backup).toEqual({
      format: 'ideas-backup',
      version: 1,
      exportedAt: 9999,
      ideas: [active, archived],
    });
  });

  it('T07-S2: previewImport returns merge counts without mutating repo or notifying, and returns error for invalid files', async () => {
    const existing = makeIdea({ id: 'a', title: 'Stary', updatedAt: 10 });
    const baseRepo = createInMemoryIdeaRepository([existing]);
    const saveManySpy = vi.fn(baseRepo.saveMany);
    const repo = { ...baseRepo, saveMany: saveManySpy };
    const service = createIdeaService({
      repo,
      now: () => 50,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    const incomingBackup = createBackup(
      [
        makeIdea({ id: 'a', title: 'Nowszy', updatedAt: 20 }),
        makeIdea({ id: 'b', title: 'Nowy', updatedAt: 15 }),
      ],
      100,
    );

    const preview = await service.previewImport(serializeBackup(incomingBackup));
    expect(preview).toEqual({
      ok: true,
      backup: incomingBackup,
      counts: { added: 1, updated: 1, unchanged: 0 },
    });
    expect(saveManySpy).not.toHaveBeenCalled();
    expect(await service.list()).toEqual([existing]);
    expect(listener).not.toHaveBeenCalled();

    const invalid = await service.previewImport('nie json');
    expect(invalid).toEqual({ ok: false, error: 'invalidJson' });
    expect(saveManySpy).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
  });

  it('T07-S3: importBackup calls saveMany once and notifies once when changes exist, and skips both when empty', async () => {
    const existing = makeIdea({ id: 'a', title: 'Stary', updatedAt: 10 });
    const baseRepo = createInMemoryIdeaRepository([existing]);
    const saveManySpy = vi.fn(baseRepo.saveMany);
    const repo = { ...baseRepo, saveMany: saveManySpy };
    const service = createIdeaService({
      repo,
      now: () => 50,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    const updatedIdea = makeIdea({ id: 'a', title: 'Nowszy', updatedAt: 20 });
    const newIdea = makeIdea({ id: 'b', title: 'Dodany', createdAt: 2, updatedAt: 15 });
    const backup = createBackup([updatedIdea, newIdea], 100);

    const counts = await service.importBackup(backup);
    expect(counts).toEqual({ added: 1, updated: 1, unchanged: 0 });
    expect(saveManySpy).toHaveBeenCalledTimes(1);
    expect(saveManySpy).toHaveBeenCalledWith([updatedIdea, newIdea]);
    expect(listener).toHaveBeenCalledTimes(1);

    const secondCounts = await service.importBackup(backup);
    expect(secondCounts).toEqual({ added: 0, updated: 0, unchanged: 2 });
    expect(saveManySpy).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('T07-S4: importBackup recomputes merge against latest repo state and never overwrites a newer local version', async () => {
    const original = makeIdea({ id: 'a', title: 'Wersja 1', updatedAt: 10 });
    const repo = createInMemoryIdeaRepository([original]);
    let clock = 50;
    const service = createIdeaService({
      repo,
      now: () => clock,
      newId: () => 'unused',
    });

    const backup = createBackup(
      [
        makeIdea({ id: 'a', title: 'Wersja z pliku', updatedAt: 20 }),
        makeIdea({ id: 'b', title: 'Nowy z pliku', createdAt: 2, updatedAt: 20 }),
      ],
      30,
    );

    const preview = await service.previewImport(serializeBackup(backup));
    expect(preview).toEqual({
      ok: true,
      backup,
      counts: { added: 1, updated: 1, unchanged: 0 },
    });

    // User edits 'a' locally before confirming import
    clock = 100;
    await service.update('a', { title: 'Nowsza lokalnie' });

    const counts = await service.importBackup(backup);
    expect(counts).toEqual({ added: 1, updated: 0, unchanged: 1 });
    expect(await service.list()).toEqual([
      makeIdea({ id: 'b', title: 'Nowy z pliku', createdAt: 2, updatedAt: 20 }),
      makeIdea({ id: 'a', title: 'Nowsza lokalnie', updatedAt: 100 }),
    ]);
  });

  it('T07-S5: importBackup rejects without notifying listeners when repo.saveMany rejects', async () => {
    const repo = {
      ...createInMemoryIdeaRepository(),
      saveMany: () => Promise.reject(new Error('save-many-fail')),
    };
    const service = createIdeaService({
      repo,
      now: () => 50,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    const backup = createBackup([makeIdea({ id: 'a', title: 'Nowy' })], 100);

    await expect(service.importBackup(backup)).rejects.toThrow('save-many-fail');
    expect(listener).not.toHaveBeenCalled();
  });

  it('T12-S1: refresh() notifies listeners without writing to the repository', async () => {
    const repo = createInMemoryIdeaRepository([makeIdea({ id: 'a', title: 'A' })]);
    const saveSpy = vi.spyOn(repo, 'save');
    const saveManySpy = vi.spyOn(repo, 'saveMany');
    const service = createIdeaService({ repo, now: () => 5, newId: () => 'x' });
    const listener = vi.fn();
    const unsubscribe = service.subscribe(listener);

    service.refresh();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(saveSpy).not.toHaveBeenCalled();
    expect(saveManySpy).not.toHaveBeenCalled();

    unsubscribe();
    service.refresh();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('T15-S1: move saves changed ideas via saveMany once and notifies; skips when no-op; throws IdeaNotFoundError for unknown id', async () => {
    const a = makeIdea({ id: 'a', title: 'A', createdAt: 3 });
    const b = makeIdea({ id: 'b', title: 'B', createdAt: 2 });
    const c = makeIdea({ id: 'c', title: 'C', createdAt: 1 });
    const baseRepo = createInMemoryIdeaRepository([a, b, c]);
    const saveManySpy = vi.fn(baseRepo.saveMany);
    const repo = { ...baseRepo, saveMany: saveManySpy };
    const service = createIdeaService({
      repo,
      now: () => 100,
      newId: () => 'unused',
    });
    const listener = vi.fn();
    service.subscribe(listener);

    await expect(service.move('c', { before: 'a' })).resolves.toBe(true);
    expect(saveManySpy).toHaveBeenCalledTimes(1);
    expect(saveManySpy).toHaveBeenCalledWith([{ ...c, rank: 100, updatedAt: 100 }]);
    expect(listener).toHaveBeenCalledTimes(1);

    await expect(service.move('c', { before: 'a' })).resolves.toBe(false);
    expect(saveManySpy).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(1);

    await expect(service.move('missing', { before: 'a' })).rejects.toBeInstanceOf(
      IdeaNotFoundError,
    );
    expect(saveManySpy).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
