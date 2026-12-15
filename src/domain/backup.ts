import { IDEA_LIMITS, normalizeTags, type Idea } from './idea';
import { isIdea } from './isIdea';

export type IdeasBackup = {
  format: 'ideas-backup';
  version: 1;
  exportedAt: number;
  ideas: Idea[];
};

export type BackupError = 'invalidJson' | 'notBackup' | 'unsupportedVersion' | 'invalidIdeas';

export type BackupParseResult =
  { ok: true; backup: IdeasBackup } | { ok: false; error: BackupError };

export type MergeResult = {
  toSave: Idea[];
  added: number;
  updated: number;
  unchanged: number;
};

function charLength(text: string): number {
  return Array.from(text).length;
}

function copyIdea(idea: Idea): Idea {
  return {
    id: idea.id,
    title: idea.title,
    description: idea.description,
    tags: [...idea.tags],
    color: idea.color,
    status: idea.status,
    createdAt: idea.createdAt,
    updatedAt: idea.updatedAt,
  };
}

export function isValidIdea(value: unknown): value is Idea {
  if (!isIdea(value)) {
    return false;
  }

  if (value.id === '') {
    return false;
  }

  if (value.title === '' || value.title !== value.title.trim()) {
    return false;
  }

  if (charLength(value.title) > IDEA_LIMITS.titleMax) {
    return false;
  }

  if (value.description !== value.description.trim()) {
    return false;
  }

  if (charLength(value.description) > IDEA_LIMITS.descriptionMax) {
    return false;
  }

  if (value.tags.length > IDEA_LIMITS.tagsMax) {
    return false;
  }

  const normalized = normalizeTags(value.tags);
  if (
    normalized.length !== value.tags.length ||
    !normalized.every((tag, index) => tag === value.tags[index])
  ) {
    return false;
  }

  if (value.tags.some((tag) => charLength(tag) > IDEA_LIMITS.tagMax)) {
    return false;
  }

  return true;
}

export function createBackup(ideas: readonly Idea[], now: number): IdeasBackup {
  return {
    format: 'ideas-backup',
    version: 1,
    exportedAt: now,
    ideas: ideas.map(copyIdea),
  };
}

export function serializeBackup(backup: IdeasBackup): string {
  return `${JSON.stringify(backup, null, 2)}\n`;
}

export function parseBackup(text: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'invalidJson' };
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: 'notBackup' };
  }

  const record = parsed as Record<string, unknown>;
  if (record.format !== 'ideas-backup') {
    return { ok: false, error: 'notBackup' };
  }

  if (
    typeof record.version === 'number' &&
    Number.isInteger(record.version) &&
    record.version > 1
  ) {
    return { ok: false, error: 'unsupportedVersion' };
  }

  if (record.version !== 1) {
    return { ok: false, error: 'notBackup' };
  }

  if (typeof record.exportedAt !== 'number' || !Number.isFinite(record.exportedAt)) {
    return { ok: false, error: 'invalidIdeas' };
  }

  if (!Array.isArray(record.ideas)) {
    return { ok: false, error: 'invalidIdeas' };
  }

  const seenIds = new Set<string>();
  const ideas: Idea[] = [];
  for (const item of record.ideas) {
    if (!isValidIdea(item) || seenIds.has(item.id)) {
      return { ok: false, error: 'invalidIdeas' };
    }
    seenIds.add(item.id);
    ideas.push(copyIdea(item));
  }

  return {
    ok: true,
    backup: {
      format: 'ideas-backup',
      version: 1,
      exportedAt: record.exportedAt,
      ideas,
    },
  };
}

export function mergeIdeas(current: readonly Idea[], incoming: readonly Idea[]): MergeResult {
  const currentById = new Map<string, Idea>();
  for (const idea of current) {
    currentById.set(idea.id, idea);
  }

  const toSave: Idea[] = [];
  let added = 0;
  let updated = 0;
  let unchanged = 0;

  for (const idea of incoming) {
    const existing = currentById.get(idea.id);
    if (!existing) {
      added += 1;
      toSave.push(copyIdea(idea));
    } else if (idea.updatedAt > existing.updatedAt) {
      updated += 1;
      toSave.push(copyIdea(idea));
    } else {
      unchanged += 1;
    }
  }

  return { toSave, added, updated, unchanged };
}

export function backupFileName(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `ideas-kopia-${year}-${month}-${day}.json`;
}
