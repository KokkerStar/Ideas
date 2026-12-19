import { describe, expect, it } from 'vitest';
import { ideasToMarkdown, type Idea } from './index';

function makeIdea(overrides: Partial<Idea> & Pick<Idea, 'id' | 'title'>): Idea {
  return {
    description: '',
    tags: [],
    color: 'sand',
    status: 'new',
    createdAt: 100,
    updatedAt: 100,
    pinnedAt: null,
    rank: null,
    ...overrides,
  };
}

describe('ideasToMarkdown', () => {
  it('T10-M1: formats new and used sections, omits empty Archived section, and skips empty description/tags', () => {
    const ideas: Idea[] = [
      makeIdea({
        id: '1',
        title: 'Tytuł pomysłu',
        description: 'Opis, z zachowanymi liniami.',
        tags: ['aplikacja', 'mobile'],
        color: 'mint',
        status: 'new',
      }),
      makeIdea({
        id: '2',
        title: 'Wykorzystany pomysł',
        description: '',
        tags: [],
        color: 'sky',
        status: 'used',
      }),
    ];

    const result = ideasToMarkdown(ideas, new Date(2026, 11, 18));

    expect(result).toBe(
      [
        '# Ideas — pomysły (18.12.2026)',
        '',
        '## Nowe (1)',
        '',
        '### Tytuł pomysłu',
        '',
        'Opis, z zachowanymi liniami.',
        '',
        'Tagi: aplikacja, mobile',
        '',
        '## Wykorzystane (1)',
        '',
        '### Wykorzystany pomysł',
        '',
      ].join('\n'),
    );
    expect(result).not.toContain('## Archiwum');
  });

  it('T10-M2: returns only the header with trailing newline for an empty list', () => {
    const result = ideasToMarkdown([], new Date(2026, 11, 18));

    expect(result).toBe('# Ideas — pomysły (18.12.2026)\n');
  });

  it('T10-M3: preserves multiline description and does not escape Markdown characters in title or description', () => {
    const ideas: Idea[] = [
      makeIdea({
        id: '1',
        title: 'Pomysł #1 *ważny* [test]',
        description: 'Linia pierwsza\nLinia druga\n- punkt *bez* escapowania',
        tags: ['notatki'],
        status: 'new',
      }),
    ];

    const result = ideasToMarkdown(ideas, new Date(2026, 0, 5));

    expect(result).toBe(
      [
        '# Ideas — pomysły (05.01.2026)',
        '',
        '## Nowe (1)',
        '',
        '### Pomysł #1 *ważny* [test]',
        '',
        'Linia pierwsza',
        'Linia druga',
        '- punkt *bez* escapowania',
        '',
        'Tagi: notatki',
        '',
      ].join('\n'),
    );
  });

  it('T10-M4: groups all three statuses in fixed order while preserving input order within each section', () => {
    const ideas: Idea[] = [
      makeIdea({ id: 'a1', title: 'Archiwum 1', status: 'archived', createdAt: 10 }),
      makeIdea({ id: 'n1', title: 'Nowy 1', status: 'new', createdAt: 50 }),
      makeIdea({ id: 'u1', title: 'Użyty 1', status: 'used', createdAt: 30 }),
      makeIdea({ id: 'n2', title: 'Nowy 2', status: 'new', createdAt: 40 }),
      makeIdea({ id: 'a2', title: 'Archiwum 2', status: 'archived', createdAt: 5 }),
    ];

    const result = ideasToMarkdown(ideas, new Date(2026, 11, 18));

    expect(result).toBe(
      [
        '# Ideas — pomysły (18.12.2026)',
        '',
        '## Nowe (2)',
        '',
        '### Nowy 1',
        '',
        '### Nowy 2',
        '',
        '## Wykorzystane (1)',
        '',
        '### Użyty 1',
        '',
        '## Archiwum (2)',
        '',
        '### Archiwum 1',
        '',
        '### Archiwum 2',
        '',
      ].join('\n'),
    );
  });
});

describe('ideasToMarkdown in-progress section (T16)', () => {
  it('T16-D5: sections in order Nowe, W trakcie, Wykorzystane, Archiwum', () => {
    const md = ideasToMarkdown(
      [
        makeIdea({ id: 'a', title: 'Archiwalny', status: 'archived' }),
        makeIdea({ id: 'u', title: 'Użyty', status: 'used' }),
        makeIdea({ id: 'p', title: 'Robię', status: 'inProgress' }),
        makeIdea({ id: 'n', title: 'Świeży' }),
      ],
      new Date(2026, 11, 19),
    );
    const headings = md.split('\n').filter((line) => line.startsWith('## '));
    expect(headings).toEqual([
      '## Nowe (1)',
      '## W trakcie (1)',
      '## Wykorzystane (1)',
      '## Archiwum (1)',
    ]);
  });
});
