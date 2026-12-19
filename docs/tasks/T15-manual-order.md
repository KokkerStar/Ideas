# T15 — Ręczna kolejność kart na tablicy

## Status

approved (Dawid, 2026-12-19)

## Cel

Karty na tablicy można ustawić w dowolnej kolejności: przeciągając uchwyt karty (mysz, dotyk na 360 px) albo strzałkami z klawiatury na uchwycie. Kolejność zostaje po przeładowaniu i przechodzi przez kopię zapasową. Przypięte karty (T13) zostają strefą na górze; karta przesuwa się w swojej strefie.

## Kontekst

- `PLAN.md` → „Model danych”, D8 (scalanie po `updatedAt`), D21 (tablica = `new`), D26 (przypinanie), D28 (w tym PR).
- Kolejność tablicy dziś: `orderForBoard` w `src/domain/filter.ts`.
- Zależy od T14 (oba zadania zmieniają nagłówek `IdeaCard`): gałąź od `main` po merge T14.
- Plan krok po kroku: [`T15-manual-order.plan.md`](T15-manual-order.plan.md).

## Kontrakty

### Model — `src/domain/idea.ts`

```ts
export type Idea = { /* … jak dziś … */ rank: number | null };
// klucz ręcznej kolejności wśród nieprzypiętych (D28); null = wg createdAt
```

- `createIdea` → `rank: null`. `updateIdea` nie zmienia `rank` (także przy zmianie statusu i przypięcia).
- `normalizeIdeaRecord` → `rank: record.rank ?? null`.
- `isIdea`: `rank` może być `undefined`, `null` albo skończoną liczbą (także ułamkową); inne → `false`.
- Klucz storage `ideas.v1`, schemat `1` i `IdeasBackup` `version: 1` bez zmian (pole wstecznie zgodne, jak `pinnedAt`).

### Kolejność — `src/domain/order.ts` (nowy)

```ts
export type MoveTarget = { before: string } | { after: string };
export type MoveStep = 'prev' | 'next' | 'first' | 'last';

/** Strefa: przypięte (pinnedAt !== null) albo zwykłe. */
export function isSameBoardZone(a: Idea, b: Idea): boolean;
/** Klucz w strefie: pinnedAt dla przypiętych, rank ?? createdAt dla zwykłych. */
export function boardKey(idea: Idea): number;
/** Kolejność tablicy: przypięte przed zwykłymi; w strefie boardKey malejąco; remis → id rosnąco. Nowa tablica, wejście nietknięte. */
export function sortForBoard(ideas: readonly Idea[]): Idea[];
/** Pomysły do zapisania po przeniesieniu `id` przed/za kotwicę; [] = brak zmiany. */
export function moveIdea(ideas: readonly Idea[], id: string, target: MoveTarget, now: number): Idea[];
/** Cel upuszczenia karty `draggedId` na kartę `overId` w kolejności `orderedIds` (widoczne karty jednej strefy). */
export function targetForDrop(orderedIds: readonly string[], draggedId: string, overId: string): MoveTarget | null;
/** Cel kroku klawiatury w kolejności `orderedIds` (widoczne karty jednej strefy). */
export function targetForStep(orderedIds: readonly string[], id: string, step: MoveStep): MoveTarget | null;
```

Reguły `moveIdea`:

1. Przeniesiony i kotwica muszą istnieć, mieć status `new`, być różne i w tej samej strefie; inaczej `[]`.
2. `G` = pomysły `new` tej strefy w kolejności `sortForBoard`, **bez** przeniesionego (także ukryte filtrem). `before: X` → `upper` = poprzedni przed `X` w `G` (albo brak), `lower` = `X`. `after: X` → `upper` = `X`, `lower` = następny po `X` w `G` (albo brak).
3. Przeniesiony stoi już między `upper` i `lower` → `[]`.
4. Nowy klucz: brak `upper` → `max(now, boardKey(lower) + 1)`; brak `lower` → `boardKey(upper) - 1000`; inaczej `(boardKey(upper) + boardKey(lower)) / 2`.
5. Klucz nie leży ściśle między kluczami sąsiadów (remis, wyczerpana precyzja) → **przenumerowanie strefy**: nowa kolejność `G` z wstawionym przeniesionym dostaje klucze `top - i * 1000` (`i` = 0, 1, …; `top = max(now, boardKey(pierwszy))`); wynik = każdy pomysł strefy, którego klucz się zmienił.
6. Zmieniony pomysł: strefa przypiętych → `pinnedAt = klucz`; zwykłych → `rank = klucz`; zawsze `updatedAt = now` (import przenosi kolejność, D8).

