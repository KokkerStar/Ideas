import { isIdea, type Idea } from '../domain';
import {
  cloneIdea,
  compareIdeas,
  StorageReadError,
  StorageWriteError,
  type IdeaRepository,
} from './ideaRepository';

export const IDEAS_STORAGE_KEY = 'ideas.v1';

const STORAGE_SCHEMA_VERSION = 1;

interface StoredPayload {
  version: typeof STORAGE_SCHEMA_VERSION;
  ideas: Idea[];
}

function readIdeas(storage: Storage): Idea[] {
  let raw: string | null;
  try {
    raw = storage.getItem(IDEAS_STORAGE_KEY);
  } catch (error) {
    throw new StorageReadError('Failed to read ideas from storage', { cause: error });
  }

  if (raw === null) {
    return [];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new StorageReadError('Stored ideas data is not valid JSON', { cause: error });
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new StorageReadError('Stored ideas data has an invalid root shape');
  }

  const record = parsed as Record<string, unknown>;
  if (record.version !== STORAGE_SCHEMA_VERSION || !Array.isArray(record.ideas)) {
    throw new StorageReadError('Stored ideas data has an invalid schema or unsupported version');
  }

  const ideas: Idea[] = [];
  for (const item of record.ideas) {
    if (!isIdea(item)) {
      throw new StorageReadError('Stored ideas data contains an invalid idea record');
    }
    ideas.push(cloneIdea(item));
  }

  return ideas;
}

function writeIdeas(storage: Storage, ideas: readonly Idea[]): void {
  const payload: StoredPayload = {
    version: STORAGE_SCHEMA_VERSION,
    ideas: ideas.map(cloneIdea),
  };

  try {
    storage.setItem(IDEAS_STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    throw new StorageWriteError('Failed to write ideas to storage', { cause: error });
  }
}

export function createLocalStorageIdeaRepository(storage: Storage): IdeaRepository {
  return {
    async list(): Promise<Idea[]> {
      return readIdeas(storage).sort(compareIdeas);
    },
    async save(idea: Idea): Promise<void> {
      const ideas = readIdeas(storage);
      const next = ideas.filter((existing) => existing.id !== idea.id);
      next.push(cloneIdea(idea));
      writeIdeas(storage, next);
    },
    async saveMany(ideas: readonly Idea[]): Promise<void> {
      if (ideas.length === 0) {
        return;
      }
      const existing = readIdeas(storage);
      const byId = new Map<string, Idea>();
      for (const item of existing) {
        byId.set(item.id, item);
      }
      for (const idea of ideas) {
        byId.set(idea.id, cloneIdea(idea));
      }
      writeIdeas(storage, Array.from(byId.values()));
    },
    async remove(id: string): Promise<void> {
      const ideas = readIdeas(storage);
      const next = ideas.filter((existing) => existing.id !== id);
      if (next.length === ideas.length) {
        return;
      }
      writeIdeas(storage, next);
    },
  };
}

/**
 * Woła `onChange`, gdy inna karta przeglądarki zmieni pomysły w tym samym `storage`
 * (zdarzenie `storage` z kluczem `IDEAS_STORAGE_KEY` albo `null` po `clear()`). Zwraca funkcję wypisania.
 */
export function subscribeToExternalIdeaChanges(
  target: EventTarget,
  storage: Storage,
  onChange: () => void,
): () => void {
  const handleStorage = (event: Event) => {
    const storageEvent = event as StorageEvent;
    if (storageEvent.storageArea !== storage) {
      return;
    }
    if (storageEvent.key === IDEAS_STORAGE_KEY || storageEvent.key === null) {
      onChange();
    }
  };

  target.addEventListener('storage', handleStorage);
  return () => {
    target.removeEventListener('storage', handleStorage);
  };
}
