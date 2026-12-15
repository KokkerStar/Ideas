# T07 — Eksport i import kopii JSON

## Status

done (PR #17, review Architekta 2026-12-15)

## Cel

Pod tablicą jest sekcja „Kopia zapasowa”. „Eksportuj kopię” pobiera plik JSON ze wszystkimi pomysłami. „Importuj kopię” wczytuje taki plik, pokazuje podgląd (ile nowych, zaktualizowanych, bez zmian) i po potwierdzeniu scala pomysły z tablicą jednym zapisem. Import niczego nie usuwa (D8).

## Kontekst

- `PLAN.md` → „Zakres MVP” pkt 5, „Model danych” (`IdeasBackup`), „Przypadki brzegowe” (Import, Uszkodzony zapis, Błąd zapisu), D5, D8, D18 (w tym PR).
- Domena: `Idea`, `isIdea`, `createIdea`, `normalizeTags`, `IDEA_LIMITS` (T02, T03). Storage: `IdeaRepository` i testy kontraktowe (T03). Serwis: `src/app/ideaService.ts` (T04, T05). UI: `src/ui/App.tsx` (T06).
- Skille: `tdd` (domena, storage, serwis), `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines` (przed PR).

## Kroki

Kolejność, testy i szczegóły: [`T07-backup.plan.md`](T07-backup.plan.md).

## Kontrakty

**`src/domain/backup.ts`** (eksport przez `src/domain/index.ts`):

```ts
export type IdeasBackup = { format: 'ideas-backup'; version: 1; exportedAt: number; ideas: Idea[] };

export type BackupError = 'invalidJson' | 'notBackup' | 'unsupportedVersion' | 'invalidIdeas';
export type BackupParseResult = { ok: true; backup: IdeasBackup } | { ok: false; error: BackupError };

export type MergeResult = { toSave: Idea[]; added: number; updated: number; unchanged: number };

export function createBackup(ideas: readonly Idea[], now: number): IdeasBackup;
/** JSON.stringify(backup, null, 2) + '\n'. */
export function serializeBackup(backup: IdeasBackup): string;
export function parseBackup(text: string): BackupParseResult;
/** isIdea + pola już znormalizowane i w limitach (jak wynik createIdea). */
export function isValidIdea(value: unknown): value is Idea;
export function mergeIdeas(current: readonly Idea[], incoming: readonly Idea[]): MergeResult;
/** Data lokalna: ideas-kopia-RRRR-MM-DD.json */
export function backupFileName(date: Date): string;
```

Reguły `parseBackup` (pierwsza pasująca):

1. Tekst nie jest poprawnym JSON-em → `invalidJson`.
2. Korzeń nie jest obiektem albo `format !== 'ideas-backup'` → `notBackup`.
3. `version` jest liczbą całkowitą > 1 → `unsupportedVersion`; `version !== 1` w każdym innym przypadku → `notBackup`.
4. `exportedAt` nie jest skończoną liczbą, `ideas` nie jest tablicą, któryś element nie spełnia `isValidIdea` albo dwa elementy mają to samo `id` → `invalidIdeas` (cały plik odrzucony).
5. Inaczej `ok`; `backup.ideas` to kopie (bez dodatkowych pól z pliku).

`isValidIdea`: `isIdea(value)`, `id !== ''`, `title === title.trim()`, `description === description.trim()`, `tags` równe `normalizeTags(tags)`, długości w `IDEA_LIMITS` (jak w `createIdea`, znaki liczone przez `Array.from`), `title !== ''`.

Reguły `mergeIdeas` (D8): dla każdego pomysłu z `incoming`: brak `id` w `current` → `added` i do `toSave`; jest i `incoming.updatedAt > current.updatedAt` → `updated` i do `toSave`; inaczej `unchanged`. Pomysły tylko w `current` zostają nietknięte. `toSave` w kolejności `incoming`.

**`src/storage/ideaRepository.ts`**: do `IdeaRepository` dochodzi

```ts
/** Wstawia albo zastępuje wszystkie pomysły jednym zapisem: wszystkie albo żaden. Pusta lista = brak zapisu. */
saveMany(ideas: readonly Idea[]): Promise<void>;
```

`localStorage`: jeden `setItem`; błąd → `StorageWriteError`, wartość w storage bez zmian; nieczytelne dane → `StorageReadError` bez zapisu (jak `save`).

**`src/app/ideaService.ts`**: do `IdeaService` dochodzą

```ts
export type ImportCounts = { added: number; updated: number; unchanged: number };
export type ImportPreview = { ok: true; backup: IdeasBackup; counts: ImportCounts } | { ok: false; error: BackupError };

/** createBackup(await repo.list(), now()). */
exportBackup(): Promise<IdeasBackup>;
/** parseBackup + mergeIdeas względem aktualnej listy; nic nie zapisuje. */
previewImport(text: string): Promise<ImportPreview>;
/** Ponownie liczy mergeIdeas względem aktualnej listy, saveMany(toSave); powiadamia tylko, gdy toSave niepuste. */
importBackup(backup: IdeasBackup): Promise<ImportCounts>;
```

Błędy storage → odrzucenie (jak w `add`). `src/app/index.ts` eksportuje nowe typy.

**UI.** Nowy komponent `BackupPanel` (prop `ideaService`, `ideaCount`) renderuje się w `App` pod tablicą zawsze, gdy lista jest wczytana (także przy pustej tablicy; przy błędzie odczytu nie). Sekcja z nagłówkiem `<h2>`. Podgląd i komunikaty w sekcji, bez okien modalnych.

- **Eksport:** `serializeBackup(await exportBackup())` → `Blob` (`application/json`) → `URL.createObjectURL` → `<a download={backupFileName(new Date())}>` → `click()` → `URL.revokeObjectURL`. Przycisk nieaktywny przy 0 pomysłów.
- **Import:** przycisk otwiera ukryty `<input type="file" accept=".json,application/json">`. Plik > 5 MB (5 000 000 bajtów) → błąd bez czytania. Inaczej `await file.text()` → `previewImport`. Po każdym wyborze pole pliku jest czyszczone (`value = ''`), żeby ten sam plik dało się wybrać ponownie.
- **Podgląd:** liczby z `counts`, przyciski „Importuj” i „Anuluj”. Gdy `added + updated === 0` — komunikat „nic do importu” i przycisk „Zamknij”.

**Teksty UI** (dokładnie tak):

| Miejsce | Tekst |
| ------- | ----- |
| nagłówek sekcji (`<h2>`) | `Kopia zapasowa` |
| opis pod nagłówkiem | `Pomysły są zapisane tylko w tej przeglądarce. Zapisz kopię, żeby ich nie stracić albo przenieść je na inne urządzenie.` |
| przyciski | `Eksportuj kopię`, `Importuj kopię` |
| podgląd | `Plik zawiera pomysły: <N>. Nowe: <a> · Zaktualizowane: <u> · Bez zmian: <n>. Import niczego nie usuwa.` |
| przyciski podglądu | `Importuj`, `Anuluj` |
| nic do importu | `Wszystkie pomysły z pliku są już na tablicy w tej samej lub nowszej wersji.` + przycisk `Zamknij` |
| sukces (`role="status"`) | `Zaimportowano. Nowe: <a> · Zaktualizowane: <u>.` |
| błąd `invalidJson`, `notBackup` (`role="alert"`) | `To nie jest plik kopii aplikacji Ideas.` |
| błąd `unsupportedVersion` | `Ten plik pochodzi z nowszej wersji aplikacji. Zaktualizuj aplikację i spróbuj ponownie.` |
| błąd `invalidIdeas` | `Plik kopii jest uszkodzony. Nic nie zostało zaimportowane.` |
| plik > 5 MB | `Plik jest za duży (maks. 5 MB).` |
| błąd odczytu pliku, storage przy imporcie | `Nie udało się zaimportować kopii. Spróbuj ponownie.` |
| błąd storage przy eksporcie | `Nie udało się przygotować kopii. Spróbuj ponownie.` |

**Fokus**

| Zdarzenie | Fokus trafia na |
| --------- | --------------- |
| podgląd gotowy | `Importuj` (albo `Zamknij`, gdy nic do importu) |
| `Importuj` zakończone sukcesem, `Anuluj`, `Zamknij` | `Importuj kopię` |
| błąd importu | zostaje na `Importuj kopię` (komunikat w `role="alert"`) |

## Pliki

- `src/domain/backup.ts`, `src/domain/backup.test.ts` — utwórz
- `src/domain/index.ts` — zmień
- `src/storage/ideaRepository.ts`, `src/storage/ideaRepository.contract.ts`, `src/storage/inMemoryIdeaRepository.ts`, `src/storage/localStorageIdeaRepository.ts`, `src/storage/localStorageIdeaRepository.test.ts` — zmień
- `src/app/ideaService.ts`, `src/app/ideaService.test.ts`, `src/app/index.ts` — zmień
- `src/ui/BackupPanel.tsx`, `src/ui/BackupPanel.test.tsx` — utwórz
- `src/ui/App.tsx`, `src/ui/App.css`, `src/ui/messages.ts` — zmień

## Ograniczenia

- Bez nowych zależności i bez bibliotek do pobierania plików.
- Import nigdy nie usuwa pomysłów i nie zapisuje niczego przed potwierdzeniem „Importuj”.
- Import zapisuje jednym `saveMany` (wszystko albo nic).
- Testy T04–T06 (`App.test.tsx`, `IdeaCard.test.tsx`, `FilterBar.test.tsx`) przechodzą bez zmian.
- `new Date()` i `URL.createObjectURL` tylko w `BackupPanel`; domena dostaje datę w argumencie.
- `BackupPanel` renderuje element `role="status"` albo `role="alert"` tylko wtedy, gdy ma komunikat (testy T06 szukają jednego `role="status"` na stronie).

## Kryteria akceptacji

Domena (`src/domain/backup.test.ts`):

- [ ] **T07-D1** `createBackup([a, b], 1000)` → `{ format: 'ideas-backup', version: 1, exportedAt: 1000, ideas: [a, b] }`; `parseBackup(serializeBackup(backup))` → `ok` z równymi danymi.
- [ ] **T07-D2** `parseBackup('nie json')` → `invalidJson`; `'[]'`, `'{"format":"inny"}'`, `version: "1"` → `notBackup`; `version: 2` → `unsupportedVersion`.
- [ ] **T07-D3** → `invalidIdeas` dla: elementu bez `title`; `title: '  x'`; tagu `Web` (nieznormalizowany); 11 tagów; dwóch elementów z tym samym `id`; `exportedAt: "x"`.
- [ ] **T07-D4** dodatkowe pole w pomyśle z pliku nie trafia do `backup.ideas`.
- [ ] **T07-D5** `mergeIdeas`: nowy `id` → `added`; ten sam `id` z większym `updatedAt` → `updated`; równy albo mniejszy → `unchanged`; pomysł tylko w `current` nie trafia do `toSave`; liczby się zgadzają.
- [ ] **T07-D6** `backupFileName(new Date(2026, 11, 5))` → `'ideas-kopia-2026-12-05.json'`.

Storage (testy kontraktowe dla obu implementacji + `localStorageIdeaRepository.test.ts`):

- [ ] **T07-R1** `saveMany([a, b])` dodaje oba; `saveMany` z istniejącym `id` zastępuje go; `saveMany([])` niczego nie zmienia.
- [ ] **T07-R2** `localStorage`: `saveMany` robi dokładnie jeden `setItem`; `setItem` rzuca → `StorageWriteError`, wartość bez zmian; nieczytelne dane → `StorageReadError`, brak `setItem`.

Serwis (`src/app/ideaService.test.ts`, repozytorium in-memory):

- [ ] **T07-S1** `exportBackup()` → wszystkie pomysły (także `archived`), `exportedAt = now()`.
- [ ] **T07-S2** `previewImport(text)` → liczby z `mergeIdeas`; repozytorium bez zmian; listener nie wywołany; zły plik → `{ ok: false, error }`.
- [ ] **T07-S3** `importBackup(backup)` → `saveMany` wywołane raz z `toSave`; listener raz; gdy `toSave` puste → bez `saveMany` i bez listenera.
- [ ] **T07-S4** zmiana w repozytorium między `previewImport` a `importBackup` (np. nowsza wersja pomysłu) → `importBackup` liczy scalanie od nowa i nie nadpisuje nowszej wersji.
- [ ] **T07-S5** `saveMany` odrzuca → `importBackup` odrzuca; listener nie wywołany.

UI (`src/ui/BackupPanel.test.tsx`, `jsdom` + `user-event`, przez `<App>`; `URL.createObjectURL` / `revokeObjectURL` podstawione w teście):

- [ ] **T07-U1** pusta tablica: sekcja `Kopia zapasowa` widoczna; `Eksportuj kopię` nieaktywny; `Importuj kopię` aktywny.
- [ ] **T07-U2** `Eksportuj kopię` przy 2 pomysłach → `createObjectURL` z `Blob` typu `application/json`, którego tekst przechodzi `parseBackup` z 2 pomysłami; link z `download` pasującym do `/^ideas-kopia-\d{4}-\d{2}-\d{2}\.json$/`.
- [ ] **T07-U3** wybór pliku z 1 nowym i 1 nowszym pomysłem → tekst podglądu z `Nowe: 1 · Zaktualizowane: 1 · Bez zmian: 0`, fokus na `Importuj`; repozytorium bez zmian; `Importuj` → nowa karta na tablicy, `Zaimportowano. Nowe: 1 · Zaktualizowane: 1.`, fokus na `Importuj kopię`.
- [ ] **T07-U4** `Anuluj` w podglądzie → repozytorium bez zmian, podgląd znika, fokus na `Importuj kopię`.
- [ ] **T07-U5** plik `nie json` → alert `To nie jest plik kopii aplikacji Ideas.`; plik z `version: 2` → alert z tekstem dla nowszej wersji; repozytorium bez zmian.
- [ ] **T07-U6** plik identyczny z eksportem → komunikat „nic do importu” i `Zamknij`.
- [ ] **T07-U7** ten sam plik wybrany drugi raz po `Anuluj` → podgląd pojawia się ponownie.
- [ ] **T07-U8** `saveMany` odrzuca → alert `Nie udało się zaimportować kopii. Spróbuj ponownie.`; tablica bez zmian.
- [ ] **T07-U9** plik większy niż 5 000 000 bajtów → alert `Plik jest za duży (maks. 5 MB).`; `previewImport` nie wywołany.

Ręcznie (opis w raporcie):

- [ ] Eksport w przeglądarce pobiera plik; import tego pliku w drugim profilu przeglądarki (albo po wyczyszczeniu `localStorage`) odtwarza wszystkie pomysły, także archiwum.
- [ ] 360 px: sekcja bez poziomego przewijania; przyciski i podgląd czytelne. Zrzuty 360 i 1280 px.
- [ ] Całość klawiaturą: eksport, import, podgląd; fokus zawsze widoczny.
- [ ] Skill `web-design-guidelines` na `src/ui/`; uwagi poprawione albo opisane w raporcie.

Ogólne:

- [ ] `npm run check` → kod 0; CI zielone (oba joby).
- [ ] Diff zawiera tylko pliki z sekcji „Pliki”.

## Review Focus

- Import atomowy: jeden `saveMany`, nic przed potwierdzeniem, błąd zapisu nie zostawia połowy danych.
- Scalanie liczone ponownie przy `importBackup` (S4): podgląd nie jest źródłem prawdy.
- Walidacja całego pliku przed czymkolwiek; nieznormalizowane albo za długie pola odrzucają plik.
- Ponowny wybór tego samego pliku działa (czyszczenie `input.value`).
- `URL.revokeObjectURL` po eksporcie; nazwa pliku z datą lokalną, nie UTC.
