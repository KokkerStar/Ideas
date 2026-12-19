import { describe, expect, it } from 'vitest';

import { createIdea } from './idea';
import { isIdea } from './isIdea';

describe('isIdea', () => {
  it('T03-G1 returns true for an idea created by createIdea (including extra fields)', () => {
    const result = createIdea(
      { title: 'Apka', description: 'Opis', tags: ['web'], color: 'mint' },
      { now: 1000, newId: () => 'id-1' },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }

    expect(isIdea(result.idea)).toBe(true);
    expect(isIdea({ ...result.idea, extraField: 'allowed' })).toBe(true);
  });

  it('T03-G2 returns false for invalid shapes, field types, enums, and non-finite timestamps', () => {
    const valid = {
      id: 'id-1',
      title: 'Apka',
      description: 'Opis',
      tags: ['web'],
      color: 'sand',
      status: 'new',
      createdAt: 1000,
      updatedAt: 1000,
    };

    const { title: _omittedTitle, ...withoutTitle } = valid;
    void _omittedTitle;

    expect(isIdea(withoutTitle)).toBe(false);
    expect(isIdea({ ...valid, id: 123 })).toBe(false);
    expect(isIdea({ ...valid, description: null })).toBe(false);
    expect(isIdea({ ...valid, tags: ['a', 1] })).toBe(false);
    expect(isIdea({ ...valid, tags: 'web' })).toBe(false);
    expect(isIdea({ ...valid, color: 'red' })).toBe(false);
    expect(isIdea({ ...valid, status: 'done' })).toBe(false);
    expect(isIdea({ ...valid, createdAt: Number.NaN })).toBe(false);
    expect(isIdea({ ...valid, updatedAt: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isIdea({ ...valid, createdAt: '1000' })).toBe(false);
    expect(isIdea(null)).toBe(false);
    expect(isIdea([])).toBe(false);
    expect(isIdea('idea')).toBe(false);
    expect(isIdea(undefined)).toBe(false);
  });
});

describe('isIdea pinnedAt (T13)', () => {
  it('T13-D4: accepts missing, null and finite pinnedAt; rejects other values', () => {
    const valid = {
      id: 'id-1',
      title: 'Apka',
      description: '',
      tags: [],
      color: 'sand',
      status: 'new',
      createdAt: 1,
      updatedAt: 1,
    };
    expect(isIdea(valid)).toBe(true);
    expect(isIdea({ ...valid, pinnedAt: null })).toBe(true);
    expect(isIdea({ ...valid, pinnedAt: 5 })).toBe(true);
    expect(isIdea({ ...valid, pinnedAt: 'x' })).toBe(false);
    expect(isIdea({ ...valid, pinnedAt: Number.NaN })).toBe(false);
  });
});

describe('isIdea rank (T15)', () => {
  it('T15-D2: accepts missing, null and finite rank (including floats); rejects strings and Infinity', () => {
    const valid = {
      id: 'id-1',
      title: 'Apka',
      description: '',
      tags: [],
      color: 'sand',
      status: 'new',
      createdAt: 1,
      updatedAt: 1,
      pinnedAt: null,
    };
    expect(isIdea(valid)).toBe(true);
    expect(isIdea({ ...valid, rank: null })).toBe(true);
    expect(isIdea({ ...valid, rank: 1.5 })).toBe(true);
    expect(isIdea({ ...valid, rank: 'x' })).toBe(false);
    expect(isIdea({ ...valid, rank: Number.POSITIVE_INFINITY })).toBe(false);
  });
});

describe('isIdea status inProgress (T16)', () => {
  it('T16-D1: accepts inProgress and rejects unknown statuses', () => {
    const valid = {
      id: 'id-1',
      title: 'Apka',
      description: '',
      tags: [],
      color: 'sand',
      status: 'inProgress',
      createdAt: 1,
      updatedAt: 1,
      pinnedAt: null,
      rank: null,
    };
    expect(isIdea(valid)).toBe(true);
    expect(isIdea({ ...valid, status: 'doing' })).toBe(false);
  });
});
