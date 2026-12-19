# T14 — Edycja pomysłu w oknie

## Status

approved (Dawid, 2026-12-19)

## Cel

„Edytuj” na karcie otwiera okno „Edytuj pomysł” (ten sam `Dialog` co „Dodaj”) z formularzem pomysłu. Karta zostaje w siatce bez zmian wyglądu; po zapisie albo anulowaniu okno się zamyka, a fokus wraca na „Edytuj” tej karty.

## Kontekst

- `PLAN.md` → D16 (edycja w karcie — T14 zastępuje tę część), D21 (okna `<dialog>`), D27 (w tym PR).
- Wzorzec okna: `src/ui/Dialog.tsx` i okno „Dodaj” w `src/ui/App.tsx` (`initialFocus='input[name="title"]'`).
- Formularz: `src/ui/IdeaEditor.tsx` (pola z `src/ui/fields.tsx`, wspólne z „Dodaj”).
- Status (select) i „Usuń” zostają na karcie bez zmian.

## Kontrakty

### `src/ui/Dialog.tsx`

```ts
type DialogProps = {
  // … jak dziś …
  /** false: klik w tło nie zamyka okna. Domyślnie true (Dodaj, Historia, Ustawienia bez zmian). */
  closeOnBackdrop?: boolean;
};
```

### `src/ui/IdeaCard.tsx`

- `CardMode` = `'view' | 'confirmDelete'`; stan okna edycji osobno: `editOpen: boolean`.
- Karta zawsze renderuje widok (tytuł, opis, tagi, stopka) także przy otwartym oknie.
- Okno renderowane warunkowo, gdy `editOpen`, **wewnątrz `<article>` karty** (bez portalu): fokus w oknie liczy się jako fokus w tablicy (`App`) albo w panelu „Historii”, więc istniejące mechanizmy fokusu działają, gdy karta zniknie po zapisie.
  ```tsx
  {editOpen ? (
    <Dialog open onClose={handleCancelEdit} labelledBy={editDialogTitleId}
            title={UI_MESSAGES.editDialogTitle} initialFocus='input[name="title"]'
            closeOnBackdrop={false}>
      {alert} <IdeaEditor … />
    </Dialog>
  ) : null}
  ```
- Zamknięcie przez „Anuluj”, ✕ albo Escape (natywne `cancel` okna, z każdego pola) → okno znika, zmiany odrzucone, fokus na „Edytuj: <tytuł>”.
- Zapis: `ideaService.update(id, patch)`; błędy walidacji → przy polach w oknie (jak dziś); sukces → okno znika, fokus na „Edytuj: <nowy tytuł>”; wyjątek → alert `role="alert"` w oknie nad formularzem (`UI_MESSAGES.updateError` / `notFoundError`), wpisane wartości zostają.
- W trakcie zapisu przyciski karty i okna `disabled` (jak dziś `pending`).

### `src/ui/IdeaEditor.tsx`

- Usuń obsługę Escape w polu tytułu (`onKeyDown`) — Escape obsługuje okno. Reszta bez zmian (fokus na tytule przy montażu, fokus na pierwszym błędnym polu).

### Teksty UI (dokładnie tak)

| Miejsce | Tekst |
| ------- | ----- |
| tytuł okna (`h2`) | `Edytuj pomysł` |
| przyciski | `Zapisz zmiany`, `Anuluj` (istniejące) |

### Wygląd

- Formularz w oknie wygląda jak formularz „Dodaj” (te same klasy pól z `fields.tsx`, odstępy jak w „Dodaj”); przyciski „Zapisz zmiany” (główny, akcent) i „Anuluj” w jednym wierszu na dole, przy 360 px zawijają się bez poziomego przewijania.
- Okno nie dziedziczy wyglądu karty: `.app-dialog` ustawia własne tło, kolor tekstu i fonty (sprawdź na karcie zarchiwizowanej w „Historii” i na każdym kolorze karty).

## Przypadki brzegowe

