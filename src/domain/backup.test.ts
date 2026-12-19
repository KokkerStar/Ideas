import { describe, expect, it } from 'vitest';
import {
  backupFileName,
  createBackup,
  IDEA_LIMITS,
  isValidIdea,
  mergeIdeas,
  parseBackup,
  serializeBackup,
  type Idea,
} from './index';

function makeIdea(overrides: Partial<Idea> = {}): Idea {
  return {
    id: 'idea-1',
    title: 'Pomysł',
    description: 'Opis',
    tags: ['web'],
    color: 'sand',
    status: 'new',
    createdAt: 100,
    updatedAt: 100,
    pinnedAt: null,
    rank: null,
    ...overrides,
  };
}

describe('backup domain', () => {
  it('T07-D1: creates, serializes, and parses backup with equal data', () => {
    const a = makeIdea({ id: 'a', title: 'Pierwszy', tags: ['web', 'pwa'] });
    const b = makeIdea({
      id: 'b',
      title: 'Drugi',
      description: '',
      tags: [],
      color: 'mint',
      status: 'archived',
      createdAt: 200,
      updatedAt: 300,
    });

    const backup = createBackup([a, b], 1000);
    expect(backup).toEqual({
      format: 'ideas-backup',
      version: 1,
      exportedAt: 1000,
      ideas: [a, b],
    });

    const serialized = serializeBackup(backup);
    expect(serialized).toBe(`${JSON.stringify(backup, null, 2)}\n`);

    const parsed = parseBackup(serialized);
    expect(parsed).toEqual({ ok: true, backup });
  });

  it('T07-D2: classifies invalidJson, notBackup, and unsupportedVersion', () => {
    expect(parseBackup('nie json')).toEqual({ ok: false, error: 'invalidJson' });
    expect(parseBackup('[]')).toEqual({ ok: false, error: 'notBackup' });
    expect(parseBackup('null')).toEqual({ ok: false, error: 'notBackup' });
    expect(parseBackup('{"format":"inny"}')).toEqual({ ok: false, error: 'notBackup' });
    expect(
      parseBackup(
        JSON.stringify({ format: 'ideas-backup', version: '1', exportedAt: 1, ideas: [] }),
      ),
    ).toEqual({ ok: false, error: 'notBackup' });
    expect(
      parseBackup(JSON.stringify({ format: 'ideas-backup', version: 0, exportedAt: 1, ideas: [] })),
    ).toEqual({ ok: false, error: 'notBackup' });
    expect(
      parseBackup(
        JSON.stringify({ format: 'ideas-backup', version: 1.5, exportedAt: 1, ideas: [] }),
      ),
    ).toEqual({ ok: false, error: 'notBackup' });
    expect(
      parseBackup(JSON.stringify({ format: 'ideas-backup', version: 2, exportedAt: 1, ideas: [] })),
    ).toEqual({ ok: false, error: 'unsupportedVersion' });
  });

  it('T07-D3: returns invalidIdeas for malformed ideas, unnormalized fields, limits, duplicates, or bad exportedAt', () => {
    const base = (ideas: unknown[], exportedAt: unknown = 1000) =>
      JSON.stringify({
        format: 'ideas-backup',
        version: 1,
        exportedAt,
        ideas,
      });

    const { title: _omitted, ...withoutTitle } = makeIdea();
    void _omitted;

    expect(parseBackup(base([withoutTitle]))).toEqual({ ok: false, error: 'invalidIdeas' });
    expect(parseBackup(base([makeIdea({ id: '' })]))).toEqual({
      ok: false,
      error: 'invalidIdeas',
    });
    expect(parseBackup(base([makeIdea({ title: '' })]))).toEqual({
      ok: false,
      error: 'invalidIdeas',
    });
    expect(parseBackup(base([makeIdea({ title: '  x' })]))).toEqual({
      ok: false,
      error: 'invalidIdeas',
    });
    expect(parseBackup(base([makeIdea({ description: ' opis ' })]))).toEqual({
      ok: false,
      error: 'invalidIdeas',
    });
    expect(parseBackup(base([makeIdea({ tags: ['Web'] })]))).toEqual({
      ok: false,
      error: 'invalidIdeas',
    });
    expect(
      parseBackup(
        base([
          makeIdea({
            tags: Array.from({ length: IDEA_LIMITS.tagsMax + 1 }, (_, i) => `t${i}`),
          }),
        ]),
      ),
    ).toEqual({ ok: false, error: 'invalidIdeas' });
    expect(parseBackup(base([makeIdea({ title: 'a'.repeat(IDEA_LIMITS.titleMax + 1) })]))).toEqual({
      ok: false,
      error: 'invalidIdeas',
    });
    expect(
      parseBackup(base([makeIdea({ description: 'a'.repeat(IDEA_LIMITS.descriptionMax + 1) })])),
    ).toEqual({ ok: false, error: 'invalidIdeas' });
    expect(parseBackup(base([makeIdea({ tags: ['a'.repeat(IDEA_LIMITS.tagMax + 1)] })]))).toEqual({
      ok: false,
      error: 'invalidIdeas',
    });
    expect(parseBackup(base([makeIdea({ id: 'dup' }), makeIdea({ id: 'dup' })]))).toEqual({
      ok: false,
      error: 'invalidIdeas',
    });
    expect(parseBackup(base([makeIdea()], 'x'))).toEqual({ ok: false, error: 'invalidIdeas' });
    expect(
      parseBackup(JSON.stringify({ format: 'ideas-backup', version: 1, exportedAt: 1, ideas: {} })),
    ).toEqual({ ok: false, error: 'invalidIdeas' });
  });

  it('T07-D3b: isValidIdea counts Unicode code points with Array.from', () => {
    const emojiTitle = '🚀'.repeat(IDEA_LIMITS.titleMax);
    expect(isValidIdea(makeIdea({ title: emojiTitle }))).toBe(true);
    expect(isValidIdea(makeIdea({ title: `${emojiTitle}🚀` }))).toBe(false);
  });

  it('T07-D4: strips extra fields from parsed backup ideas', () => {
    const withExtra = { ...makeIdea({ id: 'a' }), extra: 'nope', nested: { x: 1 } };
    const raw = JSON.stringify({
      format: 'ideas-backup',
      version: 1,
      exportedAt: 1000,
      ideas: [withExtra],
    });

    const parsed = parseBackup(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.ideas).toEqual([makeIdea({ id: 'a' })]);
      expect(Object.keys(parsed.backup.ideas[0]!)).toEqual([
        'id',
        'title',
        'description',
        'tags',
        'color',
        'status',
        'createdAt',
        'updatedAt',
        'pinnedAt',
        'rank',
      ]);
    }
  });

  it('T07-D5: mergeIdeas adds new, updates newer updatedAt, skips equal/older, keeps current-only untouched', () => {
    const currentOnly = makeIdea({ id: 'only-local', title: 'Lokalny', updatedAt: 50 });
    const toUpdate = makeIdea({ id: 'u', title: 'Stary', updatedAt: 100 });
    const equalCurrent = makeIdea({ id: 'eq', title: 'Równy', updatedAt: 200 });
    const newerCurrent = makeIdea({ id: 'old', title: 'Nowszy lokalnie', updatedAt: 300 });

    const incomingNew = makeIdea({ id: 'new-1', title: 'Nowy', updatedAt: 10 });
    const incomingUpdated = makeIdea({ id: 'u', title: 'Zaktualizowany', updatedAt: 150 });
    const incomingEqual = makeIdea({ id: 'eq', title: 'Inny tekst ten sam czas', updatedAt: 200 });
    const incomingOlder = makeIdea({ id: 'old', title: 'Starszy', updatedAt: 250 });

    const result = mergeIdeas(
      [currentOnly, toUpdate, equalCurrent, newerCurrent],
      [incomingNew, incomingUpdated, incomingEqual, incomingOlder],
    );

    expect(result).toEqual({
      toSave: [incomingNew, incomingUpdated],
      added: 1,
      updated: 1,
      unchanged: 2,
    });
  });

  it('T07-D6: backupFileName uses local date components', () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe('ideas-kopia-2026-12-05.json');
    expect(backupFileName(new Date(2026, 0, 9, 23, 55, 0))).toBe('ideas-kopia-2026-01-09.json');
  });
});

describe('backup pinnedAt (T13)', () => {
  it('T13-D6: parses old backups without pinnedAt as unpinned and keeps pins from new backups', () => {
    const { pinnedAt: _omit, ...oldIdea } = makeIdea({ id: 'old' });
    void _omit;
    const pinned = makeIdea({ id: 'pin', pinnedAt: 77 });
    const parsed = parseBackup(
      JSON.stringify({
        format: 'ideas-backup',
        version: 1,
        exportedAt: 1,
        ideas: [oldIdea, pinned],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.ideas.map((idea) => idea.pinnedAt)).toEqual([null, 77]);
  });
});

describe('backup rank (T15)', () => {
  it('T15-D11: parses old backups without rank as null and preserves rank when present', () => {
    const legacy = makeIdea({ id: 'old' }) as Record<string, unknown>;
    delete legacy.rank;
    const ranked = makeIdea({ id: 'ranked', rank: 42.5 });
    const parsed = parseBackup(
      JSON.stringify({
        format: 'ideas-backup',
        version: 1,
        exportedAt: 1,
        ideas: [legacy, ranked],
      }),
    );
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.backup.ideas.map((idea) => idea.rank)).toEqual([null, 42.5]);
  });
});
