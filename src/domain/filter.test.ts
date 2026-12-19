import { describe, expect, it } from 'vitest';

import {
  DEFAULT_IDEA_FILTER,
  filterIdeas,
  isDefaultFilter,
  matchesFilter,
  normalizeSearchText,
  pickRandomIdea,
} from './filter';
import { type Idea } from './idea';

function makeIdea(overrides: Partial<Idea> & Pick<Idea, 'id' | 'title'>): Idea {
  return {
    description: '',
    tags: [],
    color: 'sand',
    status: 'new',
    createdAt: 1000,
    updatedAt: 1000,
    pinnedAt: null,
    rank: null,
    ...overrides,
  };
}

describe('normalizeSearchText', () => {
  it('T06-D4: lowercases with Polish locale, removes diacritics, converts ł to l, and keeps whitespace', () => {
    expect(normalizeSearchText('Żółć ŁĄKA')).toBe('zolc laka');
    expect(normalizeSearchText('  Źdźbło\tŚĆÓĘĄŃ  ')).toBe('  zdzblo\tscoean  ');
  });
});

describe('filterIdeas & matchesFilter', () => {
  const newIdea = makeIdea({
    id: 'a',
    title: 'Apka',
    description: 'Nowoczesna aplikacja',
    tags: ['web', 'pwa'],
    status: 'new',
    createdAt: 3000,
  });
  const usedIdea = makeIdea({
    id: 'b',
    title: 'Żółw',
    description: 'Wyprawa na lodz',
    tags: ['zoo', 'webdev'],
    status: 'used',
    createdAt: 2000,
  });
  const archivedIdea = makeIdea({
    id: 'c',
    title: 'Stary',
    description: 'Archiwalny pomysł',
    tags: ['web'],
    status: 'archived',
    createdAt: 1000,
  });

  it('T06-D1: DEFAULT_IDEA_FILTER keeps only new ideas in input order and does not mutate input', () => {
    const input = [newIdea, archivedIdea, usedIdea];
    const snapshot = structuredClone(input);

    const result = filterIdeas(input, DEFAULT_IDEA_FILTER);

    expect(result).toEqual([newIdea]);
    expect(input).toEqual(snapshot);
  });

  it('T06-D2: filters by exact status (new, used, archived) and all', () => {
    const input = [newIdea, usedIdea, archivedIdea];

    expect(filterIdeas(input, { ...DEFAULT_IDEA_FILTER, status: 'new' })).toEqual([newIdea]);
    expect(filterIdeas(input, { ...DEFAULT_IDEA_FILTER, status: 'used' })).toEqual([usedIdea]);
    expect(filterIdeas(input, { ...DEFAULT_IDEA_FILTER, status: 'archived' })).toEqual([
      archivedIdea,
    ]);
    expect(filterIdeas(input, { ...DEFAULT_IDEA_FILTER, status: 'all' })).toEqual(input);
  });

  it('T06-D3: filters by exact tag match so webdev does not match web', () => {
    const input = [newIdea, usedIdea, archivedIdea];

    expect(filterIdeas(input, { status: 'all', tag: 'web', query: '' })).toEqual([
      newIdea,
      archivedIdea,
    ]);
    expect(matchesFilter(usedIdea, { status: 'all', tag: 'web', query: '' })).toBe(false);
  });

  it('T06-D4: searches across title, description, and tags ignoring case and Polish diacritics', () => {
    const input = [newIdea, usedIdea, archivedIdea];

    expect(filterIdeas(input, { status: 'all', tag: null, query: 'zolw' })).toEqual([usedIdea]);
    expect(filterIdeas(input, { status: 'all', tag: null, query: 'ŁÓDŹ' })).toEqual([usedIdea]);
    expect(filterIdeas(input, { status: 'all', tag: null, query: 'pwa' })).toEqual([newIdea]);
  });

  it('T06-D5: requires all query words across any fields (AND) and ignores whitespace-only query', () => {
    const input = [newIdea, usedIdea, archivedIdea];

    expect(filterIdeas(input, { status: 'all', tag: null, query: 'apka web' })).toEqual([newIdea]);
    expect(filterIdeas(input, { status: 'all', tag: null, query: 'zolw lodz' })).toEqual([
      usedIdea,
    ]);
    expect(filterIdeas(input, { status: 'all', tag: null, query: 'apka zoo' })).toEqual([]);
    expect(filterIdeas(input, { status: 'active', tag: null, query: '   ' })).toEqual([
      newIdea,
      usedIdea,
    ]);
  });

  it('T06-D6: combines status, tag, and query and evaluates isDefaultFilter accurately', () => {
    const input = [newIdea, usedIdea, archivedIdea];

    expect(filterIdeas(input, { status: 'active', tag: 'web', query: 'apka' })).toEqual([newIdea]);
    expect(filterIdeas(input, { status: 'archived', tag: 'web', query: 'apka' })).toEqual([]);

    expect(isDefaultFilter({ status: 'board', tag: null, query: '  ' })).toBe(true);
    expect(isDefaultFilter({ status: 'active', tag: null, query: '' })).toBe(false);
    expect(isDefaultFilter({ status: 'new', tag: 'web', query: '' })).toBe(false);
    expect(isDefaultFilter({ status: 'new', tag: null, query: 'a' })).toBe(false);
  });
});

