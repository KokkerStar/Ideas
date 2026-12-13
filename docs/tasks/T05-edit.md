# T05 — Edycja, status i usuwanie pomysłu

## Status

done (PR #12, review Architekta 2026-12-13)

## Cel

Każdą kartę na tablicy można edytować w miejscu (tytuł, opis, tagi, kolor), zmienić jej status (nowy / wykorzystany / archiwum) i trwale usunąć po potwierdzeniu. Status widać na karcie bez polegania na kolorze tekstu.

## Kontekst

- `PLAN.md` → „Zakres MVP” pkt 3, „Wygląd” (status), decyzje D7 (statusy, usuwanie) i D16 (w tym PR).
- Domena: `updateIdea`, `IdeaPatch`, `IDEA_STATUSES` (T02). Serwis i UI: `src/app/ideaService.ts`, `src/ui/*` (T04).
- Archiwum zostaje w T05 widoczne na tablicy (przygaszone); ukrywanie go domyślnym filtrem to T06.
- Skille: `tdd` (serwis), `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines` (przed PR).

## Kroki

Kolejność, testy i szczegóły: [`T05-edit.plan.md`](T05-edit.plan.md).

## Kontrakty

**`src/app/ideaService.ts`**: do `IdeaService` dochodzą:

```ts
/** Wynik updateIdea. Błędy walidacji → { ok: false } bez zapisu. Brak zmian → { ok: true } bez zapisu i bez powiadomienia. */
update(id: string, patch: IdeaPatch): Promise<IdeaResult>;
/** Trwałe usunięcie; potem powiadomienie listenerów. */
remove(id: string): Promise<void>;
```

```ts
export class IdeaNotFoundError extends Error {} // update dla id, którego nie ma w repozytorium
```

- `update` czyta aktualny pomysł z `repo.list()`; brak `id` → odrzucenie `IdeaNotFoundError`. `now` z `deps.now()`.
- Błąd zapisu i odczytu storage → odrzucenie (jak w `add`).
- Listenery są wołane tylko po faktycznym zapisie (`add`, `update` ze zmianą, `remove`).
- `src/app/index.ts` eksportuje też `IdeaNotFoundError`.

**Karta (`IdeaCard`)** dostaje `ideaService` i ma trzy tryby: podgląd, edycja i potwierdzenie usunięcia.

- **Podgląd:** jak w T04 oraz:
  - etykieta statusu dla `used` i `archived`;
  - `<select>` statusu (zmiana zapisuje od razu);
  - przyciski „Edytuj” i „Usuń”.
- **Edycja:** w miejscu treści karty formularz z polami Tytuł, Opis, Tagi (wartość startowa `tags.join(', ')`), Kolor karty oraz przyciskami „Zapisz zmiany” i „Anuluj”. Enter w polu tytułu zapisuje, Escape anuluje.
- **Potwierdzenie usunięcia:** pytanie i przyciski „Usuń na stałe” i „Anuluj”.

**Teksty UI** (dokładnie tak):

| Miejsce | Tekst |
| ------- | ----- |
| przyciski karty (widoczny tekst) | `Edytuj`, `Usuń` |
| nazwy dostępne przycisków karty | `Edytuj: <tytuł>`, `Usuń: <tytuł>` |
| etykieta selecta statusu (wizualnie ukryta, nazwa dostępna) | `Status: <tytuł>` |
| opcje statusu / etykiety na karcie | `Nowy`, `Wykorzystany`, `Archiwum` (etykieta na karcie tylko dla dwóch ostatnich) |
| etykiety pól edycji | `Tytuł`, `Opis`, `Tagi`, `Kolor karty` |
| przyciski edycji | `Zapisz zmiany`, `Anuluj` |
| potwierdzenie usunięcia | `Usunąć ten pomysł? Tej operacji nie można cofnąć.` |
| przyciski potwierdzenia | `Usuń na stałe`, `Anuluj` |
| błąd zapisu zmian (`role="alert"` w karcie) | `Nie udało się zapisać zmian. Spróbuj ponownie.` |
| błąd usuwania (`role="alert"` w karcie) | `Nie udało się usunąć pomysłu. Spróbuj ponownie.` |
| pomysł już nie istnieje (`role="alert"` w karcie) | `Ten pomysł już nie istnieje. Odśwież stronę.` |

Komunikaty walidacji: te same co w T04 (`ideaErrorMessage`).

**Fokus**

| Zdarzenie | Fokus trafia na |
| --------- | --------------- |
| „Edytuj” | pole Tytuł w edycji |
| zapis albo anulowanie edycji | „Edytuj” tej karty |
| błąd walidacji | pierwsze błędne pole |
| „Usuń” | „Anuluj” w potwierdzeniu (bezpieczna opcja) |
| anulowanie usunięcia | „Usuń” tej karty |
| po usunięciu | sekcja tablicy (`tabIndex={-1}`, nazwa „Pomysły”) |

## Pliki

- `src/app/ideaService.ts`, `src/app/ideaService.test.ts`, `src/app/index.ts` — zmień
- `src/ui/fields.tsx` — utwórz: wspólne pola `DescriptionField`, `TagsField`, `ColorPicker` wydzielone z `QuickAdd` (te same znaczniki, ARIA i klasy CSS)
- `src/ui/QuickAdd.tsx` — zmień (użycie `fields.tsx`, zachowanie bez zmian)
- `src/ui/IdeaEditor.tsx` — utwórz (formularz edycji w karcie)
- `src/ui/IdeaCard.tsx`, `src/ui/App.tsx`, `src/ui/App.css`, `src/ui/messages.ts` — zmień
- `src/ui/IdeaCard.test.tsx` — utwórz (testy T05-U*)

## Ograniczenia

- Bez nowych zależności. Bez `window.confirm`/`alert` i bez okien modalnych: potwierdzenie usunięcia jest w karcie.
- Istniejące testy T04 (`App.test.tsx`) przechodzą bez zmian.
- Archiwum (D16): `card--archived` z `filter: saturate(0.35)` na tle karty i etykietą „Archiwum”. Tekst zachowuje kontrast ≥ 4.5:1, więc bez `opacity` na całej karcie.
- Etykieta statusu to tekst (np. „Wykorzystany”) w stylu tagu, nie sam kolor.

## Kryteria akceptacji

Serwis (`src/app/ideaService.test.ts`, repozytorium in-memory):

- [ ] **T05-S1** `update(id, { title: 'Nowy' })` → `ok`; `list()` ma nowy tytuł i `updatedAt = now()`; listener wywołany raz.
- [ ] **T05-S2** `update(id, { title: '' })` → `title/required`; repozytorium bez zmian; listener nie wywołany.
- [ ] **T05-S3** `update(id, { title: idea.title })` (bez zmian) → `ok`; `save` nie wywołany; listener nie wywołany.
- [ ] **T05-S4** `update('brak', …)` → odrzuca `IdeaNotFoundError`.
- [ ] **T05-S5** `remove(id)` → pomysłu nie ma w `list()`; listener wywołany raz.
- [ ] **T05-S6** `save` odrzuca → `update` odrzuca; `remove` przy odrzucającym `repo.remove` → odrzuca; listener nie wywołany.

UI (`src/ui/IdeaCard.test.tsx`, `jsdom` + `user-event`, przez `<App>` na repozytorium in-memory):

- [ ] **T05-U1** „Edytuj: Apka” → pole Tytuł z wartością „Apka” i fokusem; zmiana na „Apka 2” + „Zapisz zmiany” → karta z `<h2>` „Apka 2”, fokus na „Edytuj: Apka 2”.
- [ ] **T05-U2** edycja z pustym tytułem → „Wpisz tytuł pomysłu.” i `aria-invalid`; po „Anuluj” karta ma stary tytuł.
- [ ] **T05-U3** Escape w edycji → podgląd bez zmian; fokus na „Edytuj”.
- [ ] **T05-U4** edycja tagów „web, Nowy” i koloru „Niebo” → karta z `#web`, `#nowy` i klasą `card--sky`.
- [ ] **T05-U5** select „Status: Apka” → „Wykorzystany” → etykieta „Wykorzystany” na karcie; `repo.list()` ma `status: 'used'`.
- [ ] **T05-U6** status „Archiwum” → karta ma klasę `card--archived` i etykietę „Archiwum”.
- [ ] **T05-U7** „Usuń: Apka” → pytanie o potwierdzenie, fokus na „Anuluj”; „Usuń na stałe” → karty nie ma, `repo.list()` puste, fokus na sekcji „Pomysły”.
- [ ] **T05-U8** „Usuń”, potem „Anuluj” → karta zostaje, fokus na „Usuń: Apka”.
- [ ] **T05-U9** `repo.remove` odrzuca → alert „Nie udało się usunąć pomysłu. Spróbuj ponownie.”; karta zostaje.
- [ ] **T05-U10** pomysł usunięty z repozytorium „za plecami” UI (bezpośrednio przez `repo.remove`), potem zmiana statusu w karcie → alert „Ten pomysł już nie istnieje. Odśwież stronę.”

Ręcznie (opis w raporcie):

- [ ] 360 px: przyciski karty i select mieszczą się bez poziomego przewijania; edycja i potwierdzenie czytelne.
- [ ] Całość klawiaturą: Tab przez „Edytuj”, select, „Usuń” każdej karty; fokus zawsze widoczny.
- [ ] Skill `web-design-guidelines` na `src/ui/`; uwagi poprawione albo opisane w raporcie.

Ogólne:

- [ ] `npm run check` → kod 0; CI zielone (oba joby).
- [ ] Diff zawiera tylko pliki z sekcji „Pliki”.

## Review Focus

- `update` bez zmian nie zapisuje i nie podbija `updatedAt` (S3); ważne dla scalania przy imporcie (D8).
- Wydzielenie `fields.tsx` nie zmienia zachowania `QuickAdd` (testy T04 bez zmian).
- Fokus po każdej akcji zgodnie z tabelą; potwierdzenie usunięcia startuje na bezpiecznym „Anuluj”.
- Archiwum: przygaszenie bez spadku kontrastu tekstu.
