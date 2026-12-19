# T15 — Ręczna kolejność: plan wdrożenia

**Cel:** karty tablicy ustawiane ręcznie (uchwyt: przeciąganie i strzałki), kolejność trwała i w kopii.
**Architektura:** pole `Idea.rank` (domena) → czyste funkcje kolejności w `domain/order.ts` → `IdeaService.move` (jedno `saveMany`) → `ui`: uchwyt w `IdeaCard`, klawiatura i komunikaty w `App`, przeciąganie w hooku `useBoardDrag` (Pointer Events).
**Spec:** [`T15-manual-order.md`](T15-manual-order.md) — kontrakty, reguły `moveIdea`, teksty, przypadki brzegowe, kryteria.

## Globalne ograniczenia

- Bez nowych zależności; schemat storage `1` i `IdeasBackup` `version: 1` bez zmian; UI nie importuje `storage/`.
- Teksty UI dokładnie jak w specyfikacji; test ID `T15-`.
- Komendy: skrypty npm (`npm test -- <ścieżka>`, `npm run check`) — działają w PowerShell 5.1 i bash.

## Review Focus

1. Klucze po wielu przeniesieniach w tę samą lukę zostają skończone i rozróżnialne (T15-D9 w zadaniu 2).
2. Remis `createdAt` (import kilku pomysłów z tą samą datą) — przenumerowanie zamiast „cichego” braku ruchu (T15-D7 w zadaniu 2).
3. Fokus po przeniesieniu z klawiatury, także w dół (React przenosi węzeł DOM) — T15-U1/U2 w zadaniu 4 sprawdzają `document.activeElement`.
4. Przeciąganie na kartę z innej strefy albo poza siatkę = anulowanie bez zapisu (zadanie 5, sprawdzenie ręczne).
5. Przewijanie palcem poza uchwytem przy 360 px działa jak przed T15 (zadanie 5, sprawdzenie ręczne).

---

### Zadanie 1: pole `rank`

**Pliki:** `src/domain/idea.ts`, `idea.test.ts`, `isIdea.ts`, `isIdea.test.ts`, `backup.test.ts`, `src/storage/localStorageIdeaRepository.test.ts`, `src/app/ideaService.ts` (`isIdeaUnchanged`), helpery `makeIdea` w testach (`rank: null`).

**Daje:** `Idea.rank: number | null`; `normalizeIdeaRecord` uzupełnia `rank ?? null`.

- [ ] Testy czerwone: T15-D1, T15-D2, T15-D11 (część `backup`), T15-R1.
- [ ] Implementacja → `npm test -- src/domain src/storage` zielone; `npm run typecheck` zielone po dopisaniu `rank: null` w helperach.
- [ ] Commit `T15: add Idea.rank (backward compatible)`.

### Zadanie 2: `domain/order.ts`

**Pliki:** `src/domain/order.ts`, `src/domain/order.test.ts`, `src/domain/index.ts`.

**Daje:** `MoveTarget`, `MoveStep`, `isSameBoardZone`, `boardKey`, `sortForBoard`, `moveIdea`, `targetForDrop`, `targetForStep` — sygnatury i reguły w specyfikacji („Kontrakty → Kolejność”).

- [ ] Testy czerwone: T15-D3 … T15-D10. W T15-D9 pętla: `ideas = apply(ideas, moveIdea(ideas, id, target, now++))`, gdzie `apply` podmienia rekordy po `id`; asercja kolejności i `Number.isFinite` dla każdego klucza po każdym kroku.
- [ ] Implementacja → `npm test -- src/domain/order.test.ts` zielone.
- [ ] Commit `T15: board order and moveIdea in domain`.

### Zadanie 3: filtr i serwis

**Pliki:** `src/domain/filter.ts`, `filter.test.ts`, `src/app/ideaService.ts`, `ideaService.test.ts`.

