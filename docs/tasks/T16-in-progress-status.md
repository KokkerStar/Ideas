# T16 — Status „W trakcie”

## Status

done (PR #39 spec, PR #40 wdrożenie przez Architekta, 2026-12-19)

## Cel

Pomysł może mieć status „W trakcie”. Taka karta zostaje na tablicy obok nowych, z widoczną etykietą, i dalej można ją przypinać i przesuwać. Status zostaje po przeładowaniu, przechodzi przez kopię zapasową i ma swoją sekcję w eksporcie Markdown.

## Kontekst

- `PLAN.md` → „Model danych”, D21 (tablica = `new`), D26 (przypinanie), D28 (kolejność), D29 (w tym PR).
- Status dziś: `IDEA_STATUSES` w `src/domain/idea.ts`, filtr `matchesStatus` w `src/domain/filter.ts`, strefy i `moveIdea` w `src/domain/order.ts`, etykiety `IDEA_STATUS_LABELS` w `src/ui/messages.ts`.
- Wykonuje Architekt bezpośrednio na prośbę Dawida (jak T13).
- „Historia” (`HistoryPanel`) zostaje bez zmian: pokazuje tylko `used` i `archived`.

## Kontrakty

### Domena — `src/domain/idea.ts`

```ts
export const IDEA_STATUSES = ['new', 'inProgress', 'used', 'archived'] as const;
/** Statusy kart na tablicy (D29). */
export const BOARD_STATUSES: readonly IdeaStatus[] = ['new', 'inProgress'];
export function isBoardStatus(status: IdeaStatus): boolean;
```

- `nextPinnedAt`: przypięcie zostaje przy zmianie między `new` i `inProgress`. Zmiana na `used`/`archived` odpina jak dziś (`pinnedAt = null`).
- `rank` bez zmian przy każdej zmianie statusu (T15).
- `isIdea` przyjmuje `'inProgress'` (przez `IDEA_STATUSES`). Klucz `ideas.v1`, schemat `1` i `IdeasBackup.version: 1` bez zmian: stare dane i kopie są poprawne bez migracji.

### Filtr — `src/domain/filter.ts`

```ts
export const STATUS_FILTERS = ['board', 'active', 'new', 'inProgress', 'used', 'archived', 'all'] as const;
```

- `'board'` = `new` + `inProgress`. `DEFAULT_IDEA_FILTER.status = 'board'`, a `isDefaultFilter` sprawdza `'board'`.
- `'active'` = `new` + `inProgress` + `used`.

### Kolejność — `src/domain/order.ts`

- `moveIdea`: reguła 1 i grupa `G` (reguła 2) używają `isBoardStatus` zamiast `status === 'new'`. Karty `new` i `inProgress` dzielą strefy (przypięte / zwykłe) i przesuwają się między sobą. Pozostałe reguły bez zmian.

### Markdown — `src/domain/markdown.ts`

- Sekcje w kolejności: `Nowe`, `W trakcie`, `Wykorzystane`, `Archiwum`. Pusta sekcja jest pomijana jak dziś.

### UI

- `IDEA_STATUS_LABELS.inProgress = 'W trakcie'`. Select statusu na karcie pokazuje opcje w kolejności `IDEA_STATUSES`: Nowy, W trakcie, Wykorzystany, Archiwum.
- `IdeaCard`: pinezka i uchwyt kolejności są w nagłówku dla `isBoardStatus(idea.status)` (dziś: tylko `new`). Dla `used`/`archived` nagłówek pokazuje etykietę jak dziś.
- Karta `inProgress` ma etykietę `W trakcie` w klasie `card__status` (ten sam wygląd co etykiety w „Historii”), bezpośrednio pod nagłówkiem, przed opisem. Kolor karty się nie zmienia: kolor niesie kategorię („Wygląd”).
- `App`: licznik kart tablicy (`newIdeasCount`, który decyduje o pustym stanie i `FilterBar`) liczy `isBoardStatus`. Zmiana nazwy zmiennej jest dozwolona.
- „Losuj pomysł” losuje z widocznych kart, więc także z `inProgress`, bez zmian w kodzie.

## Przypadki brzegowe

| Przypadek | Zachowanie |
| --------- | ---------- |
| Stare dane / stara kopia (tylko `new`/`used`/`archived`) | czytane bez błędu, tablica jak dziś |
| `new` → `inProgress` | karta zostaje na tym samym miejscu tablicy (ten sam klucz), dostaje etykietę |
| Przypięta karta → `inProgress` | zostaje przypięta, na tym samym miejscu |
| `inProgress` → `used` | znika z tablicy, trafia do „Historii”, odpięta |
| `used` → `inProgress` (z „Historii”) | wraca na tablicę na swoje ręczne miejsce (`rank` zostaje) |
| Przeciąganie / strzałki między kartą `new` i `inProgress` | działa jak między dwiema `new` |
| Import kopii z `inProgress` do starszej wersji aplikacji | poza zakresem: starsza wersja odrzuci plik; PWA aktualizuje się sama |

## Pliki

Zmień: `src/domain/idea.ts`, `src/domain/idea.test.ts`, `src/domain/isIdea.test.ts`, `src/domain/filter.ts`, `src/domain/filter.test.ts`, `src/domain/order.ts`, `src/domain/order.test.ts`, `src/domain/markdown.ts`, `src/domain/markdown.test.ts`, `src/ui/messages.ts`, `src/ui/IdeaCard.tsx`, `src/ui/IdeaCard.test.tsx`, `src/ui/App.tsx`, `src/ui/App.test.tsx`, `src/ui/App.css`.

## Ograniczenia

- Bez nowych zależności i bez nowych pól `Idea`.
- Istniejące testy bez zmian oczekiwań. Jedyny wyjątek: w T06-D6 (`filter.test.ts`) asercja `isDefaultFilter({ status: 'new', … })` zmienia `'new'` na `'board'`.
- Test ID: prefiks `T16-`.

## Kryteria akceptacji

| ID | Plik testu | Przypadek | Oczekiwany wynik |
| -- | ---------- | --------- | ---------------- |
| T16-D1 | `isIdea.test.ts` | `status: 'inProgress'`; `status: 'doing'` | `true`; `false` |
| T16-D2 | `idea.test.ts` | przypięty `new` z `rank: 7` → `inProgress`; potem → `used` | `pinnedAt` bez zmian, `rank` 7; `pinnedAt: null`, `rank` 7 |
| T16-D3 | `filter.test.ts` | `new`, `inProgress`, `used`, `archived`; filtr domyślny; `'active'`; `'inProgress'` | `new`, `inProgress`; bez `archived`; tylko `inProgress` |
| T16-D4 | `order.test.ts` | zwykłe A(`new`, 3), B(`inProgress`, 2), C(`new`, 1); `moveIdea(C, { before: B }, 100)` | `[C]` z `rank 2.5` → kolejność A, C, B |
| T16-D5 | `markdown.test.ts` | po jednym pomyśle każdego statusu | nagłówki `## Nowe (1)`, `## W trakcie (1)`, `## Wykorzystane (1)`, `## Archiwum (1)` w tej kolejności |
| T16-U1 | `IdeaCard.test.tsx` | zmiana statusu karty na „W trakcie” | karta zostaje na tablicy z etykietą `W trakcie`, pinezką i uchwytem; nie ma jej w „Historii” |
| T16-U2 | `App.test.tsx` | tylko pomysły `inProgress` w repozytorium | tablica pokazuje karty i `FilterBar`, brak pustego stanu |

Oraz: `npm run check` → kod 0; CI zielone (Linux + Windows); w PR zrzuty tablicy 360/1280 z kartą „W trakcie” (także przypiętą).

## Review Focus

- Wszystkie miejsca z `status === 'new'` w znaczeniu „na tablicy” przechodzą na `isBoardStatus`, a w znaczeniu „dokładnie nowy” zostają.
- Etykieta przy 360 px nie łamie nagłówka i ma kontrast ≥ 4.5:1 w obu motywach.
- Wsteczna zgodność danych i kopii (T16-D1, stare testy `parseBackup` i storage bez zmian).
