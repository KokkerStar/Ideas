import { type Idea } from '../domain';
import { cloneIdea, compareIdeas, type IdeaRepository } from './ideaRepository';

export function createInMemoryIdeaRepository(initial?: readonly Idea[]): IdeaRepository {
  const store = new Map<string, Idea>();

  if (initial) {
    for (const idea of initial) {
      store.set(idea.id, cloneIdea(idea));
    }
  }

  return {
    async list(): Promise<Idea[]> {
      return Array.from(store.values(), cloneIdea).sort(compareIdeas);
    },
    async save(idea: Idea): Promise<void> {
      store.set(idea.id, cloneIdea(idea));
    },
    async remove(id: string): Promise<void> {
      store.delete(id);
    },
  };
}