**Korzysta:** `sortForBoard`, `moveIdea`, `MoveTarget` (zadanie 2). **Daje:** `IdeaService.move(id, target): Promise<boolean>`.

- [ ] `orderForBoard` usunięty, `filterIdeas` sortuje `sortForBoard`; test T13-D5 przeniesiony bez zmiany oczekiwań; T15-D11 (część `filter`).
- [ ] Testy czerwone T15-S1 (licznik `saveMany` i listenerów jak w testach `importBackup`) → implementacja → `npm test -- src/domain src/app` zielone.
- [ ] Commit `T15: IdeaService.move`.

### Zadanie 4: uchwyt i klawiatura

**Pliki:** `src/ui/IdeaCard.tsx`, `IdeaCard.test.tsx`, `src/ui/App.tsx`, `App.test.tsx`, `src/ui/messages.ts`, `src/ui/App.css` (uchwyt, nagłówek karty).

**Korzysta:** `targetForStep`, `isSameBoardZone` (zadanie 2), `IdeaService.move` (zadanie 3).

- [ ] Testy czerwone T15-U1 … T15-U5 (`user.keyboard('{ArrowUp}')`, `{Home}`, `{End}` przy fokusie na uchwycie; kolejność z `within(grid).getAllByRole('article')`).
- [ ] `messages.ts`: `reorderHandleLabel(title)`, `reorderHint`, `movedStatus(title, k, n)` z tekstami ze specyfikacji.
- [ ] `IdeaCard`: prop `reorder` i przycisk uchwytu w nagłówku (przed pinezką; przyciski nagłówka w jednym kontenerze, tytuł zawija się obok przy 360 px). `<li>` w `App` dostaje `data-idea-id`.
- [ ] `App`: `handleKeyStep(id, step)` → widoczne karty strefy → `targetForStep` → `ideaService.move`; po `true`: id do `pendingHandleFocusRef`, komunikat statusu; `useLayoutEffect` po zmianie `visibleIdeas` ustawia fokus na `[data-reorder-handle="${CSS.escape(id)}"]` i czyści ref. Region statusu zawsze zamontowany.
- [ ] `npm test -- src/ui` zielone → commit `T15: reorder handle with keyboard`.

### Zadanie 5: przeciąganie

**Pliki:** `src/ui/useBoardDrag.ts`, `src/ui/App.tsx`, `src/ui/App.css`.

**Korzysta:** `targetForDrop`, `isSameBoardZone` (zadanie 2), `handleDrop` w `App` na wzór `handleKeyStep` (zadanie 4).

- [ ] `useBoardDrag` wg kontraktu: stan `idle → pressed → dragging`; próg 4 px; `setPointerCapture` na uchwycie; cel z `elementFromPoint` w `pointermove` i po każdym kroku autoprzewijania; sprzątanie `requestAnimationFrame` i klasy `body` przy końcu i odmontowaniu; Escape przez `keydown` na `window` tylko w stanie `dragging`.
- [ ] `App`: `gridProps` na `<ul className="board-grid">`; klasy `board-grid__item--dragging` (z `style={{ transform }}`) i `board-grid__item--drop-target` na `<li>`; `onDrop` → `targetForDrop` → `ideaService.move` → fokus na uchwycie.
- [ ] CSS: uchwyt `touch-action: none`, `cursor: grab`; przeciągana karta: cień, `z-index`, `pointer-events: none`; cel: `outline: 2px solid var(--accent)` z `outline-offset`; `body.is-dragging { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none }`; `@media (prefers-reduced-motion: reduce)` bez przejść.
- [ ] `npm run check` → kod 0.
- [ ] Ręcznie (`npm run build`, `npm run preview`): scenariusze z „Kryteriów” specyfikacji (mysz 1280 px, dotyk 360 px, autoprzewijanie, Escape, inna strefa); zrzuty do PR.
- [ ] Commit `T15: drag and drop on the board`; PR z raportem wg szablonu.
