import { describe, expect, it, vi } from 'vitest';
import { type Idea } from '../domain';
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
      },
    });
    expect(await service.list()).toEqual([
      {
        ...existing,
        title: 'Nowy',
        updatedAt: 10,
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
});
