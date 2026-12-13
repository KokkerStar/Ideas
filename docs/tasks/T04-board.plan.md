# T04 — Tablica kart i szybkie dodawanie: plan wdrożenia

> **Dla Budowniczego:** zadania po kolei, odhaczając kroki. Przy sprzeczności wygrywa specyfikacja; rozbieżność opisz w raporcie („Odstępstwa”). `tdd` w zadaniu 1, `frontend-design` i `vercel-react-best-practices` w zadaniach 3–5, `web-design-guidelines` w zadaniu 6.

**Cel:** pole szybkiego dodawania + tablica kart zapisanych w `localStorage`.

**Architektura:** `main.tsx` składa repozytorium localStorage → `createIdeaService` → `<App ideaService>`. `useIdeas` ładuje listę i odświeża ją po zdarzeniu z `subscribe`. `QuickAdd` woła `ideaService.add` i mapuje `IdeaError` na teksty z `messages.ts`. `IdeaCard` renderuje jedną kartę.

**Stack:** React 19, CSS custom properties, Vitest + RTL + `user-event`.

**Spec:** [`T04-board.md`](T04-board.md)

## Global Constraints

- UI importuje tylko z `../app` i `../domain`; `storage` wyłącznie w `main.tsx`.
- Teksty UI dokładnie z tabeli „Teksty UI” specyfikacji.
- Tokeny kolorów i typografii dokładnie z `PLAN.md` → D15.
- Bez nowych zależności poza `@testing-library/user-event@^14`.

## Review Focus

1. **Podwójne ładowanie w `StrictMode`** (efekt uruchamiany 2×) zostawia nieaktualny stan → zadanie 3: flaga `cancelled` w efekcie; test U5 przechodzi pod `StrictMode` (renderuj w teście z `<StrictMode>`).
2. **Podwójne wysłanie formularza** (Enter + klik w trakcie zapisu) tworzy dwa pomysły → zadanie 4: przycisk i Enter zablokowane, gdy `submitting`; test: dwa szybkie Entery → jedna karta.
3. **Komunikat błędu zostaje po poprawce** → zadanie 4: błędy czyszczone przy kolejnym wysłaniu; test: U3, potem poprawny tytuł → brak komunikatu.
4. **Tytuł z samych spacji w środku słów** (np. 60 znaków bez spacji) rozpycha siatkę → zadanie 5: `min-width: 0` na elemencie siatki + `overflow-wrap: anywhere`; sprawdzenie ręczne 360 px.
5. **Zmiana listy w innej karcie przeglądarki** nie jest widoczna do przeładowania → poza zakresem T04 (nasłuch `storage` rozważymy później); tylko odnotuj w raporcie, jeśli zauważysz.

---

### Zadanie 1: Serwis pomysłów (TDD)

**Pliki:** utwórz `src/app/ideaService.ts`, `src/app/ideaService.test.ts`; zmień `src/app/index.ts`.

**Interfejsy:**
- Konsumuje: `createIdea`, `IdeaDraft`, `IdeaResult`, `Idea` z `../domain`; `IdeaRepository` (typ) i `createInMemoryIdeaRepository` (tylko w teście) z `../storage`.
- Produkuje: `IdeaService`, `createIdeaService` (kontrakt w specyfikacji).

- [ ] **Krok 1:** testy T04-S1…S4 (nazwy od ID). Do S4 repozytorium testowe: `{ ...createInMemoryIdeaRepository(), save: () => Promise.reject(new Error('quota')) }`. `npm test -- src/app` → FAIL (brak modułu).
- [ ] **Krok 2:** implementacja: `add` woła `createIdea(draft, { now: deps.now(), newId: deps.newId })`; przy `ok` → `await repo.save(idea)`, potem listenery (`Set<() => void>`); przy błędach zwraca wynik bez zapisu. `npm test -- src/app` → PASS.

### Zadanie 2: Zależność testowa

**Pliki:** `package.json`, `package-lock.json`.

- [ ] **Krok 1:** `npm install -D @testing-library/user-event@^14`. Oczekiwane: `npm ci` bez błędów; `package-lock.json` bez nowych pakietów z `*.node`.

