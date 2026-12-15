import { type Idea } from '../domain';

export interface IdeaRepository {
  /** Wszystkie pomysły, createdAt malejąco; przy równym createdAt id rosnąco. */
  list(): Promise<Idea[]>;
  /** Wstawia albo zastępuje pomysł o tym samym id. */
  save(idea: Idea): Promise<void>;
  /** Wstawia albo zastępuje wszystkie pomysły jednym zapisem: wszystkie albo żaden. Pusta lista = brak zapisu. */
  saveMany(ideas: readonly Idea[]): Promise<void>;
  /** Usuwa pomysł; brak id = brak błędu. */
  remove(id: string): Promise<void>;
}

export class StorageReadError extends Error {
  constructor(message?: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'StorageReadError';
  }
}

export class StorageWriteError extends Error {
  constructor(message?: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'StorageWriteError';
  }
}

export function cloneIdea(idea: Idea): Idea {
  return {
    id: idea.id,
    title: idea.title,
    description: idea.description,
    tags: [...idea.tags],
    color: idea.color,
    status: idea.status,
    createdAt: idea.createdAt,
    updatedAt: idea.updatedAt,
  };
}

export function compareIdeas(a: Idea, b: Idea): number {
  if (a.createdAt !== b.createdAt) {
    return b.createdAt - a.createdAt;
  }
  if (a.id < b.id) {
    return -1;
  }
  if (a.id > b.id) {
    return 1;
  }
  return 0;
}
