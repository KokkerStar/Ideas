export const IDEA_STATUSES = ['new', 'used', 'archived'] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export const IDEA_COLORS = [
  'sand',
  'rose',
  'peach',
  'lemon',
  'mint',
  'sky',
  'lavender',
  'stone',
] as const;
export type IdeaColor = (typeof IDEA_COLORS)[number];
export const DEFAULT_IDEA_COLOR: IdeaColor = 'sand';

export const IDEA_LIMITS = {
  titleMax: 120,
  descriptionMax: 2000,
  tagMax: 30,
  tagsMax: 10,
} as const;

export type Idea = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  color: IdeaColor;
  status: IdeaStatus;
  createdAt: number;
  updatedAt: number;
};

export type IdeaDraft = {
  title: string;
  description?: string;
  tags?: readonly string[];
  color?: IdeaColor;
};

export type IdeaPatch = Partial<Pick<Idea, 'title' | 'description' | 'tags' | 'color' | 'status'>>;

export type IdeaError =
  | { field: 'title'; code: 'required' | 'tooLong' }
  | { field: 'description'; code: 'tooLong' }
  | { field: 'tags'; code: 'tooMany' | 'tagTooLong' };

export type IdeaResult = { ok: true; idea: Idea } | { ok: false; errors: IdeaError[] };

export function normalizeTags(raw: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const entry of raw) {
    const tag = entry.trim().toLocaleLowerCase('pl');
    if (tag === '' || seen.has(tag)) {
      continue;
    }
    seen.add(tag);
    result.push(tag);
  }

  return result;
}

function charLength(text: string): number {
  return Array.from(text).length;
}

function validateIdeaFields(
  title: string,
  description: string,
  tags: readonly string[],
): IdeaError[] {
  const errors: IdeaError[] = [];

  if (title === '') {
    errors.push({ field: 'title', code: 'required' });
  } else if (charLength(title) > IDEA_LIMITS.titleMax) {
    errors.push({ field: 'title', code: 'tooLong' });
  }

  if (charLength(description) > IDEA_LIMITS.descriptionMax) {
    errors.push({ field: 'description', code: 'tooLong' });
  }

  if (tags.length > IDEA_LIMITS.tagsMax) {
    errors.push({ field: 'tags', code: 'tooMany' });
  }

  if (tags.some((tag) => charLength(tag) > IDEA_LIMITS.tagMax)) {
    errors.push({ field: 'tags', code: 'tagTooLong' });
  }

  return errors;
}

export function createIdea(
  draft: IdeaDraft,
  deps: { now: number; newId: () => string },
): IdeaResult {
  const title = draft.title.trim();
  const description = (draft.description ?? '').trim();
  const tags = normalizeTags(draft.tags ?? []);

  const errors = validateIdeaFields(title, description, tags);
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    idea: {
      id: deps.newId(),
      title,
      description,
      tags,
      color: draft.color ?? DEFAULT_IDEA_COLOR,
      status: 'new',
      createdAt: deps.now,
      updatedAt: deps.now,
    },
  };
}

function areTagsEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((tag, index) => tag === b[index]);
}

export function updateIdea(idea: Idea, patch: IdeaPatch, now: number): IdeaResult {
  const title = patch.title !== undefined ? patch.title.trim() : idea.title;
  const description = patch.description !== undefined ? patch.description.trim() : idea.description;
  const tags = patch.tags !== undefined ? normalizeTags(patch.tags) : [...idea.tags];
  const color = patch.color !== undefined ? patch.color : idea.color;
  const status = patch.status !== undefined ? patch.status : idea.status;

  const errors = validateIdeaFields(title, description, tags);
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const unchanged =
    title === idea.title &&
    description === idea.description &&
    color === idea.color &&
    status === idea.status &&
    areTagsEqual(tags, idea.tags);

  return {
    ok: true,
    idea: {
      id: idea.id,
      title,
      description,
      tags,
      color,
      status,
      createdAt: idea.createdAt,
      updatedAt: unchanged ? idea.updatedAt : now,
    },
  };
}
