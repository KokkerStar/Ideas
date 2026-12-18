import { type Idea, type IdeaStatus } from './idea';

export const STATUS_FILTERS = ['active', 'new', 'used', 'archived', 'all'] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export type IdeaFilter = {
  status: StatusFilter;
  tag: string | null;
  query: string;
};

export const DEFAULT_IDEA_FILTER: IdeaFilter = {
  status: 'new',
  tag: null,
  query: '',
};

const DIACRITICS_REGEX = /\p{M}+/gu;
const POLISH_L_REGEX = /ł/g;
const WHITESPACE_REGEX = /\s+/;

export function normalizeSearchText(text: string): string {
  return text
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(DIACRITICS_REGEX, '')
    .replace(POLISH_L_REGEX, 'l');
}

function tokenizeQuery(query: string): string[] {
  return normalizeSearchText(query)
    .split(WHITESPACE_REGEX)
    .filter((word) => word.length > 0);
}

function matchesStatus(status: IdeaStatus, filterStatus: StatusFilter): boolean {
  if (filterStatus === 'all') {
    return true;
  }
  if (filterStatus === 'active') {
    return status === 'new' || status === 'used';
  }
  return status === filterStatus;
}

function matchesIdeaWithWords(
  idea: Idea,
  filter: IdeaFilter,
  queryWords: readonly string[],
): boolean {
  if (!matchesStatus(idea.status, filter.status)) {
    return false;
  }

  if (filter.tag !== null && !idea.tags.includes(filter.tag)) {
    return false;
  }

  if (queryWords.length === 0) {
    return true;
  }

  const haystack = normalizeSearchText([idea.title, idea.description, ...idea.tags].join(' '));
  return queryWords.every((word) => haystack.includes(word));
}

export function matchesFilter(idea: Idea, filter: IdeaFilter): boolean {
  return matchesIdeaWithWords(idea, filter, tokenizeQuery(filter.query));
}

/** Kolejność tablicy (D26): przypięte (pinnedAt malejąco), potem pozostałe w kolejności wejścia. */
function orderForBoard(ideas: Idea[]): Idea[] {
  const pinned = ideas.filter((idea) => idea.pinnedAt !== null);
  if (pinned.length === 0) {
    return ideas;
  }
  pinned.sort((a, b) => (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0));
  return [...pinned, ...ideas.filter((idea) => idea.pinnedAt === null)];
}

export function filterIdeas(ideas: readonly Idea[], filter: IdeaFilter): Idea[] {
  const queryWords = tokenizeQuery(filter.query);
  return orderForBoard(ideas.filter((idea) => matchesIdeaWithWords(idea, filter, queryWords)));
}

export function isDefaultFilter(filter: IdeaFilter): boolean {
  return filter.status === 'new' && filter.tag === null && filter.query.trim() === '';
}

export function pickRandomIdea(
  ideas: readonly Idea[],
  previousId: string | null,
  random: () => number,
): Idea | null {
  if (ideas.length === 0) {
    return null;
  }
  if (ideas.length === 1) {
    return ideas[0] ?? null;
  }

  const filtered = previousId !== null ? ideas.filter((idea) => idea.id !== previousId) : ideas;
  const candidates = filtered.length > 0 ? filtered : ideas;
  const index = Math.max(
    0,
    Math.min(Math.floor(random() * candidates.length), candidates.length - 1),
  );
  return candidates[index] ?? null;
}
