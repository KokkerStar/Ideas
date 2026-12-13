# T02 — Domena: pomysł, walidacja i normalizacja

## Status

done (PR #6, review Architekta 2026-12-13)

## Cel

W `src/domain/` istnieje typ `Idea` z czystymi funkcjami `createIdea`, `updateIdea` i `normalizeTags`. Funkcje egzekwują reguły pól z `PLAN.md` i zwracają wynik albo listę błędów, a każda reguła jest pokryta testem.

## Kontekst

- Model danych i limity: `PLAN.md` → „Model danych”; reguły wejścia: „Przypadki brzegowe” → „Niepoprawne dane wejściowe”.
- Warstwy i TDD: `AGENTS.md` → „Zasady jakości”, skill `tdd`.
- Filtr, wyszukiwanie i losowanie należą do T06, a format kopii do T07. Ich tu nie implementuj.

## Kontrakty

Plik `src/domain/idea.ts`. Nazwy, typy i sygnatury bez zmian:

```ts
export const IDEA_STATUSES = ['new', 'used', 'archived'] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export const IDEA_COLORS = ['sand', 'rose', 'peach', 'lemon', 'mint', 'sky', 'lavender', 'stone'] as const;
export type IdeaColor = (typeof IDEA_COLORS)[number];
export const DEFAULT_IDEA_COLOR: IdeaColor = 'sand';

export const IDEA_LIMITS = { titleMax: 120, descriptionMax: 2000, tagMax: 30, tagsMax: 10 } as const;

export type Idea = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  color: IdeaColor;
  status: IdeaStatus;
  createdAt: number;
  updatedAt: number;
};

export type IdeaDraft = {
  title: string;
  description?: string;
  tags?: readonly string[];
  color?: IdeaColor;
};

export type IdeaPatch = Partial<Pick<Idea, 'title' | 'description' | 'tags' | 'color' | 'status'>>;

export type IdeaError =
  | { field: 'title'; code: 'required' | 'tooLong' }
  | { field: 'description'; code: 'tooLong' }
  | { field: 'tags'; code: 'tooMany' | 'tagTooLong' };

export type IdeaResult = { ok: true; idea: Idea } | { ok: false; errors: IdeaError[] };

export function normalizeTags(raw: readonly string[]): string[];
export function createIdea(draft: IdeaDraft, deps: { now: number; newId: () => string }): IdeaResult;
export function updateIdea(idea: Idea, patch: IdeaPatch, now: number): IdeaResult;
```

Reguły:

- **Długość** tekstu liczona w znakach Unicode (`Array.from(text).length`), po przycięciu.
- **`normalizeTags`**: każdy tag `trim()` + `toLocaleLowerCase('pl')`; puste pomijane; duplikaty usuwane, zostaje pierwsze wystąpienie; kolejność wejścia zachowana. Bez sprawdzania limitów.
- **Walidacja** (wspólna dla `createIdea` i `updateIdea`, na wartościach po przycięciu i normalizacji):
  - `title` pusty → `{ field: 'title', code: 'required' }`; dłuższy niż 120 → `tooLong`;
  - `description` dłuższy niż 2000 → `{ field: 'description', code: 'tooLong' }`;
  - więcej niż 10 tagów → `{ field: 'tags', code: 'tooMany' }`; któryś tag dłuższy niż 30 → `tagTooLong` (jeden błąd, nawet przy kilku za długich).
  - Zwracane są wszystkie błędy naraz, w kolejności: title, description, tags (`tooMany` przed `tagTooLong`). Przy błędzie nic nie jest przycinane po cichu.
- **`createIdea`**: `id = deps.newId()`, `status: 'new'`, `color` z draftu albo `DEFAULT_IDEA_COLOR`, `description` domyślnie `''`, `tags` domyślnie `[]`, `createdAt = updatedAt = deps.now`.
- **`updateIdea`**: pola spoza `patch` bez zmian; `id` i `createdAt` nigdy się nie zmieniają. Gdy wynik jest równy wejściu (te same wartości pól po normalizacji, tagi w tej samej kolejności), zwraca `{ ok: true, idea }` z niezmienionym `updatedAt`; w przeciwnym razie `updatedAt = now`. Wejściowy obiekt `idea` pozostaje niezmieniony (brak mutacji).

## Pliki

- `src/domain/idea.ts` — utwórz
- `src/domain/idea.test.ts` — utwórz
- `src/domain/index.ts` — zmień na `export * from './idea';`

## Ograniczenia

- Czyste funkcje: bez `Date.now()`, `crypto`, `Math.random()`, importów spoza `src/domain/`.
- Bez nowych zależności.
- TDD (skill `tdd`): testy przez publiczne funkcje z kontraktu, bez mocków.

## Kryteria akceptacji

`src/domain/idea.test.ts` zawiera co najmniej te przypadki (nazwy testów zaczynają się od ID):

- [ ] **T02-N1** `normalizeTags([' Web ', 'web', '', 'AI', '  '])` → `['web', 'ai']`.
- [ ] **T02-N2** `normalizeTags(['ŻÓŁW'])` → `['żółw']`.
- [ ] **T02-C1** `createIdea({ title: '  Apka  ' }, { now: 1000, newId: () => 'id-1' })` → `ok`, idea `{ id: 'id-1', title: 'Apka', description: '', tags: [], color: 'sand', status: 'new', createdAt: 1000, updatedAt: 1000 }`.
- [ ] **T02-C2** tytuł `'   '` → błędy `[{ field: 'title', code: 'required' }]`.
- [ ] **T02-C3** tytuł 120 znaków → `ok`; 121 znaków → `title/tooLong`; tytuł z 120 emoji `'💡'` → `ok` (długość w znakach Unicode).
- [ ] **T02-C4** opis 2001 znaków → `description/tooLong`; opis `'  x  '` → zapisany jako `'x'`.
- [ ] **T02-C5** 11 różnych tagów → `tags/tooMany`; 11 tagów, z których 2 są duplikatami po normalizacji → `ok` z 9 tagami.
- [ ] **T02-C6** dwa tagi po 31 znaków → dokładnie jeden błąd `tags/tagTooLong`.
- [ ] **T02-C7** pusty tytuł + za długi opis + 11 tagów → trzy błędy w kolejności title, description, tags.
- [ ] **T02-C8** `color: 'mint'` w drafcie → idea ma `color: 'mint'`.
- [ ] **T02-U1** `updateIdea(idea, { status: 'used' }, 2000)` → `status: 'used'`, `updatedAt: 2000`, pozostałe pola bez zmian.
- [ ] **T02-U2** `updateIdea(idea, { title: ' ' + idea.title + ' ' }, 2000)` (różni się tylko spacjami) → `updatedAt` bez zmian.
- [ ] **T02-U3** `updateIdea(idea, { title: '' }, 2000)` → `title/required`; wejściowy obiekt nie został zmieniony (porównanie z kopią sprzed wywołania).
- [ ] **T02-U4** `updateIdea(idea, { tags: ['Nowy', 'nowy'] }, 2000)` → `tags: ['nowy']`.
- [ ] `npm run check` → kod 0; CI zielone (oba joby).
- [ ] Diff zawiera tylko pliki z sekcji „Pliki”.

## Review Focus

- Liczenie długości w znakach Unicode zamiast `.length` (emoji).
- `updateIdea` bez fałszywych zmian `updatedAt`: ważne dla scalania importu (D8).
- Brak mutacji wejścia i brak zależności od zegara/losowości.
