import { describe, expect, it } from 'vitest';

import {
  BOARD_STATUSES,
  createIdea,
  isBoardStatus,
  normalizeTags,
  updateIdea,
  type Idea,
} from './idea';

describe('normalizeTags', () => {
  it('T02-N1 trims, lowercases, skips empty entries, and deduplicates preserving order', () => {
    expect(normalizeTags([' Web ', 'web', '', 'AI', '  '])).toEqual(['web', 'ai']);
  });

  it('T02-N2 lowercases Polish diacritics with Polish locale', () => {
    expect(normalizeTags(['ŻÓŁW'])).toEqual(['żółw']);
  });
});

describe('createIdea', () => {
  it('T02-C1 creates an idea with trimmed title and default fields', () => {
    const result = createIdea({ title: '  Apka  ' }, { now: 1000, newId: () => 'id-1' });

    expect(result).toEqual({
      ok: true,
      idea: {
        id: 'id-1',
        title: 'Apka',
        description: '',
        tags: [],
        color: 'sand',
        status: 'new',
        createdAt: 1000,
        updatedAt: 1000,
        pinnedAt: null,
        rank: null,
      },
    });
  });

  it('T02-C2 rejects whitespace-only title with title/required', () => {
    const result = createIdea({ title: '   ' }, { now: 1000, newId: () => 'id-1' });

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'title', code: 'required' }],
    });
  });

  it('T02-C3 validates title length in Unicode characters up to 120', () => {
    const exact = createIdea({ title: 'a'.repeat(120) }, { now: 1000, newId: () => 'id-1' });
    expect(exact.ok).toBe(true);

    const tooLong = createIdea({ title: 'a'.repeat(121) }, { now: 1000, newId: () => 'id-2' });
    expect(tooLong).toEqual({
      ok: false,
      errors: [{ field: 'title', code: 'tooLong' }],
    });

    const emojis = createIdea({ title: '💡'.repeat(120) }, { now: 1000, newId: () => 'id-3' });
    expect(emojis.ok).toBe(true);
  });

  it('T02-C4 trims description and rejects descriptions over 2000 characters', () => {
    const trimmed = createIdea(
      { title: 'Ok', description: '  x  ' },
      { now: 1000, newId: () => 'id-1' },
    );
    expect(trimmed).toEqual({
      ok: true,
      idea: {
        id: 'id-1',
        title: 'Ok',
        description: 'x',
        tags: [],
        color: 'sand',
        status: 'new',
        createdAt: 1000,
        updatedAt: 1000,
        pinnedAt: null,
        rank: null,
      },
    });

    const tooLong = createIdea(
      { title: 'Ok', description: 'a'.repeat(2001) },
      { now: 1000, newId: () => 'id-2' },
    );
    expect(tooLong).toEqual({
      ok: false,
      errors: [{ field: 'description', code: 'tooLong' }],
    });
  });

  it('T02-C5 enforces max 10 tags after normalization and deduplication', () => {
    const elevenUnique = Array.from({ length: 11 }, (_, i) => `tag-${i + 1}`);
    const tooMany = createIdea(
      { title: 'Ok', tags: elevenUnique },
      { now: 1000, newId: () => 'id-1' },
    );
    expect(tooMany).toEqual({
      ok: false,
      errors: [{ field: 'tags', code: 'tooMany' }],
    });

    const elevenWithTwoDuplicates = [
      't1',
      't2',
      't3',
      't4',
      't5',
      't6',
      't7',
      't8',
      't9',
      'T1',
      ' T2 ',
    ];
    const okResult = createIdea(
      { title: 'Ok', tags: elevenWithTwoDuplicates },
      { now: 1000, newId: () => 'id-2' },
    );
    expect(okResult).toEqual({
      ok: true,
      idea: {
        id: 'id-2',
        title: 'Ok',
        description: '',
        tags: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9'],
        color: 'sand',
        status: 'new',
        createdAt: 1000,
        updatedAt: 1000,
        pinnedAt: null,
        rank: null,
      },
    });
  });

  it('T02-C6 reports a single tags/tagTooLong error even when multiple tags exceed 30 characters', () => {
    const result = createIdea(
      { title: 'Ok', tags: ['a'.repeat(31), 'b'.repeat(31)] },
      { now: 1000, newId: () => 'id-1' },
    );

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'tags', code: 'tagTooLong' }],
    });

    const emojiTagOk = createIdea(
      { title: 'Ok', tags: ['💡'.repeat(30)] },
      { now: 1000, newId: () => 'id-2' },
    );
    expect(emojiTagOk.ok).toBe(true);
  });

  it('T02-C7 returns all validation errors in title, description, tags order (tooMany before tagTooLong)', () => {
    const result = createIdea(
      {
        title: '   ',
        description: 'a'.repeat(2001),
        tags: Array.from({ length: 11 }, (_, i) => `tag-${i + 1}`),
      },
      { now: 1000, newId: () => 'id-1' },
    );

    expect(result).toEqual({
      ok: false,
      errors: [
        { field: 'title', code: 'required' },
        { field: 'description', code: 'tooLong' },
        { field: 'tags', code: 'tooMany' },
      ],
    });

    const bothTagErrors = createIdea(
      {
        title: 'Ok',
        tags: [...Array.from({ length: 10 }, (_, i) => `t${i}`), 'x'.repeat(31)],
      },
      { now: 1000, newId: () => 'id-2' },
    );
    expect(bothTagErrors).toEqual({
      ok: false,
      errors: [
        { field: 'tags', code: 'tooMany' },
        { field: 'tags', code: 'tagTooLong' },
      ],
    });
  });

  it('T02-C8 uses the provided draft color', () => {
    const result = createIdea({ title: 'Apka', color: 'mint' }, { now: 1000, newId: () => 'id-1' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.idea.color).toBe('mint');
    }
  });
});

