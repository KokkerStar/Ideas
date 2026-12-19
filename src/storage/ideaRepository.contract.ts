import { describe, expect, it } from 'vitest';

import { type Idea } from '../domain';
import { type IdeaRepository } from './ideaRepository';

function makeIdea(overrides: Partial<Idea> = {}): Idea {
  return {
    id: 'idea-1',
    title: 'Pomysł',
    description: 'Opis pomysłu',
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

export function describeIdeaRepositoryContract(name: string, make: () => IdeaRepository): void {
  describe(`${name} (IdeaRepository contract)`, () => {
    it('T03-R1 returns an empty list for a new repository', async () => {
      const repo = make();

      await expect(repo.list()).resolves.toEqual([]);
    });

    it('T03-R2 saves an idea and returns it in list()', async () => {
      const repo = make();
      const idea = makeIdea();

      await repo.save(idea);

      await expect(repo.list()).resolves.toEqual([idea]);
    });

    it('T03-R3 replaces an existing idea when saving with the same id', async () => {
      const repo = make();
      const idea = makeIdea({ id: 'idea-1', title: 'Stary' });

      await repo.save(idea);
      await repo.save({ ...idea, title: 'Nowy' });

      await expect(repo.list()).resolves.toEqual([{ ...idea, title: 'Nowy' }]);
    });

    it('T03-R4 lists ideas by createdAt descending and id ascending on ties', async () => {
      const repo = make();
      const oldest = makeIdea({ id: 'id-1', createdAt: 1, updatedAt: 1 });
      const newest = makeIdea({ id: 'id-3', createdAt: 3, updatedAt: 3 });
      const tieB = makeIdea({ id: 'id-2b', createdAt: 2, updatedAt: 2 });
      const tieA = makeIdea({ id: 'id-2a', createdAt: 2, updatedAt: 2 });

      await repo.save(oldest);
      await repo.save(newest);
      await repo.save(tieB);
      await repo.save(tieA);

      const listed = await repo.list();
      expect(listed.map((item) => item.id)).toEqual(['id-3', 'id-2a', 'id-2b', 'id-1']);
    });

    it('T03-R5 removes an existing idea and ignores removing a missing id', async () => {
      const repo = make();
      const first = makeIdea({ id: 'id-1', createdAt: 1 });
      const second = makeIdea({ id: 'id-2', createdAt: 2 });

      await repo.save(first);
      await repo.save(second);

      await expect(repo.remove('brak')).resolves.toBeUndefined();
      await expect(repo.list()).resolves.toEqual([second, first]);

      await repo.remove(first.id);
      await expect(repo.list()).resolves.toEqual([second]);
    });

    it('T03-R6 isolates stored ideas from mutations to saved and listed objects', async () => {
      const repo = make();
      const input = makeIdea({ id: 'id-1', title: 'Pierwotny', tags: ['web'] });

      await repo.save(input);
      input.title = 'Zmieniony po save';
      input.tags.push('mutacja-save');

      const firstList = await repo.list();
      expect(firstList).toHaveLength(1);
      expect(firstList[0]).toEqual(makeIdea({ id: 'id-1', title: 'Pierwotny', tags: ['web'] }));

      if (firstList[0]) {
        firstList[0].title = 'Zmieniony z list';
        firstList[0].tags.push('mutacja-list');
      }

      const secondList = await repo.list();
      expect(secondList).toEqual([makeIdea({ id: 'id-1', title: 'Pierwotny', tags: ['web'] })]);
    });

    it('T07-R1 saves multiple ideas, replaces existing ids, and does nothing for an empty list', async () => {
      const repo = make();
      const first = makeIdea({ id: 'id-1', title: 'Pierwszy', createdAt: 10, updatedAt: 10 });
      const second = makeIdea({ id: 'id-2', title: 'Drugi', createdAt: 20, updatedAt: 20 });

      await repo.saveMany([first, second]);
      await expect(repo.list()).resolves.toEqual([second, first]);

      const updatedFirst = makeIdea({
        id: 'id-1',
        title: 'Pierwszy zaktualizowany',
        tags: ['nowy'],
        createdAt: 10,
        updatedAt: 50,
      });
      const third = makeIdea({ id: 'id-3', title: 'Trzeci', createdAt: 30, updatedAt: 30 });

      await repo.saveMany([updatedFirst, third]);
      updatedFirst.title = 'Mutacja';
      updatedFirst.tags.push('mutacja');

      await expect(repo.list()).resolves.toEqual([
        third,
        second,
        makeIdea({
          id: 'id-1',
          title: 'Pierwszy zaktualizowany',
          tags: ['nowy'],
          createdAt: 10,
          updatedAt: 50,
        }),
      ]);

      await repo.saveMany([]);
      await expect(repo.list()).resolves.toEqual([
        third,
        second,
        makeIdea({
          id: 'id-1',
          title: 'Pierwszy zaktualizowany',
          tags: ['nowy'],
          createdAt: 10,
          updatedAt: 50,
        }),
      ]);
    });
  });
}
