import {
  createBackup,
  createIdea,
  mergeIdeas,
  moveIdea,
  parseBackup,
  updateIdea,
  type BackupError,
  type Idea,
  type IdeaDraft,
  type IdeaPatch,
  type IdeaResult,
  type IdeasBackup,
  type MoveTarget,
} from '../domain';
import { type IdeaRepository } from '../storage';

export class IdeaNotFoundError extends Error {
  constructor(id: string) {
    super(`Idea not found: ${id}`);
    this.name = 'IdeaNotFoundError';
  }
}

export type ImportCounts = { added: number; updated: number; unchanged: number };

export type ImportPreview =
  { ok: true; backup: IdeasBackup; counts: ImportCounts } | { ok: false; error: BackupError };

export type IdeaService = {
  /** Pomysły w kolejności repozytorium (createdAt malejąco). Błąd odczytu storage → odrzucenie. */
  list(): Promise<Idea[]>;
  /** Walidacja przez createIdea; błędy walidacji → { ok: false } bez zapisu; błąd zapisu → odrzucenie. */
  add(draft: IdeaDraft): Promise<IdeaResult>;
  /** Wynik updateIdea. Błędy walidacji → { ok: false } bez zapisu. Brak zmian → { ok: true } bez zapisu i bez powiadomienia. */
  update(id: string, patch: IdeaPatch): Promise<IdeaResult>;
  /** moveIdea względem aktualnej listy; zmiany jednym saveMany + powiadomienie; [] → false bez zapisu. Brak id → IdeaNotFoundError. */
  move(id: string, target: MoveTarget): Promise<boolean>;
  /** Trwałe usunięcie; potem powiadomienie listenerów. */
  remove(id: string): Promise<void>;
  /** createBackup(await repo.list(), now()). */
  exportBackup(): Promise<IdeasBackup>;
  /** parseBackup + mergeIdeas względem aktualnej listy; nic nie zapisuje. */
  previewImport(text: string): Promise<ImportPreview>;
  /** Ponownie liczy mergeIdeas względem aktualnej listy, saveMany(toSave); powiadamia tylko, gdy toSave niepuste. */
  importBackup(backup: IdeasBackup): Promise<ImportCounts>;
  /** Powiadamia listenerów bez zapisu — dane zmieniły się poza tym serwisem (np. w innej karcie przeglądarki). */
  refresh(): void;
  /** Listener wołany po każdym udanym zapisie; zwraca funkcję wypisania. */
  subscribe(listener: () => void): () => void;
};

function isIdeaUnchanged(a: Idea, b: Idea): boolean {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.color === b.color &&
    a.status === b.status &&
    a.pinnedAt === b.pinnedAt &&
    a.rank === b.rank &&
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

    async move(id, target) {
      const ideas = await deps.repo.list();
      if (!ideas.some((idea) => idea.id === id)) {
        throw new IdeaNotFoundError(id);
      }

      const changed = moveIdea(ideas, id, target, deps.now());
      if (changed.length === 0) {
        return false;
      }

      await deps.repo.saveMany(changed);
      notify();
      return true;
    },

    async remove(id) {
      await deps.repo.remove(id);
      notify();
    },

    async exportBackup() {
      const ideas = await deps.repo.list();
      return createBackup(ideas, deps.now());
    },

    async previewImport(text) {
      const parsed = parseBackup(text);
      if (!parsed.ok) {
        return parsed;
      }

      const current = await deps.repo.list();
      const { added, updated, unchanged } = mergeIdeas(current, parsed.backup.ideas);
      return {
        ok: true,
        backup: parsed.backup,
        counts: { added, updated, unchanged },
      };
    },

    async importBackup(backup) {
      const current = await deps.repo.list();
      const { toSave, added, updated, unchanged } = mergeIdeas(current, backup.ideas);
      if (toSave.length > 0) {
        await deps.repo.saveMany(toSave);
        notify();
      }
      return { added, updated, unchanged };
    },

    refresh() {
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
