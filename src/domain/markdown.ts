import { type Idea, type IdeaStatus } from './idea';

const SECTIONS: readonly { status: IdeaStatus; heading: string }[] = [
  { status: 'new', heading: 'Nowe' },
  { status: 'inProgress', heading: 'W trakcie' },
  { status: 'used', heading: 'Wykorzystane' },
  { status: 'archived', heading: 'Archiwum' },
];

function formatLocalDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear()).padStart(4, '0');
  return `${day}.${month}.${year}`;
}

/** Czytelny eksport tekstowy. Czysta funkcja; `date` tylko do nagłówka (data lokalna). */
export function ideasToMarkdown(ideas: readonly Idea[], date: Date): string {
  const blocks: string[] = [`# Ideas — pomysły (${formatLocalDate(date)})`];

  const grouped: Record<IdeaStatus, Idea[]> = {
    new: [],
    inProgress: [],
    used: [],
    archived: [],
  };

  for (const idea of ideas) {
    grouped[idea.status].push(idea);
  }

  for (const { status, heading } of SECTIONS) {
    const group = grouped[status];
    if (group.length === 0) {
      continue;
    }

    blocks.push(`## ${heading} (${group.length})`);

    for (const idea of group) {
      blocks.push(`### ${idea.title}`);

      if (idea.description !== '') {
        blocks.push(idea.description.replace(/\r\n?/g, '\n'));
      }

      if (idea.tags.length > 0) {
        blocks.push(`Tagi: ${idea.tags.join(', ')}`);
      }
    }
  }

  return `${blocks.join('\n\n')}\n`;
}
