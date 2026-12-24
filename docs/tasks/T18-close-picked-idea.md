# T18 — Zamykanie wylosowanego pomysłu

## Status

approved (Dawid, 2026-12-24; wdraża Architekt)

## Cel

Podgląd losowania można zamknąć przyciskiem × na karcie albo klawiszem Esc i od razu wrócić do zwykłej tablicy. Z tej samej karty można losować dalej.

## Kontekst

- `PLAN.md` → D17 (losowanie wyróżnia kartę w siatce, bez okna), D31 (w tym PR), „Przypadki brzegowe” → „Losowanie”.
- Dziś: stan `picked` w `src/ui/App.tsx`, klasa `card--picked` w `src/ui/IdeaCard.tsx`, tekst „Wylosowano: …” w `src/ui/FilterBar.tsx`. Wyróżnienie znika tylko po zmianie filtra albo gdy karta opuści tablicę.
- „Zamknąć” = zdjąć wyróżnienie, pasek losowania i tekst „Wylosowano: …”. Karta zostaje na tablicy, a filtry i pozycja przewinięcia się nie zmieniają.

## Kontrakty

### `IdeaCard`

Prop `picked?: boolean` zastępuje:

```ts
/** Obecny tylko na wylosowanej karcie. */
pick?: {
  onClose: () => void;
  /** undefined, gdy widoczna jest tylko jedna karta. */
  onPickAgain?: (() => void) | undefined;
};
```

- Karta z `pick` ma na samej górze **pasek losowania** (`card__pick-bar`), nad nagłówkiem z tytułem, w widoku zwykłym i w potwierdzeniu usuwania.
- Pasek: z lewej tekstowy przycisk „Losuj ponownie” (wygląd `card__action`; brak przycisku, gdy brak `onPickAgain`), z prawej × w prawym górnym rogu karty, w jednej kolumnie z pinezką.
- ×: `aria-label` = `Zamknij wylosowany pomysł: <tytuł>`, `title` = `Zamknij losowanie`, pole dotyku min. 40 × 40 px, kolor `--text-primary`. Aktywny także w trakcie zapisu karty.

### `App`

- **Zamknięcie** (× i Esc robią to samo): gdy fokus jest na wylosowanej karcie, w jej wnętrzu albo na `body`, przechodzi na „Losuj pomysł” z `preventScroll: true`, zanim pasek zniknie. Fokus w innym miejscu zostaje.
- **Kolejne losowanie po zamknięciu** nie zwraca właśnie zamkniętej karty, gdy widoczne są ≥ 2 (ta sama reguła co „nie powtarza poprzednio wylosowanej”). Zmiana filtra czyści tę pamięć, jak dziś. `pickRandomIdea` bez zmian: wystarczy pamiętać `id` zamkniętej karty jako `previousId`.
- „Losuj ponownie” wywołuje to samo co „Losuj pomysł”: fokus i przewinięcie do nowej karty.
- **Esc**: nasłuch `keydown` na `window` tylko wtedy, gdy podgląd jest widoczny i żadna karta nie jest przeciągana. Obsłużone zdarzenie dostaje `preventDefault()`. Esc jest pomijany, gdy:
  - `event.defaultPrevented` albo `event.isComposing`,
  - otwarte jest okno (`dialog[open]`),
  - cel zdarzenia to `input`, `textarea` albo `select` (tam Esc ma własne działanie).

### `FilterBar`

Nowy prop `pickButtonRef: RefObject<HTMLButtonElement | null>` na przycisku „Losuj pomysł”.

## Przypadki brzegowe

| Przypadek | Zachowanie |
| --------- | ---------- |
| Jedna widoczna karta | × i Esc działają; „Losuj ponownie” ukryte; „Losuj pomysł” po zamknięciu znów wskazuje tę kartę |
| Esc w oknie „Edytuj”, otwartym z wylosowanej karty | zamyka tylko okno; podgląd zostaje, następny Esc go zamyka |
| Esc podczas przeciągania karty | anuluje tylko przeciąganie; podgląd zostaje |
| Esc w polu „Szukaj” albo na liście statusu | podgląd zostaje |
| Zamknięcie w trakcie potwierdzania usunięcia | znika podgląd, pytanie o usunięcie zostaje, nic nie jest usuwane |
| Zmiana filtra, archiwizacja lub usunięcie wylosowanej karty | jak dziś (T06) |
| Esc bez widocznego podglądu | bez zmian |

## Pliki

Zmień: `src/ui/App.tsx`, `src/ui/IdeaCard.tsx`, `src/ui/FilterBar.tsx`, `src/ui/messages.ts`, `src/ui/App.css`, `src/ui/FilterBar.test.tsx`.

## Ograniczenia

- Zmiany tylko w `src/ui/`. Zamknięcie nie wywołuje `IdeaService` i niczego nie zapisuje.
- Bez nowych zależności; kolory wyłącznie z istniejących zmiennych CSS.
- Istniejące testy przechodzą bez zmian.

## Kryteria akceptacji

Testy w `src/ui/FilterBar.test.tsx`:

| ID | Przypadek | Oczekiwany wynik |
| -- | --------- | ---------------- |
| T18-U1 | losowanie, klik × | brak `card--picked`, paska i tekstu „Wylosowano: …”; te same karty w tej samej kolejności; fokus na „Losuj pomysł”; dane w repozytorium bez zmian |
| T18-U2 | losowanie, Esc | jak T18-U1; region „Wylosowano” zostaje w drzewie, pusty |
| T18-U3 | losowanie, „Edytuj”, Esc, Esc | pierwszy Esc zamyka okno, a `card--picked` zostaje; drugi zamyka podgląd |
| T18-U4 | losowanie, fokus w „Szukaj”, Esc | podgląd zostaje |
| T18-U5 | 2 karty: losowanie, „Losuj ponownie” | wyróżniona druga karta i na niej fokus |
| T18-U6 | 2 karty: losowanie, ×, „Losuj pomysł” | wyróżniona inna karta niż zamknięta |
| T18-U7 | 1 karta: losowanie | jest ×, brak „Losuj ponownie” |
| T18-U8 | losowanie, „Usuń”, × | podgląd zamknięty, pytanie o usunięcie nadal widoczne, pomysł w repozytorium |

Oraz:

- `npm run check` → kod 0; CI zielone (Linux + Windows).
- Przeglądarka: Esc w trakcie przeciągania wylosowanej karty anuluje przeciąganie, podgląd zostaje.
- Zrzuty w PR: wylosowana karta z długim tytułem bez spacji, 360 i 1280 px, motyw jasny i ciemny, w sumie z dwoma akcentami. Bez poziomego przewijania i uciętej treści, tekst z kontrastem ≥ 4.5:1.

## Review Focus

- Kolejność nasłuchów Esc: anulowanie przeciągania w `useBoardDrag.ts` też słucha na `window`, a rejestruje się później, więc `defaultPrevented` nie wystarcza; potrzebny jest warunek „nic nie jest przeciągane”.
- Strona nie przeskakuje po zamknięciu, gdy karta jest daleko od góry.
- Po zamknięciu i ponownym losowaniu fokus i przewinięcie działają za każdym razem.
