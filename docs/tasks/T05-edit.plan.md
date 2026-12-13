# T05 — Edycja, status i usuwanie: plan wdrożenia

> **Dla Budowniczego:** zadania po kolei, odhaczając kroki. Przy sprzeczności wygrywa specyfikacja; rozbieżność opisz w raporcie („Odstępstwa”). `tdd` w zadaniu 1, `frontend-design` i `vercel-react-best-practices` w zadaniach 2–4, `web-design-guidelines` w zadaniu 5.

**Cel:** edycja w miejscu, zmiana statusu i usuwanie z potwierdzeniem na każdej karcie.

**Architektura:** serwis dostaje `update` i `remove`. `IdeaCard` trzyma tryb `'view' | 'edit' | 'confirmDelete'` i woła serwis; `IdeaEditor` to formularz edycji złożony ze wspólnych pól z `fields.tsx`. Lista odświeża się przez istniejące `subscribe` → `useIdeas`.

**Spec:** [`T05-edit.md`](T05-edit.md)

## Global Constraints

- Teksty UI dokładnie z tabeli „Teksty UI” specyfikacji; komunikaty walidacji z `ideaErrorMessage`.
- UI importuje tylko `../app` i `../domain`.
- Testy T04 w `App.test.tsx` bez zmian i zielone po każdym zadaniu.
- Bez nowych zależności.

## Review Focus

1. **Karta znika w trakcie edycji** (odświeżenie listy po zmianie innej karty przemontowuje komponent i gubi wpisany tekst) → zadanie 3: `key={idea.id}` na `<li>` zostaje stabilny, a stan edycji żyje w `IdeaCard`; test: edycja karty A, zmiana statusu karty B, w polu A dalej wpisany tekst.
2. **Podwójny zapis lub usunięcie** (dwuklik) → zadanie 3: przyciski zablokowane podczas operacji (`pending`); test: dwuklik „Usuń na stałe” → `repo.remove` wywołany raz.
3. **Select statusu wysyła zapis przy każdym renderze** albo przy tej samej wartości → zadanie 3: zapis tylko w `onChange` z inną wartością.
4. **Escape w polu opisu też anuluje** i gubi długi tekst → zadanie 2: Escape anuluje tylko w polu Tytuł; w opisie i tagach nic nie robi. Test w U3 (Tytuł) + sprawdzenie, że Escape w Opisie zostawia tryb edycji.
5. **Fokus ginie po usunięciu** (element usunięty z DOM) → zadanie 4: fokus na sekcji „Pomysły” ustawiany po odświeżeniu listy (ref sekcji w `App`, przekazany jako `onDeleted` callback); test U7.

---

### Zadanie 1: Serwis `update` i `remove` (TDD)

**Pliki:** `src/app/ideaService.ts`, `src/app/ideaService.test.ts`, `src/app/index.ts`.

**Interfejsy:**
- Konsumuje: `updateIdea`, `IdeaPatch` z `../domain`; `repo.list`, `repo.save`, `repo.remove`.
- Produkuje: `IdeaService.update`, `IdeaService.remove`, `IdeaNotFoundError`.

- [ ] **Krok 1:** testy T05-S1…S6. Do S3 i S6 repozytorium-szpieg: `{ ...createInMemoryIdeaRepository([idea]), save: vi.fn(...) }`. `npm test -- src/app` → FAIL.
- [ ] **Krok 2:** `update`: `const current = (await repo.list()).find(i => i.id === id)`; brak → `throw new IdeaNotFoundError(id)`; `updateIdea(current, patch, deps.now())`; błąd walidacji → zwróć; `result.idea.updatedAt === current.updatedAt` → zwróć bez zapisu; inaczej `save` + listenery. `remove`: `repo.remove(id)` + listenery. `npm test -- src/app` → PASS.

### Zadanie 2: Wspólne pola i edytor

**Pliki:** utwórz `src/ui/fields.tsx`, `src/ui/IdeaEditor.tsx`; zmień `src/ui/QuickAdd.tsx`, `src/ui/messages.ts`.

**Interfejsy:**
- Produkuje:
  - `DescriptionField`, `TagsField`, `ColorPicker`: kontrolowane, z propsami `value`, `onChange`, `errors?: IdeaError[]`, `inputRef?`;
  - `IdeaEditor({ idea, onSave, onCancel, pending, errors })`, gdzie `onSave(patch: IdeaPatch)` dostaje tytuł, opis, tagi (`split(',')`) i kolor.

- [ ] **Krok 1:** wydziel pola z `QuickAdd` do `fields.tsx` bez zmiany znaczników, ARIA i klas. `npm test -- src/ui/App.test.tsx` → PASS (wszystkie testy T04).
- [ ] **Krok 2:** `IdeaEditor`: `<form>` z polem Tytuł (etykieta „Tytuł”), polami z `fields.tsx`, „Zapisz zmiany” i „Anuluj”; Escape tylko w polu Tytuł woła `onCancel`. Teksty T05 dopisane w `messages.ts`.

### Zadanie 3: Karta z trybami

**Pliki:** `src/ui/IdeaCard.tsx`, `src/ui/IdeaCard.test.tsx`, `src/ui/App.tsx`.

**Interfejsy:**
- Produkuje: `IdeaCard({ idea, ideaService, onDeleted }: { idea: Idea; ideaService: IdeaService; onDeleted: () => void })`.

- [ ] **Krok 1:** testy T05-U1…U10 oraz z Review Focus 1–4. Uruchom → FAIL.
- [ ] **Krok 2:** `IdeaCard`:
  - stan `mode`, `pending`, `errors` i `alert` (`'save' | 'delete' | 'missing' | null`);
  - `IdeaNotFoundError` → `alert = 'missing'`, inne odrzucenia → `'save'` albo `'delete'`;
  - fokus wg tabeli specyfikacji (refy do „Edytuj”, „Usuń” i „Anuluj”, ustawiane w efekcie po zmianie `mode`).
- [ ] **Krok 3:** `App`: sekcja tablicy z `tabIndex={-1}`, `aria-label="Pomysły"` i `ref`; `onDeleted` ustawia fokus na sekcji. Testy → PASS.

### Zadanie 4: Wygląd

**Pliki:** `src/ui/App.css`.

- [ ] **Krok 1:** stopka karty (select + przyciski tekstowe w kolorze akcentu, odstęp od treści), etykieta statusu w stylu tagu, `card--archived` (`filter: saturate(0.35)` tylko na tle, np. przez pseudo-element `::before` z tłem karty), formularz edycji na tle karty (pola z `--surface-control`), potwierdzenie usunięcia z przyciskiem „Usuń na stałe” w kolorze `--error` (biały tekst, kontrast ≥ 4.5:1).
- [ ] **Krok 2:** `npm run dev`: 360 px i 1280 px, karta w każdym trybie, karta archiwalna; Tab przez wszystkie kontrolki.

### Zadanie 5: Weryfikacja i PR

- [ ] **Krok 1:** `web-design-guidelines` na `src/ui/`; poprawki albo opis w raporcie.
- [ ] **Krok 2:** `npm run check` → kod 0; PR z szablonu; CI zielone (oba joby).