describe('updateIdea', () => {
  const baseIdea: Idea = {
    id: 'id-1',
    title: 'Apka',
    description: 'Opis',
    tags: ['web', 'ai'],
    color: 'sand',
    status: 'new',
    createdAt: 1000,
    updatedAt: 1000,
    pinnedAt: null,
    rank: null,
  };

  it('T02-U1 updates status and updatedAt while keeping other fields unchanged', () => {
    const snapshot = structuredClone(baseIdea);
    const result = updateIdea(baseIdea, { status: 'used' }, 2000);

    expect(result).toEqual({
      ok: true,
      idea: {
        ...baseIdea,
        status: 'used',
        updatedAt: 2000,
        pinnedAt: null,
        rank: null,
      },
    });
    expect(baseIdea).toEqual(snapshot);
  });

  it('T02-U2 keeps updatedAt unchanged when patch produces no normalized changes', () => {
    const titleOnlySpaces = updateIdea(baseIdea, { title: ` ${baseIdea.title} ` }, 2000);
    expect(titleOnlySpaces).toEqual({
      ok: true,
      idea: baseIdea,
    });

    const sameNormalizedTags = updateIdea(baseIdea, { tags: [' Web ', 'WEB', 'ai'] }, 2000);
    expect(sameNormalizedTags).toEqual({
      ok: true,
      idea: baseIdea,
    });

    const emptyPatch = updateIdea(baseIdea, {}, 2000);
    expect(emptyPatch).toEqual({
      ok: true,
      idea: baseIdea,
    });
  });

  it('T02-U3 returns validation errors on invalid patch without mutating input idea', () => {
    const snapshot = structuredClone(baseIdea);
    const result = updateIdea(baseIdea, { title: '' }, 2000);

    expect(result).toEqual({
      ok: false,
      errors: [{ field: 'title', code: 'required' }],
    });
    expect(baseIdea).toEqual(snapshot);
  });

  it('T02-U4 normalizes tags on update and detects tag order changes', () => {
    const result = updateIdea(baseIdea, { tags: ['Nowy', 'nowy'] }, 2000);
    expect(result).toEqual({
      ok: true,
      idea: {
        ...baseIdea,
        tags: ['nowy'],
        updatedAt: 2000,
        pinnedAt: null,
        rank: null,
      },
    });

    const reordered = updateIdea(baseIdea, { tags: ['ai', 'web'] }, 2000);
    expect(reordered).toEqual({
      ok: true,
      idea: {
        ...baseIdea,
        tags: ['ai', 'web'],
        updatedAt: 2000,
        pinnedAt: null,
        rank: null,
      },
    });
  });
});

