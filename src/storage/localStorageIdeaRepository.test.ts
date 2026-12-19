import { describe, expect, it, vi } from 'vitest';

import { type Idea } from '../domain';
import { StorageReadError, StorageWriteError } from './ideaRepository';
import { describeIdeaRepositoryContract } from './ideaRepository.contract';
import {
  createLocalStorageIdeaRepository,
  IDEAS_STORAGE_KEY,
  subscribeToExternalIdeaChanges,
} from './localStorageIdeaRepository';

class MemoryStorage implements Storage {
  private readonly data = new Map<string, string>();
  public setItemError: unknown = null;
  public setItemCalls = 0;

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  key(index: number): string | null {
    return Array.from(this.data.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    this.setItemCalls += 1;
    if (this.setItemError !== null) {
      throw this.setItemError;
    }
    this.data.set(key, value);
  }
}

function makeIdea(overrides: Partial<Idea> = {}): Idea {
  return {
    id: 'idea-1',
    title: 'Pomysł',
    description: 'Opis',
    tags: ['web'],
    color: 'sand',
    status: 'new',
    createdAt: 1000,
    updatedAt: 1000,
    pinnedAt: null,
    rank: null,
    ...overrides,
  };
}

describeIdeaRepositoryContract('localStorageIdeaRepository', () =>
  createLocalStorageIdeaRepository(new MemoryStorage()),
);

describe('localStorageIdeaRepository', () => {
  it('T03-L1 shares saved ideas across repository instances on the same storage', async () => {
    const storage = new MemoryStorage();
    const repoA = createLocalStorageIdeaRepository(storage);
    const repoB = createLocalStorageIdeaRepository(storage);
    const ideaA = makeIdea({ id: 'a', createdAt: 100 });
    const ideaB = makeIdea({ id: 'b', createdAt: 200 });

    await repoA.save(ideaA);
    await expect(repoB.list()).resolves.toEqual([ideaA]);

    await repoB.save(ideaB);
    await expect(repoA.list()).resolves.toEqual([ideaB, ideaA]);
  });

  it('T03-L2 persists ideas as versioned JSON under ideas.v1 in a single setItem call', async () => {
    const storage = new MemoryStorage();
    const repo = createLocalStorageIdeaRepository(storage);
    const idea = makeIdea();

    await repo.save(idea);

    expect(storage.setItemCalls).toBe(1);
    const raw = storage.getItem(IDEAS_STORAGE_KEY);
    expect(IDEAS_STORAGE_KEY).toBe('ideas.v1');
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw as string)).toEqual({
      version: 1,
      ideas: [idea],
    });
  });

  it('T03-L3 rejects with StorageReadError on invalid JSON and preserves raw storage value', async () => {
    const storage = new MemoryStorage();
    const corruptRaw = '{nie json';
    storage.setItem(IDEAS_STORAGE_KEY, corruptRaw);
    const callsBefore = storage.setItemCalls;
    const repo = createLocalStorageIdeaRepository(storage);

    await expect(repo.list()).rejects.toBeInstanceOf(StorageReadError);
    await expect(repo.save(makeIdea())).rejects.toBeInstanceOf(StorageReadError);
    await expect(repo.remove('idea-1')).rejects.toBeInstanceOf(StorageReadError);
    expect(storage.getItem(IDEAS_STORAGE_KEY)).toBe(corruptRaw);
    expect(storage.setItemCalls).toBe(callsBefore);
  });

  it('T03-L4 rejects with StorageReadError on invalid idea record (color: red) without overwriting', async () => {
    const storage = new MemoryStorage();
    const invalidRecordRaw = JSON.stringify({
      version: 1,
      ideas: [{ ...makeIdea(), color: 'red' }],
    });
    storage.setItem(IDEAS_STORAGE_KEY, invalidRecordRaw);
    const callsBefore = storage.setItemCalls;
    const repo = createLocalStorageIdeaRepository(storage);

    await expect(repo.list()).rejects.toBeInstanceOf(StorageReadError);
    await expect(repo.save(makeIdea({ id: 'idea-2' }))).rejects.toBeInstanceOf(StorageReadError);
    await expect(repo.remove('idea-1')).rejects.toBeInstanceOf(StorageReadError);
    expect(storage.getItem(IDEAS_STORAGE_KEY)).toBe(invalidRecordRaw);
    expect(storage.setItemCalls).toBe(callsBefore);
  });

  it('T03-L5 rejects with StorageReadError on unsupported schema version without overwriting', async () => {
    const storage = new MemoryStorage();
    const futureVersionRaw = JSON.stringify({ version: 2, ideas: [] });
    storage.setItem(IDEAS_STORAGE_KEY, futureVersionRaw);
    const callsBefore = storage.setItemCalls;
    const repo = createLocalStorageIdeaRepository(storage);

    await expect(repo.list()).rejects.toBeInstanceOf(StorageReadError);
    await expect(repo.save(makeIdea())).rejects.toBeInstanceOf(StorageReadError);
    await expect(repo.remove('idea-1')).rejects.toBeInstanceOf(StorageReadError);
    expect(storage.getItem(IDEAS_STORAGE_KEY)).toBe(futureVersionRaw);
    expect(storage.setItemCalls).toBe(callsBefore);
  });

