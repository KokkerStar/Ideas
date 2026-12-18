# T12 — Odświeżanie między kartami przeglądarki i „Anuluj” zwija „Szczegóły”

## Status

done (PR #27 i #28, Architekt bezpośrednio na prośbę Dawida, 2026-12-18)

## Cel

Gdy aplikacja jest otwarta w dwóch kartach tej samej przeglądarki, zmiana pomysłów w jednej (dodanie, edycja, status, usunięcie, import) od razu pojawia się w drugiej bez przeładowania. „Anuluj” w oknie „Dodaj” oprócz czyszczenia szkicu zwija sekcję „Szczegóły”.

## Kontekst

- `PLAN.md` → „Poza MVP” (odświeżanie po zmianach w innej karcie), D25 (w tym PR); uwaga nieblokująca z review T09 (PR #23).

## Kontrakty

- `src/storage/localStorageIdeaRepository.ts`: `subscribeToExternalIdeaChanges(target: EventTarget, storage: Storage, onChange: () => void): () => void` — reaguje na zdarzenie `storage` z tym samym `storageArea` i kluczem `IDEAS_STORAGE_KEY` albo `null` (`clear()`).
- `IdeaService.refresh(): void` — powiadamia listenerów bez zapisu; `useIdeas` przeładowuje listę.
- `src/main.tsx` łączy oba (UI nie importuje `storage/`).

## Pliki

`src/storage/localStorageIdeaRepository.ts`, `src/storage/localStorageIdeaRepository.test.ts`, `src/storage/index.ts`, `src/app/ideaService.ts`, `src/app/ideaService.test.ts`, `src/main.tsx`, `src/ui/QuickAdd.tsx`, `src/ui/App.test.tsx`, `PLAN.md`, ten plik.

## Kryteria akceptacji

| ID | Plik testu | Oczekiwany wynik |
| -- | ---------- | ---------------- |
| T12-S1 | `ideaService.test.ts` | `refresh()` powiadamia listenerów raz, bez `save`/`saveMany`; po wypisaniu brak powiadomień |
| T12-R1 | `localStorageIdeaRepository.test.ts` | `onChange` dla klucza `ideas.v1` i dla `key: null` |
| T12-R2 | `localStorageIdeaRepository.test.ts` | brak `onChange` dla innego klucza, innego `storageArea` i po wypisaniu |
| T12-U1 | `App.test.tsx` | zmiana w repo + `refresh()` → karta na tablicy |
| T12-U2 | `App.test.tsx` | „Dodaj szczegóły” → „Anuluj” → „Dodaj” → `aria-expanded="false"` |

Oraz `npm run check` → kod 0, CI zielone; ręcznie: dwie karty `npm run preview`, dodanie w jednej pojawia się w drugiej.

## Uzupełnienie (PR #28)

Drobna poprawka z review T06 (nieblokująca): region `role="status"` z „Wylosowano: …” jest zawsze w DOM (pusty i wizualnie ukryty przed pierwszym losowaniem), żeby czytnik ekranu ogłosił także pierwsze losowanie. Pliki: `src/ui/FilterBar.tsx`, `src/ui/App.css`, `src/ui/FilterBar.test.tsx`. Test: **T12-U3** — region istnieje i jest pusty przed losowaniem, po losowaniu ten sam węzeł ma tekst `Wylosowano: …`.