describe('pinning (T13)', () => {
  const base: Idea = {
    id: 'p1',
    title: 'Pinezka',
    description: '',
    tags: [],
    color: 'sand',
    status: 'new',
    createdAt: 10,
    updatedAt: 10,
    pinnedAt: null,
    rank: null,
  };

  it('T13-D1: createIdea sets pinnedAt to null', () => {
    const result = createIdea({ title: 'Nowy' }, { now: 5, newId: () => 'x' });
    expect(result.ok && result.idea.pinnedAt).toBeNull();
  });

  it('T13-D2: pinned true sets pinnedAt and updatedAt; pinning again changes nothing; pinned false clears', () => {
    const first = updateIdea(base, { pinned: true }, 50);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.idea.pinnedAt).toBe(50);
    expect(first.idea.updatedAt).toBe(50);

    const second = updateIdea(first.idea, { pinned: true }, 70);
    expect(second.ok && second.idea).toEqual(first.idea);

    const unpinned = updateIdea(first.idea, { pinned: false }, 90);
    expect(unpinned.ok && unpinned.idea.pinnedAt).toBeNull();
    expect(unpinned.ok && unpinned.idea.updatedAt).toBe(90);
  });

  it('T13-D3: changing status to used or archived clears the pin', () => {
    const pinned: Idea = { ...base, pinnedAt: 40 };
    const used = updateIdea(pinned, { status: 'used' }, 60);
    expect(used.ok && used.idea.pinnedAt).toBeNull();
    const archived = updateIdea(pinned, { status: 'archived', pinned: true }, 60);
    expect(archived.ok && archived.idea.pinnedAt).toBeNull();
    const edited = updateIdea(pinned, { title: 'Nowy tytuł' }, 60);
    expect(edited.ok && edited.idea.pinnedAt).toBe(40);
  });
});

describe('rank (T15)', () => {
  it('T15-D1: createIdea sets rank to null and updateIdea preserves rank on status and pin changes', () => {
    const created = createIdea({ title: 'Nowy' }, { now: 10, newId: () => 'r1' });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.idea.rank).toBeNull();

    const ranked: Idea = { ...created.idea, rank: 7 };
    const pinned = updateIdea(ranked, { pinned: true }, 20);
    expect(pinned.ok && pinned.idea.rank).toBe(7);

    const used = updateIdea(ranked, { status: 'used' }, 30);
    expect(used.ok && used.idea.rank).toBe(7);

    const archived = updateIdea(ranked, { status: 'archived' }, 40);
    expect(archived.ok && archived.idea.rank).toBe(7);
  });
});

describe('in-progress status (T16)', () => {
  it('T16-D2: new → inProgress keeps pin and rank; inProgress → used unpins and keeps rank', () => {
    const base: Idea = {
      id: 'p',
      title: 'Przypięty',
      description: '',
      tags: [],
      color: 'sand',
      status: 'new',
      createdAt: 1,
      updatedAt: 1,
      pinnedAt: 50,
      rank: 7,
    };
    const inProgress = updateIdea(base, { status: 'inProgress' }, 60);
    expect(inProgress.ok).toBe(true);
    if (!inProgress.ok) return;
    expect(inProgress.idea.status).toBe('inProgress');
    expect(inProgress.idea.pinnedAt).toBe(50);
    expect(inProgress.idea.rank).toBe(7);

    const used = updateIdea(inProgress.idea, { status: 'used' }, 70);
    expect(used.ok).toBe(true);
    if (!used.ok) return;
    expect(used.idea.pinnedAt).toBeNull();
    expect(used.idea.rank).toBe(7);
  });

  it('T16-D2: isBoardStatus is true only for new and inProgress', () => {
    expect(BOARD_STATUSES).toEqual(['new', 'inProgress']);
    expect(isBoardStatus('new')).toBe(true);
    expect(isBoardStatus('inProgress')).toBe(true);
    expect(isBoardStatus('used')).toBe(false);
    expect(isBoardStatus('archived')).toBe(false);
  });
});