| Przypadek | Zachowanie |
| --------- | ---------- |
| Klik w tło okna edycji | okno zostaje otwarte, wpisany tekst zostaje |
| Escape w opisie albo w tagach | okno zamyka się bez zapisu (jak „Anuluj”) |
| Edycja karty w „Historii” | okno edycji otwiera się nad „Historią”; Escape zamyka tylko okno edycji, „Historia” zostaje otwarta z fokusem na „Edytuj: …” |
| Zapis zmienia tytuł tak, że karta nie pasuje do wyszukiwania | okno znika razem z kartą; fokus na sekcji „Tablica pomysłów” (istniejący mechanizm `App`) |
| Zapis bez zmian | okno zamyka się, nic nie jest zapisywane (`IdeaService.update`, D16) |
| Zmiana pomysłu w innej karcie przeglądarki przy otwartym oknie (T12) | wpisane wartości w oknie zostają |
| Pomysł usunięty w innej karcie przy otwartym oknie | karta i okno znikają; fokus wg istniejącego mechanizmu tablicy |
| Przypięta karta (T13) | edycja nie zmienia przypięcia ani miejsca karty |
| 360 px | okno na pełną szerokość (istniejący styl `.app-dialog`), długi tytuł zawija się, brak poziomego przewijania |

## Pliki

Zmień: `src/ui/IdeaCard.tsx`, `src/ui/IdeaCard.test.tsx`, `src/ui/IdeaEditor.tsx`, `src/ui/Dialog.tsx`, `src/ui/Dialog.test.tsx`, `src/ui/HistoryPanel.test.tsx`, `src/ui/messages.ts`, `src/ui/App.css`.

## Ograniczenia

- Bez nowych zależności, bez zmian w `domain/`, `storage/`, `app/`.
- Zmiany istniejących testów tylko tam, gdzie test szuka formularza edycji w karcie: formularz szukany w `screen.getByRole('dialog', { name: 'Edytuj pomysł' })`. Konkretnie:
  - `T05-U1`, `T05-U2`, `T05-U4` i test błędu zapisu — tylko miejsce szukania pól i przycisków;
  - `T05-U3 & RF4` → zastąp testem `T14-U3` (Escape z każdego pola zamyka okno);
  - `T05-RF1` → zmianę statusu karty B wykonaj przez `ideaService.update` (karta B jest pod modalnym oknem);
  - `T09-H4` → zastąp testem `T14-H1`.
- Test ID: prefiks `T14-`. Testy w `jsdom` z `src/ui/testing/dialogPolyfill.ts`.

## Kryteria akceptacji

| ID | Plik testu | Przypadek | Oczekiwany wynik |
| -- | ---------- | --------- | ---------------- |
| T14-U1 | `IdeaCard.test.tsx` | klik „Edytuj: Apka” | otwarte okno o nazwie `Edytuj pomysł`; fokus w polu „Tytuł” z wartością `Apka`; karta „Apka” nadal widoczna w siatce w trybie podglądu |
| T14-U2 | `IdeaCard.test.tsx` | zmiana tytułu na `Apka 2` → „Zapisz zmiany” | okno zamknięte; karta pokazuje `Apka 2`; fokus na `Edytuj: Apka 2`; repozytorium ma nowy tytuł |
| T14-U3 | `IdeaCard.test.tsx` | zmiana tytułu i opisu, potem Escape w polu opisu; osobno: ✕ | okno zamknięte, karta bez zmian, `repo.save` niewołane, fokus na `Edytuj: Apka` |
| T14-U4 | `IdeaCard.test.tsx` | pusty tytuł → „Zapisz zmiany” | okno otwarte, komunikat błędu przy tytule, fokus w polu tytułu |
| T14-U5 | `IdeaCard.test.tsx` | `repo.save` odrzuca | okno otwarte, alert z `UI_MESSAGES.updateError` w oknie, wpisany tytuł zostaje |
| T14-D1 | `Dialog.test.tsx` | `closeOnBackdrop={false}`, klik w tło (wzór `T09-D3`) | `onClose` niewołane; bez propsa — wołane jak dziś |
| T14-H1 | `HistoryPanel.test.tsx` | „Historia” → „Edytuj: Użyty pomysł” → Escape | okno edycji zamknięte, okno „Historia” otwarte, fokus na `Edytuj: Użyty pomysł` |

Oraz: `npm run check` → kod 0; CI zielone (Linux + Windows); ręcznie (`npm run preview`) przy 360 i 1280 px: edycja na tablicy i w „Historii”, karta zarchiwizowana, klik w tło, Escape; zrzuty okna edycji 360/1280 w PR.

## Review Focus

- Fokus po zamknięciu w każdej ścieżce (zapis, anuluj, ✕, Escape, karta znika).
- Okno zagnieżdżone w karcie: brak przejęcia stylów karty (`filter`, kolor tła, szeryf tytułu karty).
- Okno nad „Historią”: Escape zamyka tylko górne okno; blokada przewijania tła działa (iPhone).