Reguły `targetForDrop`: brak któregoś id albo `draggedId === overId` → `null`; indeks `overId` większy niż `draggedId` → `{ after: overId }`, mniejszy → `{ before: overId }` (karta zajmuje miejsce karty, na którą ją upuszczono).

Reguły `targetForStep`: `prev` → `{ before: poprzedni }`, `next` → `{ after: następny }`, `first` → `{ before: pierwszy }`, `last` → `{ after: ostatni }`; karta już na tej pozycji albo brak id → `null`.

- `filterIdeas` (`filter.ts`) zwraca wynik w kolejności `sortForBoard`; `orderForBoard` znika. `HistoryPanel` i `ideasToMarkdown` bez zmian (kolejność wejścia).

### Serwis — `src/app/ideaService.ts`

```ts
/** moveIdea względem aktualnej listy; zmiany jednym saveMany + powiadomienie; [] → false bez zapisu. Brak id → IdeaNotFoundError. */
move(id: string, target: MoveTarget): Promise<boolean>;
```

- `isIdeaUnchanged` porównuje też `rank`.

### UI

**Uchwyt w `IdeaCard`** — prop `reorder?: { onKeyStep: (step: MoveStep) => void; showHandle: boolean }`; `App` podaje go tylko kartom tablicy (w „Historii” brak uchwytu).

- Przycisk w nagłówku karty, przed pinezką: inline SVG sześciu kropek (`aria-hidden`), `aria-label` `Zmień kolejność: <tytuł>`, `aria-describedby` → ukryta podpowiedź `Przeciągnij albo użyj strzałek.`, `title` `Przeciągnij albo użyj strzałek`, atrybut `data-reorder-handle={idea.id}`, cel dotyku ≥ 2.5 rem, `touch-action: none`, kursor `grab` / `grabbing`.
- Widoczny, gdy `showHandle` (tablica pokazuje ≥ 2 karty).
- Klawiatura na uchwycie: `ArrowUp`/`ArrowLeft` → `prev`, `ArrowDown`/`ArrowRight` → `next`, `Home` → `first`, `End` → `last`; `preventDefault`. Klik bez przeciągnięcia nic nie robi.

**`App`** — liczy cele z `visibleIdeas` zawężonych do strefy karty (`isSameBoardZone`), woła `ideaService.move`:

- Po udanym przeniesieniu z klawiatury fokus wraca na `[data-reorder-handle="<id>"]` tej karty po przerysowaniu listy (React może przenieść węzeł DOM, a to zdejmuje fokus).
- Komunikat w ukrytym regionie `role="status"` (stale zamontowanym, jak „Wylosowano”): `Przeniesiono: <tytuł>, miejsce <k> z <n>.` (`k`, `n` liczone w całej widocznej tablicy). Brak zmiany → brak komunikatu.
- Błąd zapisu → istniejący alert tablicy / karty (`UI_MESSAGES.updateError`), kolejność w UI zgodna z zapisem.

**Przeciąganie — `src/ui/useBoardDrag.ts` (nowy)**, Pointer Events bez bibliotek, jedna ścieżka dla myszy, dotyku i pióra:

```ts
export function useBoardDrag(options: {
  canDrop: (draggedId: string, overId: string) => boolean; // ta sama strefa
  onDrop: (draggedId: string, overId: string) => void;
}): {
  draggingId: string | null;
  overId: string | null;
  /** Do <ul className="board-grid">: delegacja zdarzeń z [data-reorder-handle]. */
  gridProps: Pick<HTMLAttributes<HTMLUListElement>, 'onPointerDown'>;
  /** Przesunięcie przeciąganej karty w px. */
  offset: { x: number; y: number };
};
```

- Start: `pointerdown` głównym przyciskiem na uchwycie → `setPointerCapture`; przeciąganie zaczyna się po ruchu ≥ 4 px (dotknięcie bez ruchu nic nie robi).
- Ruch: przeciągany `<li>` dostaje klasę `board-grid__item--dragging` (`transform: translate(offset)`, wyżej w stosie, cień, `pointer-events: none`); karta pod wskaźnikiem (`document.elementFromPoint` → `closest('[data-idea-id]')` na `<li>`) spełniająca `canDrop` dostaje klasę `board-grid__item--drop-target` (obrys 2 px w kolorze akcentu).
- Autoprzewijanie: wskaźnik ≤ 56 px od górnej/dolnej krawędzi okna → `window.scrollBy(0, ±10)` w każdej klatce `requestAnimationFrame` do końca przeciągania; karta docelowa liczona na nowo po przewinięciu.
- Koniec: `pointerup` z celem → `onDrop(draggedId, overId)`; `pointerup` bez celu, `pointercancel`, `lostpointercapture`, Escape → anulowanie bez zapisu. Przeciągana karta zniknie z listy (np. zmiana w innej karcie przeglądarki) → anulowanie.
- Przy przeciąganiu `user-select: none` na `body`; `prefers-reduced-motion: reduce` → bez przejść.
- `App` przekłada `onDrop` na `targetForDrop` (widoczne karty strefy) i `ideaService.move`; fokus po upuszczeniu na uchwycie przeniesionej karty.