  it('T03-L6 wraps setItem DOMException in StorageWriteError with cause and leaves stored state unchanged', async () => {
    const storage = new MemoryStorage();
    const repo = createLocalStorageIdeaRepository(storage);
    const existing = makeIdea({ id: 'idea-1', title: 'Zapisany' });
    const incoming = makeIdea({ id: 'idea-2', title: 'Niezapisany' });

    await repo.save(existing);
    const quotaError = new DOMException('QuotaExceededError');
    storage.setItemError = quotaError;

    const callsBefore = storage.setItemCalls;
    let caught: unknown;
    try {
      await repo.save(incoming);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StorageWriteError);
    expect((caught as StorageWriteError).cause).toBe(quotaError);
    expect(storage.setItemCalls).toBe(callsBefore + 1);

    await expect(repo.list()).resolves.toEqual([existing]);
  });

  it('T07-R2 persists saveMany in a single setItem call and handles empty list, write errors, and corrupt data', async () => {
    const storage = new MemoryStorage();
    const repo = createLocalStorageIdeaRepository(storage);
    const existing = makeIdea({ id: 'idea-1', title: 'Istniejący', createdAt: 100 });
    await repo.save(existing);

    const callsAfterSeed = storage.setItemCalls;
    await repo.saveMany([]);
    expect(storage.setItemCalls).toBe(callsAfterSeed);

    const updated = makeIdea({
      id: 'idea-1',
      title: 'Zaktualizowany',
      createdAt: 100,
      updatedAt: 200,
    });
    const added = makeIdea({ id: 'idea-2', title: 'Nowy', createdAt: 200, updatedAt: 200 });
    await repo.saveMany([updated, added]);
    expect(storage.setItemCalls).toBe(callsAfterSeed + 1);
    await expect(repo.list()).resolves.toEqual([added, updated]);

    const quotaError = new DOMException('QuotaExceededError');
    storage.setItemError = quotaError;
    const rawBeforeError = storage.getItem(IDEAS_STORAGE_KEY);
    await expect(
      repo.saveMany([makeIdea({ id: 'idea-3', title: 'Niezapisany', createdAt: 300 })]),
    ).rejects.toBeInstanceOf(StorageWriteError);
    expect(storage.getItem(IDEAS_STORAGE_KEY)).toBe(rawBeforeError);

    storage.setItemError = null;
    const corruptRaw = '{uszkodzony';
    storage.setItem(IDEAS_STORAGE_KEY, corruptRaw);
    const callsBeforeCorrupt = storage.setItemCalls;
    await expect(
      repo.saveMany([makeIdea({ id: 'idea-4', title: 'Nie nadpisuj' })]),
    ).rejects.toBeInstanceOf(StorageReadError);
    expect(storage.setItemCalls).toBe(callsBeforeCorrupt);
    expect(storage.getItem(IDEAS_STORAGE_KEY)).toBe(corruptRaw);
  });
});

function storageEvent(key: string | null, storageArea: Storage): Event {
  const event = new Event('storage');
  Object.assign(event, { key, storageArea });
  return event;
}

describe('subscribeToExternalIdeaChanges', () => {
  it('T12-R1: calls onChange for the ideas key and for clear() (key null) in the same storage', () => {
    const target = new EventTarget();
    const storage = new MemoryStorage();
    const onChange = vi.fn();
    subscribeToExternalIdeaChanges(target, storage, onChange);

    target.dispatchEvent(storageEvent(IDEAS_STORAGE_KEY, storage));
    target.dispatchEvent(storageEvent(null, storage));

    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('T12-R2: ignores other keys, other storage areas, and events after unsubscribe', () => {
    const target = new EventTarget();
    const storage = new MemoryStorage();
    const onChange = vi.fn();
    const unsubscribe = subscribeToExternalIdeaChanges(target, storage, onChange);

    target.dispatchEvent(storageEvent('ideas.settings.v1', storage));
    target.dispatchEvent(storageEvent(IDEAS_STORAGE_KEY, new MemoryStorage()));
    unsubscribe();
    target.dispatchEvent(storageEvent(IDEAS_STORAGE_KEY, storage));

    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('legacy records (T13)', () => {
  it('T13-R1: reads stored ideas without pinnedAt as unpinned and writes the field back', async () => {
    const storage = new MemoryStorage();
    const { pinnedAt: _omit, ...legacy } = makeIdea({ id: 'legacy' });
    void _omit;
    storage.setItem(IDEAS_STORAGE_KEY, JSON.stringify({ version: 1, ideas: [legacy] }));
    const repo = createLocalStorageIdeaRepository(storage);

    const ideas = await repo.list();
    expect(ideas[0]!.pinnedAt).toBeNull();

    await repo.save({ ...ideas[0]!, pinnedAt: 5 });
    const raw = JSON.parse(storage.getItem(IDEAS_STORAGE_KEY)!) as {
      ideas: { pinnedAt: unknown }[];
    };
    expect(raw.ideas[0]!.pinnedAt).toBe(5);
  });
});

describe('legacy records (T15)', () => {
  it('T15-R1: reads stored ideas.v1 records without rank as rank: null', async () => {
    const storage = new MemoryStorage();
    const legacy = makeIdea({ id: 'legacy-rank' }) as Record<string, unknown>;
    delete legacy.rank;
    storage.setItem(IDEAS_STORAGE_KEY, JSON.stringify({ version: 1, ideas: [legacy] }));
    const repo = createLocalStorageIdeaRepository(storage);

    const ideas = await repo.list();
    expect(ideas).toHaveLength(1);
    expect(ideas[0]!.rank).toBeNull();
  });
});
