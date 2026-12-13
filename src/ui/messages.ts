import { type IdeaColor, type IdeaError } from '../domain';

export const UI_MESSAGES = {
  appTitle: 'Ideas',
  titleLabel: 'Co ci wpadło do głowy?',
  addButton: 'Dodaj pomysł',
  detailsToggle: 'Dodaj szczegóły',
  descriptionLabel: 'Opis',
  tagsLabel: 'Tagi',
  tagsHint: 'Oddziel przecinkami, np. web, mobile',
  colorLabel: 'Kolor karty',
  emptyBoard: 'Tablica jest pusta. Zapisz pierwszy pomysł w polu powyżej.',
  loading: 'Wczytywanie pomysłów…',
  readError: 'Nie udało się odczytać zapisanych pomysłów. Zapisane dane zostały nienaruszone.',
  saveError: 'Nie udało się zapisać pomysłu. Spróbuj ponownie.',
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