### Teksty UI (dokładnie tak)

| Miejsce | Tekst |
| ------- | ----- |
| `aria-label` uchwytu | `Zmień kolejność: <tytuł>` |
| `title` uchwytu | `Przeciągnij albo użyj strzałek` |
| podpowiedź (`aria-describedby`) | `Przeciągnij albo użyj strzałek.` |
| region statusu | `Przeniesiono: <tytuł>, miejsce <k> z <n>.` |

## Przypadki brzegowe

| Przypadek | Zachowanie |
| --------- | ---------- |
| Stare dane / stara kopia bez `rank` | czytane bez błędu, kolejność jak dziś (`createdAt`) |
| Nowy pomysł po ręcznym ułożeniu | na górze strefy zwykłych (klucz `createdAt` = teraz) |
| Przypięcie karty | na górę strefy przypiętych (D26); odpięcie → wraca na swoje ręczne miejsce wśród zwykłych |
| Przeciągnięcie na kartę z innej strefy | brak podświetlenia celu; upuszczenie = anulowanie |
| Strzałka na skraju strefy (np. `prev` na pierwszej zwykłej pod przypiętymi) | brak zmiany, brak komunikatu |
| Aktywne wyszukiwanie lub tag | przenoszenie między widocznymi sąsiadami; ukryte karty zachowują względną kolejność |
| Remis kluczy (ten sam `createdAt`), wiele przeniesień w tę samą lukę | przenumerowanie strefy (reguła 5), kolejność zgodna z oczekiwaną |
| Karta → „Wykorzystany” → z powrotem „Nowy” | wraca na swoje ręczne miejsce (`rank` zostaje) |
| Import kopii z innego urządzenia | kolejność przenosi się dla pomysłów z nowszym `updatedAt` (D8) |
| Druga karta przeglądarki (T12) | nowa kolejność widoczna po zdarzeniu `storage` |
| „Losuj pomysł” | bez zmian, losuje z widocznych |
| 360 px, dotyk | przewijanie palcem poza uchwytem działa jak dziś; przeciąganie uchwytem z autoprzewijaniem; brak poziomego przewijania |
| Jedna widoczna karta | uchwyt ukryty |

## Pliki

Utwórz: `src/domain/order.ts`, `src/domain/order.test.ts`, `src/ui/useBoardDrag.ts`.

Zmień: `src/domain/idea.ts`, `src/domain/idea.test.ts`, `src/domain/isIdea.ts`, `src/domain/isIdea.test.ts`, `src/domain/filter.ts`, `src/domain/filter.test.ts`, `src/domain/backup.test.ts`, `src/domain/index.ts`, `src/storage/localStorageIdeaRepository.test.ts`, `src/app/ideaService.ts`, `src/app/ideaService.test.ts`, `src/ui/IdeaCard.tsx`, `src/ui/IdeaCard.test.tsx`, `src/ui/App.tsx`, `src/ui/App.test.tsx`, `src/ui/messages.ts`, `src/ui/App.css`; testy tworzące obiekty `Idea` w helperach (`makeIdea` itp.) — tylko dopisanie `rank: null`.

## Ograniczenia

- Bez nowych zależności (żadnych bibliotek drag-and-drop). UI nie importuje `storage/`.
- Zmiany istniejących testów: tylko `rank: null` w helperach i oczekiwanych obiektach `Idea`; testy `orderForBoard` przenieś do `sortForBoard` bez zmiany oczekiwań (T13-D5).
- Test ID: prefiks `T15-`.

## Kryteria akceptacji