describe('pickRandomIdea', () => {
  const a = makeIdea({ id: 'a', title: 'A' });
  const b = makeIdea({ id: 'b', title: 'B' });
  const c = makeIdea({ id: 'c', title: 'C' });

  it('T06-D7: handles empty, single, exclusion of previousId, unknown previousId, and random() === 1', () => {
    expect(pickRandomIdea([], null, () => 0)).toBeNull();
    expect(pickRandomIdea([a], a.id, () => 0)).toBe(a);
    expect(pickRandomIdea([a, b], a.id, () => 0)).toBe(b);
    expect(pickRandomIdea([a, b], a.id, () => 0.999)).toBe(b);
    expect(pickRandomIdea([a, b, c], b.id, () => 0.5)).toBe(c);
    expect(pickRandomIdea([a, b, c], 'missing', () => 0)).toBe(a);
    expect(pickRandomIdea([a, b, c], 'missing', () => 0.999)).toBe(c);
    expect(pickRandomIdea([a, b, c], null, () => 1)).toBe(c);
  });
});

describe('board order with pins (T13)', () => {
  it('T13-D5: pinned ideas first (latest pin first), then the rest in input order', () => {
    const a = makeIdea({ id: 'a', title: 'A', createdAt: 3 });
    const b = makeIdea({ id: 'b', title: 'B', createdAt: 2, pinnedAt: 10 });
    const c = makeIdea({ id: 'c', title: 'C', createdAt: 1, pinnedAt: 20 });
    const d = makeIdea({ id: 'd', title: 'D', createdAt: 0 });

    expect(filterIdeas([a, b, c, d], DEFAULT_IDEA_FILTER).map((idea) => idea.id)).toEqual([
      'c',
      'b',
      'a',
      'd',
    ]);
  });

  it('T15-D11: filterIdeas sorts matching ideas using sortForBoard (pins then rank ?? createdAt)', () => {
    const a = makeIdea({ id: 'a', title: 'A', createdAt: 3 });
    const b = makeIdea({ id: 'b', title: 'B', createdAt: 2, rank: 10 });
    const c = makeIdea({ id: 'c', title: 'C', createdAt: 1, pinnedAt: 5 });
    const d = makeIdea({ id: 'd', title: 'D', createdAt: 4 });

    expect(filterIdeas([a, b, c, d], DEFAULT_IDEA_FILTER).map((idea) => idea.id)).toEqual([
      'c',
      'b',
      'd',
      'a',
    ]);
  });
});

describe('in-progress status in filters (T16)', () => {
  it('T16-D3: default filter shows new and inProgress; active adds used; inProgress filter is exact', () => {
    const fresh = makeIdea({ id: 'n', title: 'Nowy', createdAt: 4 });
    const doing = makeIdea({ id: 'p', title: 'W trakcie', status: 'inProgress', createdAt: 3 });
    const used = makeIdea({ id: 'u', title: 'Użyty', status: 'used', createdAt: 2 });
    const archived = makeIdea({ id: 'a', title: 'Stary', status: 'archived', createdAt: 1 });
    const input = [fresh, doing, used, archived];

    expect(DEFAULT_IDEA_FILTER.status).toBe('board');
    expect(filterIdeas(input, DEFAULT_IDEA_FILTER)).toEqual([fresh, doing]);
    expect(filterIdeas(input, { ...DEFAULT_IDEA_FILTER, status: 'active' })).toEqual([
      fresh,
      doing,
      used,
    ]);
    expect(filterIdeas(input, { ...DEFAULT_IDEA_FILTER, status: 'inProgress' })).toEqual([doing]);
    expect(isDefaultFilter({ status: 'board', tag: null, query: '' })).toBe(true);
    expect(isDefaultFilter({ status: 'new', tag: null, query: '' })).toBe(false);
  });
});
