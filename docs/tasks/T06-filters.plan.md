# T06 — Filtry, wyszukiwanie i „Losuj pomysł”: plan wdrożenia

> **Dla Budowniczego:** zadania po kolei, odhaczając kroki. Przy sprzeczności wygrywa specyfikacja; rozbieżność opisz w raporcie („Odstępstwa”). `tdd` w zadaniu 1, `frontend-design` i `vercel-react-best-practices` w zadaniach 2–4, `web-design-guidelines` w zadaniu 5.

**Cel:** pasek filtrów (fraza, status, tag) nad tablicą i „Losuj pomysł” z widocznych kart.

**Architektura:** reguły filtra i losowania to czyste funkcje w `src/domain/filter.ts`. `App` trzyma `IdeaFilter` i `pickedId` w `useState`, liczy `visibleIdeas = useMemo(() => filterIdeas(ideas, filter), …)` i przekazuje stan do kontrolowanego `FilterBar`. `IdeaCard` dostaje `onTagSelect` i `picked`.

**Spec:** [`T06-filters.md`](T06-filters.md)

## Global Constraints

- Teksty UI dokładnie z tabeli „Teksty UI” specyfikacji (dopisz je do `messages.ts`).
- UI importuje tylko `../app` i `../domain`. `IdeaService` bez zmian.
- `App.test.tsx` bez zmian i zielony po każdym zadaniu. `IdeaCard.test.tsx`: zmiana tylko T05-U6 w zadaniu 2 (spec → „Ograniczenia”); reszta bez zmian i zielona.
- Bez nowych zależności.

## Review Focus

1. **`ł` nie znika w `NFD`** → zadanie 1: `normalizeSearchText` zamienia `ł` na `l` po `toLocaleLowerCase('pl')`; test T06-D4.
2. **Fokus ginie, gdy karta z fokusem wypada z filtra** (React usuwa element, fokus spada na `body`) → zadanie 4: sekcja tablicy pamięta, że miała fokus, i po zmianie listy widocznych kart odzyskuje go; test T06-U9.
3. **Zaznaczenie losowania wisi na niewidocznej karcie** → zadanie 3: `pickedId` zerowany przy każdej zmianie filtra; `picked` liczone jako `pickedId` obecne w `visibleIdeas`; test w zadaniu 3.
4. **Tag-przycisk psuje testy T04/T05** (szukają `listitem` z tekstem `#web`) → zadanie 2: `<li className="card__tag">` zostaje, w środku `<button>` z tekstem `#<tag>` i `aria-label`.
5. **Licznik ogłaszany przy każdym renderze** → zadanie 2: jeden `role="status"` z licznikiem w `FilterBar`, tekst zależny tylko od liczb.

---

### Zadanie 1: Domena filtra i losowania (TDD)

**Pliki:** `src/domain/filter.ts`, `src/domain/filter.test.ts`, `src/domain/index.ts`.

**Interfejsy:** produkuje wszystko z sekcji „Kontrakty → `src/domain/filter.ts`” specyfikacji.

- [ ] **Krok 1:** testy T06-D1…D7 (fabryka pomysłów jak w `idea.test.ts`). `npm test -- src/domain` → FAIL.
- [ ] **Krok 2:** implementacja według reguł specyfikacji. `normalizeSearchText`: `toLocaleLowerCase('pl')` → `normalize('NFD')` → usuń `\p{M}` → `ł` na `l`. `npm test -- src/domain` → PASS.

### Zadanie 2: `FilterBar`, filtrowanie tablicy i tag na karcie

**Pliki:** `src/ui/FilterBar.tsx`, `src/ui/FilterBar.test.tsx`, `src/ui/App.tsx`, `src/ui/IdeaCard.tsx`, `src/ui/IdeaCard.test.tsx` (tylko T05-U6), `src/ui/messages.ts`, `src/ui/App.css`.

**Interfejsy:**
- Konsumuje: `filterIdeas`, `isDefaultFilter`, `DEFAULT_IDEA_FILTER`, `STATUS_FILTERS`, `IdeaFilter` z `../domain`.
- Produkuje:

```ts
type FilterBarProps = {
  filter: IdeaFilter;
  onFilterChange: (filter: IdeaFilter) => void;
  visibleCount: number;
  totalCount: number;
  onPick: () => void;            // zadanie 3; do tego czasu przycisk nieaktywny
  pickedTitle: string | null;    // zadanie 3
  searchInputRef: React.RefObject<HTMLInputElement | null>;
};
```

`IdeaCard` dostaje `onTagSelect: (tag: string) => void`.

- [ ] **Krok 1:** testy T06-U1…U5 i U10. `npm test -- src/ui/FilterBar` → FAIL.
- [ ] **Krok 1b:** T05-U6 w `IdeaCard.test.tsx`: po `selectOptions(statusSelect, 'archived')` → `selectOptions(getByLabelText('Pokaż'), 'archived')`, potem `const article = await screen.findByRole('article')` i dotychczasowe asercje.
- [ ] **Krok 2:** `FilterBar`: `role="search"` z polem `Szukaj`, selectem `Pokaż`, chipem tagu (gdy `filter.tag !== null`), `Wyczyść filtry` (gdy `!isDefaultFilter`), `Losuj pomysł`, licznikiem. Ref pola wyszukiwania trzyma `App` (fokus po czyszczeniu). `App`: stan filtra, `visibleIdeas`, komunikat braku wyników z `Wyczyść filtry`, pasek tylko przy ≥ 1 pomyśle. Fokus po kliknięciu tagu: na przycisk usunięcia chipu (ref w `FilterBar`, efekt po zmianie `filter.tag` na niepusty wywołany kliknięciem — nie przy pierwszym renderze). `npm test` → PASS.

### Zadanie 3: „Losuj pomysł”

**Pliki:** `src/ui/App.tsx`, `src/ui/IdeaCard.tsx`, `src/ui/FilterBar.test.tsx`, `src/ui/App.css`.

**Interfejsy:** konsumuje `pickRandomIdea`; `IdeaCard` dostaje `picked: boolean`.

- [ ] **Krok 1:** testy T06-U6…U8 oraz: po losowaniu zmiana frazy → żadna karta nie ma `card--picked`. → FAIL.
- [ ] **Krok 2:** `App`: `pickRandomIdea(visibleIdeas, pickedId, Math.random)`; ustaw `pickedId`; fokus na `<article>` wylosowanej karty po renderze (np. ref-mapa albo `document.getElementById` z id karty; `tabIndex={-1}` tylko na wylosowanej). Każda zmiana filtra zeruje `pickedId`. `Wylosowano: <tytuł>` z `pickedTitle`. → PASS.

### Zadanie 4: Fokus po zniknięciu karty i stopka karty

**Pliki:** `src/ui/App.tsx`, `src/ui/App.css`, `src/ui/FilterBar.test.tsx`.

- [ ] **Krok 1:** test T06-U9. → FAIL.
- [ ] **Krok 2:** w `App`: `onFocus` sekcji ustawia `boardHadFocusRef = true`, `onBlur` z `relatedTarget` poza sekcją (i różnym od `null`) ustawia `false`. `useLayoutEffect` po zmianie `visibleIdeas`: gdy `boardHadFocusRef.current` i `document.activeElement` jest poza sekcją → `sectionRef.current.focus()`. Istniejące `onDeleted` może zostać. → PASS.
- [ ] **Krok 3:** stopka karty: na 1280 px (4 kolumny) `Edytuj`, select i `Usuń` w jednej linii przy statusie `Wykorzystany` (np. select `flex: 1 1 auto; min-width: 0` albo mniejsze odstępy). Sprawdź też 360 px.

### Zadanie 5: Przegląd UI i raport

- [ ] **Krok 1:** `web-design-guidelines` na `src/ui/`; popraw albo opisz uwagi.
- [ ] **Krok 2:** zrzuty 360 i 1280 px (pasek filtrów, aktywny tag, wylosowana karta, brak wyników).
- [ ] **Krok 3:** `npm run check` → kod 0; PR `t06-filters` z raportem wg szablonu.
