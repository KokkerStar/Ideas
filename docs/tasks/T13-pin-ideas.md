# T13 — Przypinanie pomysłów na tablicy

## Status

done (PR #29 spec, PR #30 wdrożenie przez Architekta, 2026-12-18)

## Cel

Na karcie nowego pomysłu jest przycisk z pinezką. Przypięte pomysły stoją na górze tablicy (ostatnio przypięty pierwszy), reszta jak dziś (najnowsze pierwsze). Przypięcie zostaje po przeładowaniu i przechodzi przez kopię zapasową.

## Kontekst

- `PLAN.md` → „Poza MVP” (przypinanie i ręczna kolejność), „Model danych”, D8 (scalanie po `updatedAt`), D16 (akcje w karcie), D21 (tablica = `new`), D26 (w tym PR).
- Wykonuje Architekt bezpośrednio na prośbę Dawida (jak T12).
- Ręczna kolejność (przesuwanie kart) **nie** wchodzi do T13 — patrz „Review Focus”.

## Kontrakty

### Domena

```ts
// src/domain/idea.ts
export type Idea = { /* … jak dziś … */ pinnedAt: number | null }; // epoch ms przypięcia; null = nieprzypięty
export type IdeaPatch = Partial<Pick<Idea, 'title' | 'description' | 'tags' | 'color' | 'status'>> & {
  pinned?: boolean;
};
```

- `createIdea` → `pinnedAt: null`.
- `updateIdea`: `pinned: true` przy `pinnedAt === null` → `pinnedAt = now`; `pinned: true` przy już przypiętym → bez zmiany; `pinned: false` → `null`. Zmiana statusu na `used`/`archived` → `pinnedAt = null` (przypięcie dotyczy tylko tablicy). Zmiana `pinnedAt` liczy się jako zmiana (`updatedAt = now`), żeby import (D8) przenosił przypięcia.
- `isIdea`: `pinnedAt` może być `undefined` (stare dane i kopie), `null` albo skończoną liczbą; inne wartości → `false`.
- `normalizeIdeaRecord(value: Idea & { pinnedAt?: number | null }): Idea` — kopia z `pinnedAt ?? null`; używana przy odczycie storage (`cloneIdea`) i w `parseBackup` (`copyIdea`).
- `src/domain/filter.ts`: `filterIdeas` zwraca wynik w kolejności tablicy: najpierw `pinnedAt !== null` malejąco po `pinnedAt`, potem pozostałe w kolejności wejścia (repozytorium: `createdAt` malejąco). Sortowanie stabilne. `pickRandomIdea` bez zmian.
- `ideasToMarkdown` bez zmian (kolejność wejścia, bez znacznika przypięcia).

### Storage i kopia

- Klucz `ideas.v1` i wersja schematu `1` bez zmian (pole dodane wstecznie zgodnie). Rekordy bez `pinnedAt` czytane jako `null`; zapis zawsze z `pinnedAt`.
- `IdeasBackup` `version: 1` bez zmian; eksport zawiera `pinnedAt`; import kopii bez pola → `null`. Starsza wersja aplikacji ignoruje nadmiarowe pole.

### UI — `src/ui/IdeaCard.tsx`

- Tylko gdy `idea.status === 'new'`: w nagłówku karty, obok tytułu, przycisk ikonowy (inline SVG pinezki, `aria-hidden`), `aria-pressed={pinned}`, `aria-label` `Przypnij: <tytuł>` / `Odepnij: <tytuł>`, `title` `Przypnij` / `Odepnij`, cel dotyku ≥ 2.5 rem. Klik → `ideaService.update(id, { pinned: !pinned })`; w trakcie `disabled`; błąd zapisu → istniejący alert karty.
- Przypięta karta: klasa `card--pinned`, wypełniona pinezka w kolorze akcentu; brak dodatkowej etykiety tekstowej (stan niesie `aria-pressed`).
- Po kliknięciu fokus zostaje na tym samym przycisku (karta przesuwa się w siatce, element DOM zostaje — `key={idea.id}`).
- W „Historii” brak przycisku (status ≠ `new`).

### Teksty UI (dokładnie tak)

| Miejsce | Tekst |
| ------- | ----- |
| `aria-label` | `Przypnij: <tytuł>` / `Odepnij: <tytuł>` |
| `title` | `Przypnij` / `Odepnij` |

## Przypadki brzegowe

| Przypadek | Zachowanie |
| --------- | ---------- |
| Stare dane w `localStorage` (bez `pinnedAt`) | czytane bez błędu, nic nieprzypięte; pierwszy zapis dopisuje pole |
| Import starej kopii / kopii z przypięciami | stara: nic nie przypięte; nowa: przypięcia przeniesione, gdy `updatedAt` nowsze (D8) |
| Kilka przypiętych | ostatnio przypięty na górze; odpięcie wraca kartę na miejsce wg `createdAt` |
| Przypięty → „Wykorzystany” / „Archiwum” → z powrotem „Nowy” | przypięcie zdjęte; po powrocie nieprzypięty |
| Filtr/wyszukiwanie | przypięte pokazane tylko, gdy pasują; nadal pierwsze |
| „Losuj pomysł” | losuje spośród widocznych bez względu na przypięcie |
| Edycja w karcie przypiętej | przypięcie bez zmian |
| Druga karta przeglądarki (T12) | przypięcie widoczne po odświeżeniu przez zdarzenie `storage` |
| 360 px | długi tytuł zawija się obok pinezki; brak poziomego przewijania |

## Pliki

Zmień: `src/domain/idea.ts`, `src/domain/idea.test.ts`, `src/domain/isIdea.ts`, `src/domain/isIdea.test.ts`, `src/domain/backup.ts`, `src/domain/backup.test.ts`, `src/domain/filter.ts`, `src/domain/filter.test.ts`, `src/storage/ideaRepository.ts`, `src/storage/localStorageIdeaRepository.test.ts`, `src/app/ideaService.ts` (porównanie „bez zmian” z `pinnedAt`), `src/app/ideaService.test.ts`, `src/ui/IdeaCard.tsx`, `src/ui/IdeaCard.test.tsx`, `src/ui/messages.ts`, `src/ui/App.css`, `PLAN.md`; testy tworzące obiekty `Idea` w helperach (`makeIdea`) — tylko dopisanie `pinnedAt: null`.

## Ograniczenia

- Bez nowych zależności i bez przeciągania kart. UI nie importuje `storage/`.
- Zmiany istniejących testów: tylko `pinnedAt: null` w helperach i oczekiwanych obiektach `Idea`.
- Test ID: prefiks `T13-`.

## Kryteria akceptacji

| ID | Plik testu | Przypadek | Oczekiwany wynik |
| -- | ---------- | --------- | ---------------- |
| T13-D1 | `idea.test.ts` | `createIdea` | `pinnedAt: null` |
| T13-D2 | `idea.test.ts` | `updateIdea({ pinned: true }, now=50)` na nieprzypiętym; potem znów `pinned: true` | `pinnedAt 50`, `updatedAt 50`; drugi raz bez zmian (`updatedAt` 50) |
| T13-D3 | `idea.test.ts` | przypięty → `{ status: 'used' }` | `pinnedAt: null` |
| T13-D4 | `isIdea.test.ts` | `pinnedAt` brak / `null` / `5` / `'x'` | `true` / `true` / `true` / `false` |
| T13-D5 | `filter.test.ts` | A(created 3), B(created 2, pinned 10), C(created 1, pinned 20) | kolejność C, B, A |
| T13-D6 | `backup.test.ts` | kopia bez `pinnedAt` | `parseBackup` ok, `pinnedAt: null` |
| T13-R1 | `localStorageIdeaRepository.test.ts` | zapis `ideas.v1` bez `pinnedAt` | `list()` bez błędu, `pinnedAt: null` |
| T13-U1 | `IdeaCard.test.tsx` | 3 nowe → „Przypnij: najstarszy” | karta pierwsza na tablicy, `aria-pressed="true"`, nazwa `Odepnij: …`, fokus na tym przycisku |
| T13-U2 | `IdeaCard.test.tsx` | „Odepnij” | karta wraca na miejsce wg daty |
| T13-U3 | `IdeaCard.test.tsx` | karta w „Historii” | brak przycisku przypinania |

Oraz: `npm run check` → kod 0; CI zielone; ręcznie (`npm run preview`) przy 360 i 1280 px przypięcie, przeładowanie, eksport/import; brak poziomego przewijania; zrzuty w PR.

## Review Focus

- Wsteczna zgodność: stare dane i stare kopie czytane bez błędu (T13-D4, D6, R1).
- Fokus i ogłoszenie stanu po przesunięciu karty.
- **Ręczna kolejność** (przyciski „Wyżej/Niżej” albo przeciąganie) to osobne zadanie po T13, jeśli przypinanie nie wystarczy: wymaga pola pozycji dla każdej karty i decyzji o zachowaniu przy filtrach.
