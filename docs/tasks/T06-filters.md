# T06 — Filtry, wyszukiwanie i „Losuj pomysł”

## Status

done (PR #15, review Architekta 2026-12-15)

## Cel

Nad tablicą jest pasek filtrów: wyszukiwarka, wybór statusu (domyślnie bez archiwum) i aktywny filtr tagu ustawiany kliknięciem tagu na karcie. Tablica pokazuje tylko pasujące karty, a „Losuj pomysł” zaznacza losową widoczną kartę i przenosi na nią fokus.

## Kontekst

- `PLAN.md` → „Zakres MVP” pkt 4, „Przypadki brzegowe” (pusty stan, wyszukiwanie, losowanie), D7 (archiwum ukryte domyślnie), D17 (w tym PR).
- Domena: `Idea`, `IdeaStatus`, `IDEA_STATUSES` (T02). Karta i tablica: `src/ui/IdeaCard.tsx`, `src/ui/App.tsx` (T04, T05).
- Uwaga z review T05: przy 4 kolumnach (1280 px) „Usuń” spada do drugiej linii stopki karty. Poprawka w tym zadaniu.
- Skille: `tdd` (domena), `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines` (przed PR).

## Kroki

Kolejność, testy i szczegóły: [`T06-filters.plan.md`](T06-filters.plan.md).

## Kontrakty

**`src/domain/filter.ts`** (eksport przez `src/domain/index.ts`):

```ts
export const STATUS_FILTERS = ['active', 'new', 'used', 'archived', 'all'] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number]; // 'active' = new + used

export type IdeaFilter = { status: StatusFilter; tag: string | null; query: string };
export const DEFAULT_IDEA_FILTER: IdeaFilter = { status: 'active', tag: null, query: '' };

/** Małe litery (pl), bez znaków diakrytycznych; „ł” → „l”. Białe znaki bez zmian. */
export function normalizeSearchText(text: string): string;
export function matchesFilter(idea: Idea, filter: IdeaFilter): boolean;
/** Zachowuje kolejność wejścia; nie mutuje tablicy. */
export function filterIdeas(ideas: readonly Idea[], filter: IdeaFilter): Idea[];
export function isDefaultFilter(filter: IdeaFilter): boolean;
/** 0 pomysłów → null; 1 → ten pomysł; ≥ 2 → losowy z pominięciem previousId. random() ∈ [0, 1). */
export function pickRandomIdea(
  ideas: readonly Idea[],
  previousId: string | null,
  random: () => number,
): Idea | null;
```

Reguły:

- **Status:** `active` → `new` i `used`; `all` → wszystkie; pozostałe → dokładnie ten status.
- **Tag:** `tag !== null` → pomysł ma ten tag (dokładne porównanie; tagi są już znormalizowane).
- **Fraza:** `normalizeSearchText(query)` dzielona po białych znakach; puste słowa pomijane. Każde słowo musi wystąpić jako fragment tekstu `normalizeSearchText([title, description, ...tags].join(' '))`. Fraza z samych spacji = brak filtra.
- **Losowanie:** kandydaci = `ideas` bez `previousId` (gdy jest ≥ 2 pomysłów); indeks `Math.min(Math.floor(random() * n), n - 1)`.
- `isDefaultFilter` → `status === 'active'`, `tag === null`, `query.trim() === ''`.

**UI.** `App` trzyma `IdeaFilter` i `pickedId: string | null` w stanie (D17), liczy widoczne karty przez `filterIdeas` i przekazuje je do siatki. Nowy komponent `FilterBar` (stan kontrolowany przez `App`) renderuje się między `QuickAdd` a tablicą, gdy jest ≥ 1 pomysł.

- Tag na karcie: `<li className="card__tag">` zostaje, w środku `<button>` z tekstem `#<tag>`, który ustawia filtr tagu (IdeaCard dostaje `onTagSelect: (tag: string) => void`).
- Wylosowana karta ma klasę `card--picked` (wyraźny obrys w kolorze akcentu) i `tabIndex={-1}` na `<article>`. Zaznaczenie znika przy zmianie filtra i gdy karta znika z widoku.

**Teksty UI** (dokładnie tak):

| Miejsce | Tekst |
| ------- | ----- |
| region paska (`role="search"`, `aria-label`) | `Filtry pomysłów` |
| pole wyszukiwania (`type="search"`, widoczna etykieta) | `Szukaj` |
| select statusu (widoczna etykieta) | `Pokaż` |
| opcje selecta (`active`, `new`, `used`, `archived`, `all`) | `Aktywne`, `Nowe`, `Wykorzystane`, `Archiwum`, `Wszystkie` |
| aktywny filtr tagu (tekst) | `Tag: #<tag>` |
| przycisk usunięcia filtra tagu (widoczny `×`, nazwa dostępna) | `Usuń filtr tagu: <tag>` |
| nazwa dostępna tagu na karcie (widoczny tekst bez zmian: `#<tag>`) | `Filtruj po tagu: <tag>` |
| przycisk czyszczenia (widoczny tylko, gdy filtr nie jest domyślny) | `Wyczyść filtry` |
| przycisk losowania | `Losuj pomysł` |
| licznik (`role="status"`) | `Widoczne pomysły: <widoczne> z <wszystkie>` |
| wynik losowania (`role="status"`) | `Wylosowano: <tytuł>` |
| brak wyników (w sekcji tablicy, z przyciskiem `Wyczyść filtry`) | `Żaden pomysł nie pasuje do filtrów.` |

Pusta tablica (0 pomysłów) bez zmian: komunikat T04, bez paska filtrów.

**Fokus**

| Zdarzenie | Fokus trafia na |
| --------- | --------------- |
| klik tagu na karcie | przycisk `Usuń filtr tagu: <tag>` |
| usunięcie filtra tagu | pole `Szukaj` |
| `Wyczyść filtry` (w pasku albo w komunikacie braku wyników) | pole `Szukaj` |
| `Losuj pomysł` | `<article>` wylosowanej karty |
| karta z fokusem znika z widoku po zmianie statusu lub edycji (nie pasuje już do filtra) | sekcja tablicy „Pomysły” |

## Pliki

- `src/domain/filter.ts`, `src/domain/filter.test.ts` — utwórz
- `src/domain/index.ts` — zmień (eksport `filter`)
- `src/ui/FilterBar.tsx` — utwórz
- `src/ui/FilterBar.test.tsx` — utwórz (testy T06-U*, przez `<App>`)
- `src/ui/App.tsx`, `src/ui/IdeaCard.tsx`, `src/ui/App.css`, `src/ui/messages.ts` — zmień
- `src/ui/IdeaCard.test.tsx` — zmień tylko test T05-U6 (patrz „Ograniczenia”)

## Ograniczenia

- Bez nowych zależności. Filtry nie trafiają do storage ani URL (D17).
- `IdeaService` i `storage/` bez zmian.
- Testy T04 (`App.test.tsx`) przechodzą bez zmian. W `IdeaCard.test.tsx` zmienia się tylko T05-U6: po wyborze statusu „Archiwum” karta znika przy domyślnym filtrze (D7, D17), więc test ustawia `Pokaż` = `Archiwum`, pobiera kartę ponownie (`findByRole('article')`) i sprawdza te same asercje (`card--archived`, etykieta „Archiwum”). Pozostałe testy T05 bez zmian.
- `Math.random` tylko w `App` (domena dostaje `random` w argumencie).
- Pasek filtrów mieści się od 360 px (elementy zawijają się, bez poziomego przewijania).

## Kryteria akceptacji

Domena (`src/domain/filter.test.ts`):

- [ ] **T06-D1** `filterIdeas(ideas, DEFAULT_IDEA_FILTER)` pomija `archived`, zostawia `new` i `used` w kolejności wejścia; tablica wejściowa niezmieniona.
- [ ] **T06-D2** status `new`, `used`, `archived` → tylko ten status; `all` → wszystkie.
- [ ] **T06-D3** `tag: 'web'` → tylko pomysły z tagiem `web` (pomysł z tagiem `webdev` odpada).
- [ ] **T06-D4** `normalizeSearchText('Żółć ŁĄKA')` → `'zolc laka'`; fraza `zolw` znajduje tytuł `Żółw`, fraza `ŁÓDŹ` znajduje opis z `lodz`, fraza `pwa` znajduje pomysł tylko z tagiem `pwa`.
- [ ] **T06-D5** fraza `apka web` → tylko pomysły zawierające oba słowa (w dowolnych polach); fraza `'   '` → brak filtra.
- [ ] **T06-D6** status + tag + fraza działają łącznie; `isDefaultFilter` → `true` dla `{ status: 'active', tag: null, query: '  ' }`, `false` po zmianie dowolnego pola.
- [ ] **T06-D7** `pickRandomIdea([], null, r)` → `null`; `[a]` z `previousId = a.id` → `a`; `[a, b]` z `previousId = a.id` → `b` dla `random` = `() => 0` i `() => 0.999`; `[a, b, c]` z `previousId = b.id`, `() => 0.5` → `c`; `previousId` spoza listy → losuje ze wszystkich; `() => 1` nie wychodzi poza listę.

UI (`src/ui/FilterBar.test.tsx`, `jsdom` + `user-event`, przez `<App>` na repozytorium in-memory z pomysłami: `Apka` (new, tagi `web`, `pwa`), `Żółw` (used, tag `zoo`), `Stary` (archived, tag `web`)):

- [ ] **T06-U1** start: karty `Apka` i `Żółw`, bez `Stary`; licznik `Widoczne pomysły: 2 z 3`; brak przycisku `Wyczyść filtry`.
- [ ] **T06-U2** `Pokaż` → `Archiwum` → tylko `Stary`; `Wszystkie` → trzy karty.
- [ ] **T06-U3** `Szukaj` = `zolw` → tylko `Żółw`; wyczyszczenie pola → `Apka` i `Żółw`.
- [ ] **T06-U4** klik `Filtruj po tagu: web` na karcie `Apka` → tylko `Apka` (archiwum dalej ukryte), tekst `Tag: #web`, fokus na `Usuń filtr tagu: web`; klik → obie aktywne karty, fokus na `Szukaj`.
- [ ] **T06-U5** `Szukaj` = `xyz` → `Żaden pomysł nie pasuje do filtrów.`; `Wyczyść filtry` w komunikacie → pole puste, `Pokaż` = `Aktywne`, obie aktywne karty, fokus na `Szukaj`.
- [ ] **T06-U6** `Szukaj` = `xyz` → `Losuj pomysł` nieaktywny (`disabled`).
- [ ] **T06-U7** `Szukaj` = `apka` → `Losuj pomysł` → karta `Apka` ma klasę `card--picked` i fokus; `Wylosowano: Apka`.
- [ ] **T06-U8** przy dwóch widocznych kartach trzy kolejne losowania → za każdym razem inna karta niż poprzednio.
- [ ] **T06-U9** status karty `Apka` → `Archiwum` przy filtrze `Aktywne` → karty nie ma, fokus na sekcji „Pomysły”; licznik `Widoczne pomysły: 1 z 3`.
- [ ] **T06-U10** pusta tablica: komunikat T04, brak regionu `Filtry pomysłów`.

Ręcznie (opis w raporcie, zrzuty 360 i 1280 px):

- [ ] 360 px: pasek filtrów bez poziomego przewijania; wyszukiwarka na pełną szerokość.
- [ ] 1280 px, 4 kolumny: stopka karty (`Edytuj`, select statusu, `Usuń`) w jednej linii przy statusie `Wykorzystany`.
- [ ] Wylosowana karta wyraźnie odróżnia się od zwykłego fokusu klawiatury i od archiwum; kontrast obrysu do tła ≥ 3:1.
- [ ] Całość klawiaturą: Tab przez pasek filtrów i tagi kart; fokus zawsze widoczny.
- [ ] Skill `web-design-guidelines` na `src/ui/`; uwagi poprawione albo opisane w raporcie.

Ogólne:

- [ ] `npm run check` → kod 0; CI zielone (oba joby).
- [ ] Diff zawiera tylko pliki z sekcji „Pliki”.

## Review Focus

- `ł` i wielkie litery w wyszukiwaniu (`NFD` nie rozkłada `ł`).
- Fokus nie ginie, gdy karta znika z widoku (U9) ani po usunięciu filtra tagu.
- Losowanie nie powtarza karty i nie wychodzi poza listę dla `random() = 1`.
- Zmiana statusu albo usunięcie karty po losowaniu nie zostawia zaznaczenia na niewidocznej karcie.
- Licznik i komunikat wyniku losowania jako `role="status"` nie dublują się z alertami kart.
