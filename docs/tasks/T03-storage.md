# T03 — Storage: repozytorium pomysłów (localStorage + in-memory)

## Status

done (PR #8, review Architekta 2026-12-13)

## Cel

W `src/storage/` istnieje interfejs `IdeaRepository` z dwiema implementacjami: trwałą w `localStorage` i in-memory do testów. Obie przechodzą ten sam zestaw testów kontraktowych. Uszkodzone dane w przeglądarce nigdy nie są nadpisywane, a błąd zapisu nie zmienia zapisanego stanu.

## Kontekst

- Decyzja D5 (localStorage za interfejsem), `PLAN.md` → „Architektura”, „Przypadki brzegowe” → „Uszkodzony zapis”, „Błąd zapisu”.
- Typ `Idea` i stałe: `src/domain/idea.ts` (T02).
- Kolejność tablicy: `PLAN.md` → „Model danych” (`createdAt` malejąco).
- TDD: skill `tdd`; testy kontraktowe jak wzorzec „jeden zestaw, wiele implementacji”.

## Kontrakty

**`src/domain/isIdea.ts`** — strażnik kształtu rekordu (bez limitów długości, te sprawdzają `createIdea` / `updateIdea` i import w T07):

```ts
export function isIdea(value: unknown): value is Idea;
```

`true` wtedy i tylko wtedy, gdy `value` to obiekt (nie tablica, nie `null`) z polami: `id`, `title`, `description` typu `string`; `tags` to tablica stringów; `color` z `IDEA_COLORS`; `status` z `IDEA_STATUSES`; `createdAt`, `updatedAt` to skończone liczby (`Number.isFinite`). Dodatkowe pola nie przeszkadzają.

**`src/storage/ideaRepository.ts`**:

```ts
export interface IdeaRepository {
  /** Wszystkie pomysły, createdAt malejąco; przy równym createdAt id rosnąco. */
  list(): Promise<Idea[]>;
  /** Wstawia albo zastępuje pomysł o tym samym id. */
  save(idea: Idea): Promise<void>;
  /** Usuwa pomysł; brak id = brak błędu. */
  remove(id: string): Promise<void>;
}

export class StorageReadError extends Error {}   // dane w storage nieczytelne
export class StorageWriteError extends Error {}  // zapis się nie powiódł (np. brak miejsca)
```

Wspólne reguły obu implementacji: zwracane i zapisywane obiekty są kopiami (zmiana obiektu zwróconego z `list()` albo przekazanego do `save()` po wywołaniu nie zmienia danych w repozytorium).

**`src/storage/inMemoryIdeaRepository.ts`**:

```ts
export function createInMemoryIdeaRepository(initial?: readonly Idea[]): IdeaRepository;
```

**`src/storage/localStorageIdeaRepository.ts`**:

```ts
export const IDEAS_STORAGE_KEY = 'ideas.v1';
export function createLocalStorageIdeaRepository(storage: Storage): IdeaRepository;
```

- Format pod kluczem `IDEAS_STORAGE_KEY`: `JSON.stringify({ version: 1, ideas: Idea[] })`.
- Brak klucza → pusta lista.
- Odczyt (w `list`, `save`, `remove`) rzuca `StorageReadError`, gdy wartość nie jest poprawnym JSON-em, nie ma kształtu `{ version: 1, ideas: [...] }` albo któryś rekord nie spełnia `isIdea`. Wtedy `save` i `remove` niczego nie zapisują.
- Każdy zapis czyta aktualny stan ze `storage` (kilka instancji na tym samym `storage` widzi swoje zmiany) i zapisuje całą listę jednym `setItem`.
- Wyjątek z `storage.setItem` → `StorageWriteError` (z oryginałem w `cause`); wartość w `storage` bez zmian.

**`src/storage/index.ts`** eksportuje: `IdeaRepository`, `StorageReadError`, `StorageWriteError`, `createInMemoryIdeaRepository`, `createLocalStorageIdeaRepository`, `IDEAS_STORAGE_KEY`.

## Pliki

- `src/domain/isIdea.ts`, `src/domain/isIdea.test.ts` — utwórz
- `src/domain/index.ts` — dopisz `export * from './isIdea';`
- `src/storage/ideaRepository.ts` — utwórz
- `src/storage/inMemoryIdeaRepository.ts`, `src/storage/inMemoryIdeaRepository.test.ts` — utwórz
- `src/storage/localStorageIdeaRepository.ts`, `src/storage/localStorageIdeaRepository.test.ts` — utwórz
- `src/storage/ideaRepository.contract.ts` — utwórz: `export function describeIdeaRepositoryContract(name: string, make: () => IdeaRepository): void` z testami R1–R6
- `src/storage/index.ts` — zmień (eksporty wyżej)

## Ograniczenia

- Bez nowych zależności; bez `jsdom` w testach storage. `localStorageIdeaRepository.test.ts` używa własnej klasy testowej implementującej `Storage` na `Map`, z opcją rzucania wyjątku z `setItem`.
- `storage/` importuje z `domain/` tylko typy, stałe i `isIdea`; `domain/` nie importuje `storage/`.
- Implementacje nie używają `window` ani globalnego `localStorage`: `Storage` przychodzi w argumencie (składanie w `main.tsx` w T04).

## Kryteria akceptacji

Testy kontraktowe (uruchomione dla obu implementacji, nazwy zaczynają się od ID):

- [ ] **T03-R1** nowe repozytorium: `list()` → `[]`.
- [ ] **T03-R2** `save(a)` → `list()` równe `[a]`.
- [ ] **T03-R3** `save(a)`, potem `save({ ...a, title: 'Nowy' })` → jedna pozycja z tytułem „Nowy”.
- [ ] **T03-R4** trzy pomysły z `createdAt` 1, 3, 2 oraz dwa z równym `createdAt` → `list()` w kolejności `createdAt` malejąco, przy remisie `id` rosnąco.
- [ ] **T03-R5** `remove(a.id)` usuwa; `remove('brak')` kończy się bez błędu i bez zmian.
- [ ] **T03-R6** zmiana obiektu przekazanego do `save` i obiektu zwróconego z `list` (także `tags.push`) nie zmienia kolejnego `list()`.

localStorage:

- [ ] **T03-L1** `save` w repozytorium A → `list` w repozytorium B na tym samym `storage` zwraca ten pomysł.
- [ ] **T03-L2** po `save` wartość pod `'ideas.v1'` to JSON `{ version: 1, ideas: [...] }`.
- [ ] **T03-L3** wartość `'{nie json'` → `list` i `save` odrzucają `StorageReadError`; surowa wartość w `storage` bez zmian.
- [ ] **T03-L4** poprawny JSON z rekordem o `color: 'red'` → `StorageReadError`.
- [ ] **T03-L5** `{ version: 2, ideas: [] }` → `StorageReadError`.
- [ ] **T03-L6** `setItem` rzuca `DOMException('QuotaExceededError')` → `save` odrzuca `StorageWriteError`; `list()` zwraca stan sprzed próby.

`isIdea`:

- [ ] **T03-G1** pomysł z `createIdea` → `true`.
- [ ] **T03-G2** `false` dla: brakującego `title`, `tags: ['a', 1]`, `color: 'red'`, `status: 'done'`, `createdAt: NaN`, `null`, `[]`, `'idea'`.

Ogólne:

- [ ] `npm run check` → kod 0; CI zielone (oba joby).
- [ ] Diff zawiera tylko pliki z sekcji „Pliki”.

## Review Focus

- Uszkodzone dane nigdy nie są nadpisywane (L3–L5 sprawdzają też `save`).
- Brak współdzielonych referencji między wywołującym a repozytorium (R6).
- Atomowość zapisu: jedna operacja `setItem` na zapis, a przy błędzie stan bez zmian (L6).
