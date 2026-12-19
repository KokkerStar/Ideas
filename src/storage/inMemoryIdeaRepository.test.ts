import { describe, expect, it } from 'vitest';

import { type Idea } from '../domain';
import { describeIdeaRepositoryContract } from './ideaRepository.contract';
import { createInMemoryIdeaRepository } from './inMemoryIdeaRepository';

describeIdeaRepositoryContract('inMemoryIdeaRepository', () => createInMemoryIdeaRepository());

describe('createInMemoryIdeaRepository initial state', () => {
  it('loads and defensively clones initial ideas', async () => {
    const initialIdea: Idea = {
      id: 'init-1',
      title: 'Start',
      description: '',
      tags: ['alpha'],
      color: 'mint',
      status: 'new',
      createdAt: 10,
      updatedAt: 10,
      pinnedAt: null,
      rank: null,
    };

    const repo = createInMemoryIdeaRepository([initialIdea]);
    initialIdea.title = 'Zmieniony';
    initialIdea.tags.push('mutated');

    await expect(repo.list()).resolves.toEqual([
      {
        id: 'init-1',
        title: 'Start',
        description: '',
        tags: ['alpha'],
        color: 'mint',
        status: 'new',
        createdAt: 10,
        updatedAt: 10,
        pinnedAt: null,
        rank: null,
      },
    ]);
  });
});
