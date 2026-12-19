import { IDEA_COLORS, IDEA_STATUSES, type Idea } from './idea';

const VALID_COLORS: ReadonlySet<string> = new Set(IDEA_COLORS);
const VALID_STATUSES: ReadonlySet<string> = new Set(IDEA_STATUSES);

export function isIdea(value: unknown): value is Idea {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.id === 'string' &&
    typeof record.title === 'string' &&
    typeof record.description === 'string' &&
    Array.isArray(record.tags) &&
    record.tags.every((tag) => typeof tag === 'string') &&
    typeof record.color === 'string' &&
    VALID_COLORS.has(record.color) &&
    typeof record.status === 'string' &&
    VALID_STATUSES.has(record.status) &&
    Number.isFinite(record.createdAt) &&
    Number.isFinite(record.updatedAt) &&
    (record.pinnedAt === undefined ||
      record.pinnedAt === null ||
      Number.isFinite(record.pinnedAt)) &&
    (record.rank === undefined || record.rank === null || Number.isFinite(record.rank))
  );
}
