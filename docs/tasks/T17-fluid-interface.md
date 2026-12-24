# T17 — Płynny interfejs (apple-design)

## Status

proposed (wdrożenie w tym samym PR przez Architekta, na prośbę Dawida; merge = akceptacja D30)

## Cel

Aplikacja odpowiada w chwili dotknięcia, a karty i okna poruszają się ciągle: można je chwycić lub odwrócić w trakcie ruchu.

## Kontekst

- Skill `apple-design` (`emilkowalski/skills`), numery sekcji w tabeli niżej.
- `PLAN.md` → „Wygląd”, D21 (okna), D27 (edycja), D28 (przeciąganie), D30.

## Zmiany

| Sekcja skilla | Było | Jest |
| ------------- | ---- | ---- |
| 1 Reakcja | brak stanu wciśnięcia; `:hover` zostawał po dotknięciu | `:active` ze skalą 0.96; `:hover` tylko w `@media (hover: hover)` |
| 3–5 Sprężyny | upuszczona karta przeskakiwała, sąsiednie też | `boardMotion.ts` i `spring.ts`: osobne sprężyny X i Y, prędkość palca przechodzi w ruch, kartę można złapać w locie |
| 7 Spójność przestrzenna | okna pojawiały się i znikały nagle | okno wyrasta z przycisku i do niego wraca (`Dialog.originRef`) |
| 12 Materiały | nagłówek odjeżdżał z ekranu; pasek okna nieprzezroczysty z linią | nagłówek przyklejony; oba półprzezroczyste, z rozmyciem i miękką krawędzią |
| 14 Dostępność | `reduce` wyłączało też zmiany koloru | `reduce` wyłącza tylko ruch; obsłużone `prefers-reduced-transparency` i `prefers-contrast` |
| 8, 10 Szczegóły | losowanie przeskakiwało do karty | przewijanie do wylosowanej karty jest płynne |
| iPhone | menu systemowe na uchwycie (uwaga z T15), zoom strony przy polach < 16 px | wyłączone na uchwycie; pola formularzy 16 px na ekranach dotykowych |

## Pliki

Utwórz: `src/ui/spring.ts`, `src/ui/spring.test.ts`, `src/ui/boardMotion.ts`, `src/ui/boardMotion.test.ts`.

Zmień: `src/ui/App.css`, `src/ui/App.tsx`, `src/ui/Dialog.tsx`, `src/ui/IdeaCard.tsx`, `src/ui/useBoardDrag.ts`, `PLAN.md`.

## Ograniczenia

- Bez nowych zależności, bez zmian domeny, storage i formatu danych.
- Istniejące testy bez zmian.
- Zasady upuszczania z T15 bez zmian: karta trafia tam, gdzie pokazuje obrys, także przy szybkim rzucie (świadomie bez „momentum projection”, sekcja 6).

## Kryteria akceptacji

- `npm run check` → kod 0; testy T17-M1 … T17-M8 zielone.
- Upuszczona karta płynie z miejsca upuszczenia na nowe; złapana w locie zostaje pod palcem.
- „Edytuj” kliknięte w trakcie zamykania otwiera świeży formularz; po zamknięciu fokus wraca na „Edytuj”.
- 360 px: brak poziomego przewijania; wylosowana karta nie chowa się pod nagłówkiem.
- `prefers-reduced-motion: reduce`: karty i okna bez przesunięć i skali.

## Review Focus

- Prawdziwy iPhone: przeciąganie uchwytem, rozmycie nagłówka, brak zoomu przy polach.
