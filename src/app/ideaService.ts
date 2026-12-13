import {
  createIdea,
  updateIdea,
  type Idea,
  type IdeaDraft,
  type IdeaPatch,
  type IdeaResult,
} from '../domain';
import { type IdeaRepository } from '../storage';

export class IdeaNotFoundError extends Error {
  constructor(id: string) {
    super(`Idea not found: ${id}`);
    this.name = 'IdeaNotFoundError';
  }
}

export type IdeaService = {
  /** Pomysły w kolejności repozytorium (createdAt malejąco). Błąd odczytu storage → odrzucenie. */
  list(): Promise<Idea[]>;
  /** Walidacja przez createIdea; błędy walidacji → { ok: false } bez zapisu; błąd zapisu → odrzucenie. */
  add(draft: IdeaDraft): Promise<IdeaResult>;
  /** Wynik updateIdea. Błędy walidacji → { ok: false } bez zapisu. Brak zmian → { ok: true } bez zapisu i bez powiadomienia. */
  update(id: string, patch: IdeaPatch): Promise<IdeaResult>;
  /** Trwałe usunięcie; potem powiadomienie listenerów. */
  remove(id: string): Promise<void>;
  /** Listener wołany po każdym udanym zapisie; zwraca funkcję wypisania. */
  subscribe(listener: () => void): () => void;
};

function isIdeaUnchanged(a: Idea, b: Idea): boolean {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.color === b.color &&
    a.status === b.status &&
    a.tags.length === b.tags.length &&
    a.tags.every((tag, index) => tag === b.tags[index])
  );
}

export function createIdeaService(deps: {
  repo: IdeaRepository;
  now: () => number;
  newId: () => string;
}): IdeaService {
  const listeners = new Set<() => void>();

  function notify() {
    for (const listener of listeners) {
      listener();
    }
  }

  return {
    list() {
      return deps.repo.list();
    },

    async add(draft) {
      const result = createIdea(draft, { now: deps.now(), newId: deps.newId });
      if (!result.ok) {
        return result;
      }

      await deps.repo.save(result.idea);
      notify();
      return result;
    },

    async update(id, patch) {
      const ideas = await deps.repo.list();
      const current = ideas.find((idea) => idea.id === id);
      if (!current) {
        throw new IdeaNotFoundError(id);
      }

      const result = updateIdea(current, patch, deps.now());
      if (!result.ok) {
        return result;
      }

      if (isIdeaUnchanged(current, result.idea)) {
        return result;
      }

      await deps.repo.save(result.idea);
      notify();
      return result;
    },

    async remove(id) {
      await deps.repo.remove(id);
      notify();
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
