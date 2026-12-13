import { describe, expect, it, vi } from 'vitest';
import { createInMemoryIdeaRepository } from '../storage';
import { createIdeaService } from './ideaService';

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
});