| ID | Plik testu | Przypadek | Oczekiwany wynik |
| -- | ---------- | --------- | ---------------- |
| T15-D1 | `idea.test.ts` | `createIdea`; `updateIdea` statusu i przypięcia na pomyśle z `rank: 7` | `rank: null`; `rank` 7 zostaje |
| T15-D2 | `isIdea.test.ts` | `rank` brak / `null` / `1.5` / `'x'` / `Infinity` | `true` / `true` / `true` / `false` / `false` |
| T15-D3 | `order.test.ts` | `sortForBoard`: A(created 3), B(created 2, rank 10), C(created 1, pinned 5), D(created 4) | C, B, D, A |
| T15-D4 | `order.test.ts` | zwykłe A(3), B(2), C(1); `moveIdea(C, { before: A }, now=100)` | `[C]` z `rank 100`, `updatedAt 100`; po `sortForBoard`: C, A, B |
| T15-D5 | `order.test.ts` | A(3), B(2), C(1); `moveIdea(A, { after: C }, 100)`; `moveIdea(A, { after: B }, 100)` | `[A]` z `rank -999`; `[A]` z `rank 1.5` |
| T15-D6 | `order.test.ts` | `moveIdea(A, { before: B })`, gdy A już przed B; kotwica z innej strefy; status `used`; nieznane id | `[]` |
| T15-D7 | `order.test.ts` | A, B, C z tym samym `createdAt` 5 (id `a`,`b`,`c`); `moveIdea(c, { after: a }, 100)` | przenumerowanie: kolejność a, c, b; klucze `100`, `-900`, `-1900`; zwrócone tylko pomysły ze zmienionym kluczem |
| T15-D8 | `order.test.ts` | przypięte P1(pinned 20), P2(pinned 10); `moveIdea(P2, { before: P1 }, 100)` | `[P2]` z `pinnedAt 100`; `rank` bez zmian |
| T15-D9 | `order.test.ts` | 30 kolejnych `moveIdea` w tę samą lukę (zastosowanie wyniku za każdym razem) | po każdym kroku `sortForBoard` daje oczekiwaną kolejność, wszystkie klucze skończone |
| T15-D10 | `order.test.ts` | `targetForDrop(['a','b','c'], 'a', 'c')`, `('c','a')`, `('a','a')`; `targetForStep(['a','b','c'], 'b', 'prev')`, `('b','last')`, `('a','prev')` | `{after:'c'}`, `{before:'a'}`, `null`; `{before:'a'}`, `{after:'c'}`, `null` |
| T15-D11 | `filter.test.ts`, `backup.test.ts` | `filterIdeas` z `rank`; kopia bez `rank` | kolejność `sortForBoard`; `parseBackup` ok, `rank: null` |
| T15-R1 | `localStorageIdeaRepository.test.ts` | rekord `ideas.v1` bez `rank` | `list()` bez błędu, `rank: null` |
| T15-S1 | `ideaService.test.ts` | `move` zmieniający jeden pomysł; `move` bez zmiany; nieznane id | jedno `saveMany` + jedno powiadomienie, wynik `true`; brak zapisu, `false`; `IdeaNotFoundError` |
| T15-U1 | `IdeaCard.test.tsx` | 3 karty (A, B, C od góry), fokus na „Zmień kolejność: C”, `ArrowUp` | kolejność A, C, B; fokus na uchwycie C; status `Przeniesiono: C, miejsce 2 z 3.` |
| T15-U2 | `IdeaCard.test.tsx` | `Home` na uchwycie C; potem `End` | C, A, B; potem A, B, C |
| T15-U3 | `IdeaCard.test.tsx` | przypięta P + zwykłe A, B; `ArrowUp` na uchwycie A | brak zmiany, brak komunikatu, `saveMany` niewołane |
| T15-U4 | `IdeaCard.test.tsx` | karta w „Historii”; tablica z jedną kartą | brak uchwytu |
| T15-U5 | `App.test.tsx` | przeładowanie (nowy `App` na tym samym repozytorium) po przeniesieniu | kolejność zachowana |

Oraz: `npm run check` → kod 0; CI zielone (Linux + Windows); ręcznie (`npm run preview`): przeciąganie myszą przy 1280 px, dotykiem przy 360 px (emulacja dotyku w DevTools albo telefon z `npm run preview -- --host`), autoprzewijanie przy długiej liście, Escape w trakcie przeciągania, przeciągnięcie na kartę przypiętą; w PR zrzuty 360/1280 w trakcie przeciągania (podświetlony cel) i po upuszczeniu.

## Review Focus

- Dotyk na iPhonie: przewijanie strony poza uchwytem, brak zaznaczania tekstu i menu kontekstowego przy przeciąganiu.
- Fokus po przeniesieniu z klawiatury (węzeł DOM przenoszony przez React).
- Przenumerowanie: zwraca tylko zmienione pomysły; brak nieskończonych/`NaN` kluczy (T15-D7, D9).
- Wsteczna zgodność danych i kopii (T15-D2, D11, R1).
