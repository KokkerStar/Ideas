import {
  type AccentName,
  type BackupError,
  type IdeaColor,
  type IdeaError,
  type IdeaStatus,
  type ThemePreference,
} from '../domain';
import { type ImportCounts } from '../app';

export const UI_MESSAGES = {
  appTitle: 'Ideas',
  boardLabel: 'Pomysły',
  titleLabel: 'Co ci wpadło do głowy?',
  editTitleLabel: 'Tytuł',
  addHeaderButton: 'Dodaj',
  pinTitle: 'Przypnij',
  unpinTitle: 'Odepnij',
  historyButton: 'Historia',
  addButton: 'Dodaj pomysł',
  addDialogTitle: 'Nowy pomysł',
  editDialogTitle: 'Edytuj pomysł',
  historyDialogTitle: 'Historia',
  ideaAddedStatus: 'Dodano pomysł.',
  detailsToggle: 'Dodaj szczegóły',
  descriptionLabel: 'Opis',
  tagsLabel: 'Tagi',
  tagsHint: 'Oddziel przecinkami, np. web, mobile',
  colorLabel: 'Kolor karty',
  editButton: 'Edytuj',
  deleteButton: 'Usuń',
  saveChangesButton: 'Zapisz zmiany',
  cancelButton: 'Anuluj',
  closeButton: 'Zamknij',
  deleteConfirmPrompt: 'Usunąć ten pomysł? Tej operacji nie można cofnąć.',
  deleteConfirmButton: 'Usuń na stałe',
  emptyBoard: 'Tablica jest pusta. Kliknij „Dodaj”, żeby zapisać pierwszy pomysł.',
  emptyNewBoard: 'Brak nowych pomysłów. Dodaj pomysł albo zajrzyj do Historii.',
  historyEmpty: 'Historia jest pusta. Tu trafiają pomysły wykorzystane i zarchiwizowane.',
  historySectionEmpty: 'Brak pomysłów.',
  noFilterResults: 'Żaden pomysł nie pasuje do filtrów.',
  filterRegionLabel: 'Filtry pomysłów',
  searchLabel: 'Szukaj',
  clearFiltersButton: 'Wyczyść filtry',
  pickRandomButton: 'Losuj pomysł',
  pickAgainButton: 'Losuj ponownie',
  closePickTitle: 'Zamknij losowanie',
  loading: 'Wczytywanie pomysłów…',
  readError: 'Nie udało się odczytać zapisanych pomysłów. Zapisane dane zostały nienaruszone.',
  saveError: 'Nie udało się zapisać pomysłu. Spróbuj ponownie.',
  updateError: 'Nie udało się zapisać zmian. Spróbuj ponownie.',
  deleteError: 'Nie udało się usunąć pomysłu. Spróbuj ponownie.',
  notFoundError: 'Ten pomysł już nie istnieje. Odśwież stronę.',
  backupHeading: 'Kopia zapasowa',
  backupDescription:
    'Pomysły są zapisane tylko w tej przeglądarce. Zapisz kopię, żeby ich nie stracić albo przenieść je na inne urządzenie.',
  exportBackupButton: 'Eksportuj kopię',
  importBackupButton: 'Importuj kopię',
  importConfirmButton: 'Importuj',
  backupNothingToImport:
    'Wszystkie pomysły z pliku są już na tablicy w tej samej lub nowszej wersji.',
  backupFileTooLarge: 'Plik jest za duży (maks. 5 MB).',
  backupImportError: 'Nie udało się zaimportować kopii. Spróbuj ponownie.',
  backupExportError: 'Nie udało się przygotować kopii. Spróbuj ponownie.',
  settingsButton: 'Ustawienia',
  settingsDialogTitle: 'Ustawienia',
  copyHeading: 'Kopiuj dane',
  copyDescription:
    'Wszystkie pomysły (także z Historii) do wklejenia w notatkach, mailu albo innym urządzeniu.',
  copyJsonButton: 'Kopiuj jako JSON',
  copyMarkdownButton: 'Kopiuj jako Markdown',
  copyFallbackAlert:
    'Nie udało się skopiować do schowka. Zaznaczyliśmy tekst poniżej — skopiuj go ręcznie (Ctrl+C albo „Kopiuj” w menu).',
  copyFallbackLabel: 'Tekst do skopiowania',
  appearanceHeading: 'Wygląd',
  themeLegend: 'Motyw',
  accentLegend: 'Kolor akcentu',
  settingsSaveError: 'Nie udało się zapisać ustawień. Zmiana działa do zamknięcia strony.',
  reorderHandleTitle: 'Przeciągnij albo użyj strzałek',
  reorderHint: 'Przeciągnij albo użyj strzałek.',
} as const;

export const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'Systemowy',
  light: 'Jasny',
  dark: 'Ciemny',
};

export const ACCENT_LABELS: Record<AccentName, string> = {
  granat: 'Granat',
  zielen: 'Zieleń',
  sliwka: 'Śliwka',
  terakota: 'Terakota',
  grafit: 'Grafit',
};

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
  inProgress: 'W trakcie',
  used: 'Wykorzystany',
  archived: 'Archiwum',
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

export function historyUsedHeading(count: number): string {
  return `Wykorzystane (${count})`;
}

export function historyArchivedHeading(count: number): string {
  return `Archiwum (${count})`;
}

export function pickedIdeaAnnouncement(title: string): string {
  return `Wylosowano: ${title}`;
}

export function closePickLabel(title: string): string {
  return `Zamknij wylosowany pomysł: ${title}`;
}

export function backupPreviewSummary(total: number, counts: ImportCounts): string {
  return `Plik zawiera pomysły: ${total}. Nowe: ${counts.added} · Zaktualizowane: ${counts.updated} · Bez zmian: ${counts.unchanged}. Import niczego nie usuwa.`;
}

export function backupImportSuccess(added: number, updated: number): string {
  return `Zaimportowano. Nowe: ${added} · Zaktualizowane: ${updated}.`;
}

export function backupErrorMessage(error: BackupError): string {
  if (error === 'unsupportedVersion') {
    return 'Ten plik pochodzi z nowszej wersji aplikacji. Zaktualizuj aplikację i spróbuj ponownie.';
  }
  if (error === 'invalidIdeas') {
    return 'Plik kopii jest uszkodzony. Nic nie zostało zaimportowane.';
  }
  return 'To nie jest plik kopii aplikacji Ideas.';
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

function pluralizeIdea(count: number): string {
  if (count === 1) {
    return 'pomysł';
  }
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'pomysły';
  }
  return 'pomysłów';
}

export function copySuccessMessage(count: number, format: 'json' | 'markdown'): string {
  const formatLabel = format === 'json' ? 'JSON' : 'Markdown';
  return `Skopiowano ${count} ${pluralizeIdea(count)} jako ${formatLabel}.`;
}

export function pinIdeaLabel(title: string, pinned: boolean): string {
  return `${pinned ? 'Odepnij' : 'Przypnij'}: ${title}`;
}

export function reorderHandleLabel(title: string): string {
  return `Zmień kolejność: ${title}`;
}

export function movedStatus(title: string, position: number, total: number): string {
  return `Przeniesiono: ${title}, miejsce ${position} z ${total}.`;
}