### Zadanie 3: `useIdeas` i szkielet `App`

**Pliki:** utwórz `src/ui/useIdeas.ts`, `src/ui/messages.ts`; zmień `src/ui/App.tsx`, `src/ui/App.test.tsx`.

**Interfejsy:**
- Produkuje: `useIdeas(service: IdeaService): { state: 'loading' } | { state: 'ready'; ideas: Idea[] } | { state: 'error' }`; `ideaErrorMessage(error: IdeaError): string` i stałe tekstów w `messages.ts`.

- [ ] **Krok 1:** w `App.test.tsx` helper `renderApp(repo)` → `render(<StrictMode><App ideaService={createIdeaService({ repo, now, newId })} /></StrictMode>)`; testy U1, U5, U6. Uruchom → FAIL.
- [ ] **Krok 2:** `useIdeas`: efekt z `service.list()` + `service.subscribe(reload)`, flaga `cancelled` w sprzątaniu. `App`: `<main>` z `<h1>Ideas</h1>`; stan `loading` → tekst wczytywania; `error` → alert odczytu; `ready` → `QuickAdd` (na razie pusty komponent) i lista kart albo pusty stan. Testy U1, U5, U6 → PASS.

### Zadanie 4: `QuickAdd`

**Pliki:** utwórz `src/ui/QuickAdd.tsx`; zmień `src/ui/App.test.tsx`.

**Interfejsy:**
- Konsumuje: `IdeaService.add`, `IDEA_COLORS`, `DEFAULT_IDEA_COLOR`, `ideaErrorMessage`.
- Produkuje: `QuickAdd({ ideaService }: { ideaService: IdeaService })`.

- [ ] **Krok 1:** testy U2, U3, U4, U7 oraz z Review Focus 2 i 3. Uruchom → FAIL.
- [ ] **Krok 2:** formularz kontrolowany: `title`, `description`, `tagsText`, `color`, `detailsOpen`, `submitting`, `errors: IdeaError[]`, `saveFailed`. Wysłanie: `tags = tagsText.split(',')`; wynik `ok: false` → `errors` + fokus pierwszego błędnego pola (ref); odrzucenie → `saveFailed`; sukces → reset pól i fokus na tytule. Szczegóły w elemencie z `hidden={!detailsOpen}`, przełączane przyciskiem z `aria-expanded` i `aria-controls`. Testy → PASS.

### Zadanie 5: Karta, siatka i wygląd

**Pliki:** utwórz `src/ui/IdeaCard.tsx`; zmień `src/ui/App.css`, `src/ui/App.tsx`.

**Interfejsy:**
- Produkuje: `IdeaCard({ idea }: { idea: Idea })`.

- [ ] **Krok 1:** `IdeaCard`: `<article className={\`card card--${idea.color}\`} aria-labelledby>` z `<h2>`, opisem (`<p className="card__description">` tylko gdy niepusty), tagami (`<ul className="card__tags">` tylko gdy są). U4 i U2 → PASS.
- [ ] **Krok 2:** `App.css` wg D15: tokeny `:root`, tło tablicy, siatka `grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr))`, opis `-webkit-line-clamp: 4` + `line-clamp: 4`, pole tytułu jako duży „wiersz notesu” (D15), `:focus-visible`, `.visually-hidden`, `prefers-reduced-motion`. Sprawdzenie: `npm run dev`, 360 px i 1280 px.

### Zadanie 6: Składanie, ikona i weryfikacja

**Pliki:** zmień `src/main.tsx`, `index.html`; utwórz `public/favicon.svg`.

- [ ] **Krok 1:** `main.tsx` wg kontraktu; `index.html` z linkiem do ikony. Oczekiwane: `npm run dev` bez 404 na ikonę; dodany pomysł zostaje po F5.
- [ ] **Krok 2:** kontrola klawiatury i 360 px (kryteria ręczne); `web-design-guidelines` na `src/ui/`.
- [ ] **Krok 3:** `npm run check` → kod 0; PR z szablonu; CI zielone (oba joby).
