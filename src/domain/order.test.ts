import { describe, expect, it } from 'vitest';

import { type Idea } from './idea';
import {
  boardKey,
  isSameBoardZone,
  moveIdea,
  sortForBoard,
  targetForDrop,
  targetForStep,
} from './order';

function makeIdea(overrides: Partial<Idea> & { id: string }): Idea {
  return {
    title: overrides.id,
    description: '',
    tags: [],
    color: 'sand',
    status: 'new',
    createdAt: 1,
    updatedAt: 1,
    pinnedAt: null,
    rank: null,
    ...overrides,
  };
}

function applyChanges(ideas: readonly Idea[], changed: readonly Idea[]): Idea[] {
  const byId = new Map(changed.map((idea) => [idea.id, idea]));
  return ideas.map((idea) => byId.get(idea.id) ?? idea);
}

describe('domain/order', () => {
  it('T15-D3: sortForBoard puts pinned first, then unpinned by rank ?? createdAt desc, id asc on ties, without mutating input', () => {
    const a = makeIdea({ id: 'a', createdAt: 3 });
    const b = makeIdea({ id: 'b', createdAt: 2, rank: 10 });
    const c = makeIdea({ id: 'c', createdAt: 1, pinnedAt: 5 });
    const d = makeIdea({ id: 'd', createdAt: 4 });
    const input = [a, b, c, d];
    const snapshot = [...input];

    expect(sortForBoard(input).map((idea) => idea.id)).toEqual(['c', 'b', 'd', 'a']);
    expect(input).toEqual(snapshot);

    expect(isSameBoardZone(a, b)).toBe(true);
    expect(isSameBoardZone(a, c)).toBe(false);
    expect(boardKey(a)).toBe(3);
    expect(boardKey(b)).toBe(10);
    expect(boardKey(c)).toBe(5);
  });

  it('T15-D4: moveIdea moves unpinned card before top card with max(now, lower + 1)', () => {
    const a = makeIdea({ id: 'a', createdAt: 3 });
    const b = makeIdea({ id: 'b', createdAt: 2 });
    const c = makeIdea({ id: 'c', createdAt: 1 });
    const ideas = [a, b, c];

    const changed = moveIdea(ideas, 'c', { before: 'a' }, 100);
    expect(changed).toEqual([{ ...c, rank: 100, updatedAt: 100 }]);

    const updated = applyChanges(ideas, changed);
    expect(sortForBoard(updated).map((idea) => idea.id)).toEqual(['c', 'a', 'b']);
  });

  it('T15-D5: moveIdea moves unpinned card after last card (upper - 1000) and between two cards (midpoint)', () => {
    const a = makeIdea({ id: 'a', createdAt: 3 });
    const b = makeIdea({ id: 'b', createdAt: 2 });
    const c = makeIdea({ id: 'c', createdAt: 1 });
    const ideas = [a, b, c];

    const toBottom = moveIdea(ideas, 'a', { after: 'c' }, 100);
    expect(toBottom).toEqual([{ ...a, rank: -999, updatedAt: 100 }]);
    expect(sortForBoard(applyChanges(ideas, toBottom)).map((idea) => idea.id)).toEqual([
      'b',
      'c',
      'a',
    ]);

    const toMiddle = moveIdea(ideas, 'a', { after: 'b' }, 100);
    expect(toMiddle).toEqual([{ ...a, rank: 1.5, updatedAt: 100 }]);
    expect(sortForBoard(applyChanges(ideas, toMiddle)).map((idea) => idea.id)).toEqual([
      'b',
      'a',
      'c',
    ]);
  });

  it('T15-D6: moveIdea returns [] when already in place, cross-zone, non-new status, or unknown id', () => {
    const pinned = makeIdea({ id: 'p', createdAt: 1, pinnedAt: 50 });
    const a = makeIdea({ id: 'a', createdAt: 3 });
    const b = makeIdea({ id: 'b', createdAt: 2 });
    const used = makeIdea({ id: 'u', createdAt: 4, status: 'used' });
    const ideas = [pinned, a, b, used];

    expect(moveIdea(ideas, 'a', { before: 'b' }, 100)).toEqual([]);
    expect(moveIdea(ideas, 'b', { after: 'a' }, 100)).toEqual([]);
    expect(moveIdea(ideas, 'a', { before: 'p' }, 100)).toEqual([]);
    expect(moveIdea(ideas, 'p', { after: 'a' }, 100)).toEqual([]);
    expect(moveIdea(ideas, 'u', { before: 'a' }, 100)).toEqual([]);
    expect(moveIdea(ideas, 'a', { before: 'u' }, 100)).toEqual([]);
    expect(moveIdea(ideas, 'missing', { before: 'a' }, 100)).toEqual([]);
    expect(moveIdea(ideas, 'a', { before: 'missing' }, 100)).toEqual([]);
    expect(moveIdea(ideas, 'a', { before: 'a' }, 100)).toEqual([]);
  });

  it('T15-D7: moveIdea renumbers zone on tied keys and returns only ideas whose key changed', () => {
    const a = makeIdea({ id: 'a', createdAt: 5 });
    const b = makeIdea({ id: 'b', createdAt: 5 });
    const c = makeIdea({ id: 'c', createdAt: 5 });
    const ideas = [a, b, c];

    const changed = moveIdea(ideas, 'c', { after: 'a' }, 100);
    expect(changed).toEqual([
      { ...a, rank: 100, updatedAt: 100 },
      { ...c, rank: -900, updatedAt: 100 },
      { ...b, rank: -1900, updatedAt: 100 },
    ]);

    const updated = applyChanges(ideas, changed);
    expect(sortForBoard(updated).map((idea) => idea.id)).toEqual(['a', 'c', 'b']);

    // When top element already has key === top, only changed elements are returned
    const x = makeIdea({ id: 'x', createdAt: 100, rank: 100 });
    const y = makeIdea({ id: 'y', createdAt: 100, rank: 100 });
    const z = makeIdea({ id: 'z', createdAt: 100, rank: 100 });
    const changedPartial = moveIdea([x, y, z], 'z', { after: 'x' }, 100);
    expect(changedPartial).toEqual([
      { ...z, rank: -900, updatedAt: 100 },
      { ...y, rank: -1900, updatedAt: 100 },
    ]);
  });

  it('T15-D8: moveIdea reorders pinned cards via pinnedAt and leaves rank unchanged', () => {
    const p1 = makeIdea({ id: 'p1', createdAt: 1, pinnedAt: 20, rank: 7 });
    const p2 = makeIdea({ id: 'p2', createdAt: 2, pinnedAt: 10, rank: 42 });
    const ideas = [p1, p2];

    const changed = moveIdea(ideas, 'p2', { before: 'p1' }, 100);
    expect(changed).toEqual([{ ...p2, pinnedAt: 100, updatedAt: 100 }]);
    expect(changed[0]!.rank).toBe(42);
    expect(sortForBoard(applyChanges(ideas, changed)).map((idea) => idea.id)).toEqual(['p2', 'p1']);
  });

  it('T15-D9: 30+ consecutive moves into the same gap keep finite keys and expected order', () => {
    let ideas: Idea[] = [
      makeIdea({ id: 'a', createdAt: 2 }),
      makeIdea({ id: 'b', createdAt: 1 }),
      makeIdea({ id: 'c', createdAt: 0 }),
    ];

    let now = 100;
    for (let step = 0; step < 60; step += 1) {
      const sorted = sortForBoard(ideas);
      const last = sorted[2]!;
      const first = sorted[0]!;
      const middle = sorted[1]!;

      const changed = moveIdea(ideas, last.id, { after: first.id }, now);
      now += 1;
      expect(changed.length).toBeGreaterThan(0);

      ideas = applyChanges(ideas, changed);
      const afterSort = sortForBoard(ideas);
      expect(afterSort.map((idea) => idea.id)).toEqual([first.id, last.id, middle.id]);
      for (const idea of ideas) {
        expect(Number.isFinite(boardKey(idea))).toBe(true);
      }
    }
  });

  it('T15-D10: targetForDrop and targetForStep compute correct anchors and null when no-op', () => {
    expect(targetForDrop(['a', 'b', 'c'], 'a', 'c')).toEqual({ after: 'c' });
    expect(targetForDrop(['a', 'b', 'c'], 'c', 'a')).toEqual({ before: 'a' });
    expect(targetForDrop(['a', 'b', 'c'], 'a', 'a')).toBeNull();
    expect(targetForDrop(['a', 'b', 'c'], 'x', 'a')).toBeNull();
    expect(targetForDrop(['a', 'b', 'c'], 'a', 'x')).toBeNull();

    expect(targetForStep(['a', 'b', 'c'], 'b', 'prev')).toEqual({ before: 'a' });
    expect(targetForStep(['a', 'b', 'c'], 'b', 'next')).toEqual({ after: 'c' });
    expect(targetForStep(['a', 'b', 'c'], 'b', 'first')).toEqual({ before: 'a' });
    expect(targetForStep(['a', 'b', 'c'], 'b', 'last')).toEqual({ after: 'c' });
    expect(targetForStep(['a', 'b', 'c'], 'a', 'prev')).toBeNull();
    expect(targetForStep(['a', 'b', 'c'], 'a', 'first')).toBeNull();
    expect(targetForStep(['a', 'b', 'c'], 'c', 'next')).toBeNull();
    expect(targetForStep(['a', 'b', 'c'], 'c', 'last')).toBeNull();
    expect(targetForStep(['a', 'b', 'c'], 'x', 'prev')).toBeNull();
  });
});

describe('in-progress status in board order (T16)', () => {
  it('T16-D4: new and inProgress share the unpinned zone and move between each other', () => {
    const a = makeIdea({ id: 'a', createdAt: 3 });
    const b = makeIdea({ id: 'b', status: 'inProgress', createdAt: 2 });
    const c = makeIdea({ id: 'c', createdAt: 1 });
    const ideas = [a, b, c];

    const changed = moveIdea(ideas, 'c', { before: 'b' }, 100);
    expect(changed).toEqual([{ ...c, rank: 2.5, updatedAt: 100 }]);
    expect(sortForBoard(applyChanges(ideas, changed)).map((idea) => idea.id)).toEqual([
      'a',
      'c',
      'b',
    ]);

    const movedInProgress = moveIdea(ideas, 'b', { before: 'a' }, 100);
    expect(movedInProgress).toEqual([{ ...b, rank: 100, updatedAt: 100 }]);
  });
});
