import { type IdeaColor, type IdeaError, type IdeaStatus, type StatusFilter } from '../domain';

export const UI_MESSAGES = {
  appTitle: 'Ideas',
  boardLabel: 'Pomysły',
  titleLabel: 'Co ci wpadło do głowy?',
  editTitleLabel: 'Tytuł',
  addButton: 'Dodaj pomysł',
  detailsToggle: 'Dodaj szczegóły',
  descriptionLabel: 'Opis',
  tagsLabel: 'Tagi',
  tagsHint: 'Oddziel przecinkami, np. web, mobile',
  colorLabel: 'Kolor karty',
  editButton: 'Edytuj',
  deleteButton: 'Usuń',
  saveChangesButton: 'Zapisz zmiany',
  cancelButton: 'Anuluj',
  deleteConfirmPrompt: 'Usunąć ten pomysł? Tej operacji nie można cofnąć.',
  deleteConfirmButton: 'Usuń na stałe',
  emptyBoard: 'Tablica jest pusta. Zapisz pierwszy pomysł w polu powyżej.',
  noFilterResults: 'Żaden pomysł nie pasuje do filtrów.',
  filterRegionLabel: 'Filtry pomysłów',
  searchLabel: 'Szukaj',
  statusFilterLabel: 'Pokaż',
  clearFiltersButton: 'Wyczyść filtry',
  pickRandomButton: 'Losuj pomysł',
  loading: 'Wczytywanie pomysłów…',
  readError: 'Nie udało się odczytać zapisanych pomysłów. Zapisane dane zostały nienaruszone.',
  saveError: 'Nie udało się zapisać pomysłu. Spróbuj ponownie.',
  updateError: 'Nie udało się zapisać zmian. Spróbuj ponownie.',
  deleteError: 'Nie udało się usunąć pomysłu. Spróbuj ponownie.',
  notFoundError: 'Ten pomysł już nie istnieje. Odśwież stronę.',
} as const;

export const IDEA_COLOR_LABELS: Record<IdeaColor, string> = {
  sand: 'Piasek',
  rose: 'Róża',
  peach: 'Brzoskwinia',
  lemon: 'Cytryna',
  mint: 'Mięta',
  sky: 'Niebo',
  lavender: 'Lawenda',
  stone: 'Kamień',
};

export const IDEA_STATUS_LABELS: Record<IdeaStatus, string> = {
  new: 'Nowy',
  used: 'Wykorzystany',
  archived: 'Archiwum',
};

export const STATUS_FILTER_LABELS: Record<StatusFilter, string> = {
  active: 'Aktywne',
  new: 'Nowe',
  used: 'Wykorzystane',
  archived: 'Archiwum',
  all: 'Wszystkie',
};

export function editIdeaLabel(title: string): string {
  return `Edytuj: ${title}`;
}

export function deleteIdeaLabel(title: string): string {
  return `Usuń: ${title}`;
}

export function statusIdeaLabel(title: string): string {
  return `Status: ${title}`;
}

export function filterTagLabel(tag: string): string {
  return `Filtruj po tagu: ${tag}`;
}

export function activeTagFilterText(tag: string): string {
  return `Tag: #${tag}`;
}

export function removeTagFilterLabel(tag: string): string {
  return `Usuń filtr tagu: ${tag}`;
}

export function visibleIdeasCount(visible: number, total: number): string {
  return `Widoczne pomysły: ${visible} z ${total}`;
}

export function pickedIdeaAnnouncement(title: string): string {
  return `Wylosowano: ${title}`;
}

export function ideaErrorMessage(error: IdeaError): string {
  if (error.field === 'title') {
    return error.code === 'required'
      ? 'Wpisz tytuł pomysłu.'
      : 'Tytuł może mieć najwyżej 120 znaków.';
  }

  if (error.field === 'description') {
    return 'Opis może mieć najwyżej 2000 znaków.';
  }

  return error.code === 'tooMany'
    ? 'Możesz dodać najwyżej 10 tagów.'
    : 'Tag może mieć najwyżej 30 znaków.';
}
