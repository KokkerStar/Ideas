# T09 — Przyciski „Dodaj” i „Historia” z oknami zamiast stałych sekcji

## Status

done (PR #23, review Architekta 2026-12-18)

## Cel

Główny ekran pokazuje tablicę nowych pomysłów z paskiem wyszukiwania. Formularz dodawania nie stoi już na stałe nad tablicą. W nagłówku są dwa przyciski: „Dodaj” otwiera okno dodawania pomysłu, a „Historia” otwiera okno z pomysłami wykorzystanymi i zarchiwizowanymi (z tymi samymi kartami: edycja, status, usuwanie). Wzorzec jest ten sam co w Learnter T20.

## Kontekst

- `PLAN.md` → „Zakres MVP” pkt 1–4, D7 (statusy), D15 (wiersz notesu w polu tytułu), D16 (edycja w karcie), D17 (filtry), D21 (w tym PR).
- Obecny układ: `src/ui/App.tsx` renderuje `QuickAdd`, `FilterBar`, tablicę i `BackupPanel` jedno pod drugim; filtr „Pokaż” przełącza statusy na tablicy.
- Wzorzec okna z Learnter T20 (`KokkerStar/Learnter` → `docs/tasks/T20-add-history-dialogs.md`, PR #58): natywny `<dialog>` + `showModal()` (tło inert, Escape i gest „wstecz” natywnie, natywny zwrot fokusu), zamknięcie kliknięciem w tło przez skrypt, polyfill tylko dla testów (jsdom 31 nie ma `showModal()`/`close()`).
- Skille: `frontend-design`, `vercel-react-best-practices`, `tdd` (zmiana w `src/domain/filter.ts`), `web-design-guidelines` (przed PR).

## Kroki

1. `Dialog` + polyfill testowy + testy T09-D*. Gotowe, gdy `npm test -- src/ui/Dialog` przechodzi.
2. Domena: domyślny filtr tablicy = `new` (D21) + aktualizacja T06-D1/D6. Gotowe, gdy `npm test -- src/domain` przechodzi.
3. Okno „Dodaj” (`QuickAdd` w oknie) + przyciski w nagłówku + status „Dodano pomysł.”; testy T09-A1…A4.
4. Okno „Historia” (`HistoryPanel`) + usunięcie „Pokaż” z paska filtrów; testy T09-H1…H5; dostosowanie istniejących testów wg „Ograniczeń”.
5. CSS okien i paska akcji; ręczna kontrola 360/1280 px; `web-design-guidelines`; `npm run check`.

## Kontrakty

### `src/ui/Dialog.tsx` (nowy)

```ts
type DialogProps = {
  open: boolean;
  onClose: () => void;     // jedyne źródło zamknięcia dla rodzica
  labelledBy: string;      // id nagłówka okna (dostępna nazwa)
  initialFocus?: string;   // selektor CSS elementu, który dostaje fokus po każdym otwarciu
  children: React.ReactNode;
};
export function Dialog(props: DialogProps): React.JSX.Element;
```

Reguły (jak Learnter T20):

- Zawsze renderuje `<dialog className="app-dialog" aria-labelledby={labelledBy}>`. `open: true` → `showModal()`, `open: false` → `close()`. Bez `role="dialog"`, `aria-modal`, własnego focus trapu i własnej obsługi Escape.
- `initialFocus` → po `showModal()` fokus na `dialog.querySelector(initialFocus)`.
- Zdarzenie `close` (Escape, „wstecz”, `close()`) → `onClose()`, gdy `open` jest `true`.
- Klik w tło: `onClose()` tylko, gdy `pointerdown` i `pointerup` były poza `getBoundingClientRect()` okna.
- W nagłówku okna przycisk ✕ z `aria-label="Zamknij"` → `onClose()`; nagłówek `position: sticky`.
- Dzieci zostają zamontowane po zamknięciu (szkic formularza i stan edycji kart przeżywają zamknięcie).

### `src/ui/testing/dialogPolyfill.ts` (nowy) + `vite.config.ts`

- Dla `HTMLDialogElement` bez `showModal`: `showModal()` (zapamiętuje `document.activeElement`, ustawia `open`), `close()` (zdejmuje `open`, przywraca fokus, wysyła zdarzenie `close`). Bez efektu, gdy `HTMLDialogElement` nie istnieje.
- Rejestracja przez `test.setupFiles` w `vite.config.ts`. W testach natywne zamknięcie symuluje `act(() => dialog.close())`.

### Domena — `src/domain/filter.ts` (D21)

- `DEFAULT_IDEA_FILTER.status = 'new'`; `isDefaultFilter` porównuje z `'new'`. `STATUS_FILTERS`, `filterIdeas`, `matchesFilter`, `pickRandomIdea` bez zmian.

### `src/ui/App.tsx`

- Nagłówek: tytuł „Ideas” + pasek akcji: „Dodaj” (przycisk główny, `aria-haspopup="dialog"`, dostępna nazwa „Dodaj pomysł”) i „Historia” (drugorzędny, `aria-haspopup="dialog"`, widoczny licznik `Historia (<n>)`, gdzie n = liczba pomysłów `used` + `archived`; dostępna nazwa zaczyna się od „Historia”).
- Stan `openPanel: 'add' | 'history' | null`; najwyżej jedno okno otwarte.
- Kolejność na ekranie: nagłówek z paskiem akcji, `<p role="status">` z „Dodano pomysł.” (tylko po udanym dodaniu; czyszczony przy kolejnym otwarciu „Dodaj”), `FilterBar`, tablica (tylko `new`), `BackupPanel`.
- Pusta tablica, gdy w historii coś jest: `Brak nowych pomysłów. Dodaj pomysł albo zajrzyj do Historii.` (gdy nie ma żadnych pomysłów — komunikat T04 bez zmian, ale z tekstem „…Kliknij „Dodaj”, żeby zapisać pierwszy pomysł.” zamiast odwołania do pola powyżej).
- Licznik w `FilterBar`: `Widoczne pomysły: <widoczne> z <nowe>` (mianownik = liczba pomysłów `new`).

### Okno „Dodaj”

- Nagłówek okna `Nowy pomysł`; treść = `QuickAdd` (pole „Co ci wpadło do głowy?” jako wiersz notesu D15, „Dodaj szczegóły”, opis, tagi, kolor) — zachowanie i walidacja jak dziś. Fokus po otwarciu: pole tytułu.
- `QuickAdd` dostaje `onAdded?: () => void`. Udany zapis → formularz czyszczony jak dziś, potem `onAdded()` → App zamyka okno i pokazuje status.
- Escape / tło / ✕ zostawiają szkic do ponownego otwarcia. Przycisk „Anuluj” w formularzu (nowy, obok „Dodaj pomysł”) czyści szkic i zamyka okno.
- Błąd zapisu → alert jak dziś w oknie, okno otwarte, szkic zachowany.

### Okno „Historia” — `src/ui/HistoryPanel.tsx` (nowy)

```ts
type HistoryPanelProps = {
  ideas: readonly Idea[];   // wszystkie pomysły z useIdeas; panel sam wybiera used i archived
  ideaService: IdeaService;
};
```

- Nagłówek okna `Historia`; dwie sekcje: `Wykorzystane (<n>)` i `Archiwum (<n>)`, każda z siatką `IdeaCard` w kolejności `createdAt` malejąco (jak tablica). Pusta sekcja → `Brak pomysłów.`; obie puste → jeden komunikat `Historia jest pusta. Tu trafiają pomysły wykorzystane i zarchiwizowane.`
- Karty mają pełne akcje T05 (edycja w karcie, status, usuwanie). Zmiana statusu na „Nowy” przenosi kartę na tablicę (znika z historii); fokus wtedy na nagłówku okna „Historia” (`tabIndex={-1}`). Po usunięciu — też na nagłówek.
- `IdeaCard` dostaje opcjonalne `onTagSelect` — bez niego tagi renderują się jak w T04 (tekst, nie przyciski). Pozostałe zachowanie karty bez zmian.
- Fokus po otwarciu: natywny (pierwszy element fokusowalny = „Zamknij”).

### `src/ui/FilterBar.tsx`

- Bez selecta „Pokaż” (statusy obsługuje Historia). „Szukaj”, chip tagu, „Wyczyść filtry”, „Losuj pomysł”, licznik — bez zmian.

### Teksty UI (dokładnie tak)

| Miejsce | Tekst |
| ------- | ----- |
| przycisk nagłówka (widoczny / nazwa dostępna) | `Dodaj` / `Dodaj pomysł` |
| przycisk nagłówka | `Historia (<n>)` |
| nagłówki okien | `Nowy pomysł`, `Historia` |
| przycisk zamknięcia okna (`aria-label`) | `Zamknij` |
| przycisk w formularzu dodawania | `Anuluj` |
| status po dodaniu (`role="status"`) | `Dodano pomysł.` |
| sekcje historii | `Wykorzystane (<n>)`, `Archiwum (<n>)` |
| pusta sekcja / pusta historia | `Brak pomysłów.` / `Historia jest pusta. Tu trafiają pomysły wykorzystane i zarchiwizowane.` |
| pusta tablica przy niepustej historii | `Brak nowych pomysłów. Dodaj pomysł albo zajrzyj do Historii.` |
| pusta aplikacja | `Tablica jest pusta. Kliknij „Dodaj”, żeby zapisać pierwszy pomysł.` |

## Przypadki brzegowe

| Przypadek | Zachowanie |
| --------- | ---------- |
| Escape / „wstecz” / ✕ / klik w tło | okno zamknięte, fokus na przycisku otwierającym (natywnie) |
| Przeciągnięcie zaznaczenia z wnętrza na tło | nie zamyka |
| Niezapisany szkic w „Dodaj” | zostaje po zamknięciu; „Anuluj” i udany zapis czyszczą |
| Niezapisana edycja karty w „Historii” | zostaje po zamknięciu i ponownym otwarciu |
| Zmiana statusu na „Wykorzystany”/„Archiwum” na tablicy | karta znika z tablicy (fokus na sekcji „Pomysły”, jak T06-U9), licznik „Historia (n)” rośnie |
| Zmiana statusu na „Nowy” w Historii | karta wraca na tablicę, licznik maleje, fokus na nagłówku okna |
| „Losuj pomysł” | losuje tylko spośród widocznych nowych pomysłów |
| Import kopii (T07) z pomysłami `used`/`archived` | trafiają do Historii; licznik aktualny bez przeładowania |
| Błąd odczytu storage | jak dziś: alert, bez przycisków „Dodaj”/„Historia” |
| Długa historia, klawiatura ekranowa iPhone | treść przewija się w oknie, nagłówek z ✕ widoczny, tło się nie przewija |
| 360 px i 1280 px | brak poziomego przewijania z zamkniętymi i z każdym otwartym oknem |

## Pliki

Utwórz: `src/ui/Dialog.tsx`, `src/ui/Dialog.test.tsx`, `src/ui/HistoryPanel.tsx`, `src/ui/HistoryPanel.test.tsx`, `src/ui/testing/dialogPolyfill.ts`.

Zmień: `src/domain/filter.ts`, `src/domain/filter.test.ts`, `src/ui/App.tsx`, `src/ui/QuickAdd.tsx`, `src/ui/FilterBar.tsx`, `src/ui/IdeaCard.tsx`, `src/ui/messages.ts`, `src/ui/App.css`, `src/ui/App.test.tsx`, `src/ui/IdeaCard.test.tsx`, `src/ui/FilterBar.test.tsx`, `src/ui/BackupPanel.test.tsx` (tylko jeśli dojście do widoku tego wymaga), `vite.config.ts`.

## Ograniczenia

- Bez nowych zależności i bibliotek UI. `src/app/`, `src/storage/`, model danych i `IdeaEditor` bez zmian; UI nie importuje `storage/`.
- Zmiany istniejących testów tylko w krokach dochodzenia do widoku i w miejscach wynikających z D21:
  - przed polem „Co ci wpadło do głowy?” — klik `Dodaj pomysł` (T04-U2…U7, RF2, RF3);
  - zamiast `Pokaż` → `Archiwum`/`Wszystkie` — otwarcie „Historii” (T05-U6, T06-U2);
  - T06-U1, U9 i T06-D1/D6: oczekiwania zgodne z tablicą tylko `new` (np. start `Widoczne pomysły: 1 z 1`, `Żółw` w Historii); pozostałe asercje o danych bez zmian.
- Edycja karty zostaje w karcie (D16) — także w Historii. Okno edycji to ewentualnie osobne zadanie (patrz „Review Focus”).
- Test ID: prefiks `T09-`.

## Kryteria akceptacji

| ID | Plik testu | Przypadek | Oczekiwany wynik |
| -- | ---------- | --------- | ---------------- |
| T09-D1 | `Dialog.test.tsx` | `open` false → true → false | `dialog.open` false → true → false; przy true `getByRole('dialog', { name })` |
| T09-D2 | `Dialog.test.tsx` | otwarte; `dialog.close()` | `onClose` raz |
| T09-D3 | `Dialog.test.tsx` | `pointerdown` + `pointerup` poza prostokątem | `onClose` raz |
| T09-D4 | `Dialog.test.tsx` | `pointerdown` wewnątrz, `pointerup` poza | `onClose` niewywołane |
| T09-D5 | `Dialog.test.tsx` | klik ✕ „Zamknij” | `onClose` raz |
| T09-D6 | `Dialog.test.tsx` | `initialFocus="input"` | fokus na tym polu po otwarciu |
| T09-A1 | `App.test.tsx` | start | przyciski „Dodaj pomysł” i „Historia (…)”; brak pola „Co ci wpadło do głowy?” w drzewie dostępności |
| T09-A2 | `App.test.tsx` | „Dodaj” → tytuł + Enter | okno zamknięte, `Dodano pomysł.`, karta na tablicy, fokus na „Dodaj pomysł” |
| T09-A3 | `App.test.tsx` | „Dodaj” → wpisz tytuł → `dialog.close()` → „Dodaj” | tytuł zachowany; „Anuluj” → „Dodaj” → pole puste |
| T09-A4 | `App.test.tsx` | `save` odrzuca | alert zapisu w oknie, okno otwarte, tytuł zachowany |
| T09-H1 | `HistoryPanel.test.tsx` | repo: 1 `new`, 1 `used`, 1 `archived` | tablica: 1 karta; „Historia (2)”; w oknie sekcje `Wykorzystane (1)` i `Archiwum (1)` |
| T09-H2 | `HistoryPanel.test.tsx` | w Historii status `archived` → „Nowy” | karta na tablicy, „Historia (1)”, fokus na nagłówku „Historia” |
| T09-H3 | `HistoryPanel.test.tsx` | na tablicy status → „Wykorzystany” | karta znika z tablicy, „Historia (n+1)”, po otwarciu karta w `Wykorzystane` |
| T09-H4 | `HistoryPanel.test.tsx` | Historia → „Edytuj” → zmiana tytułu → zamknij → otwórz | edycja otwarta ze zmienionym tytułem |
| T09-H5 | `HistoryPanel.test.tsx` | brak `used` i `archived` | `Historia jest pusta. …`; tagi kart w Historii to tekst, nie przyciski |

Oraz:

- [ ] Istniejące testy zielone po zmianach dozwolonych w „Ograniczeniach”; `npm run check` → kod 0; CI zielone (oba joby).
- [ ] Ręcznie (`npm run build` ; `npm run preview`, Chrome/Edge): Escape, klik w tło, ✕, zwrot fokusu, brak przewijania tła; przy 360 px i 1280 px `scrollWidth <= clientWidth` z zamkniętymi i z każdym otwartym oknem. Zrzuty w raporcie.
- [ ] Skill `web-design-guidelines` na `src/ui/`; uwagi poprawione albo opisane w raporcie.
- [ ] Diff tylko w plikach z sekcji „Pliki”.

## Review Focus

- Natywne zachowanie okna bez duplikatów (brak własnego Escape i focus trapu); stan rodzica nadąża za zdarzeniem `close`.
- Szybkie dodawanie zostaje szybkie: jeden klik/tap „Dodaj”, fokus od razu w polu, Enter zapisuje i zamyka.
- Fokus nie ginie, gdy karta przechodzi między tablicą a Historią.
- iPhone Safari (PWA): klawiatura w „Dodaj”, przewijanie długiej Historii; Architekt sprawdza 360 px w Playwright i prosi Dawida o test na telefonie.
- Okno edycji karty: w tym zadaniu **nie** ujednolicamy. Edycja w karcie działa tak samo na tablicy i w Historii, a okno edycji otwierane z okna Historii oznaczałoby okno w oknie. Jeśli po T09 edycja w karcie będzie za ciasna, osobne zadanie T10 może przenieść ją do okna (wtedy z tablicy) razem z ewentualnym przeniesieniem „Kopii zapasowej” za przycisk.
