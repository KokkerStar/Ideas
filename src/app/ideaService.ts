import { createIdea, type Idea, type IdeaDraft, type IdeaResult } from '../domain';
import { type IdeaRepository } from '../storage';

export type IdeaService = {
  /** Pomysły w kolejności repozytorium (createdAt malejąco). Błąd odczytu storage → odrzucenie. */
  list(): Promise<Idea[]>;
  /** Walidacja przez createIdea; błędy walidacji → { ok: false } bez zapisu; błąd zapisu → odrzucenie. */
  add(draft: IdeaDraft): Promise<IdeaResult>;
  /** Listener wołany po każdym udanym zapisie; zwraca funkcję wypisania. */
  subscribe(listener: () => void): () => void;
};

export function createIdeaService(deps: {
  repo: IdeaRepository;
  now: () => number;
  newId: () => string;
}): IdeaService {
  const listeners = new Set<() => void>();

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
      for (const listener of listeners) {
        listener();
      }
      return result;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
