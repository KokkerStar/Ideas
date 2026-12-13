# T04 — Tablica kart i szybkie dodawanie

## Status

done (PR #10, review Architekta 2026-12-13)

## Cel

Po otwarciu aplikacji widać pole „Co ci wpadło do głowy?” i tablicę kart z zapisanymi pomysłami. Wpisanie tytułu i Enter zapisuje pomysł w przeglądarce i od razu pokazuje kartę na górze tablicy. Opcjonalnie można dodać opis, tagi i kolor karty. Pomysły zostają po przeładowaniu strony.

## Kontekst

- `PLAN.md` → „Zakres MVP” (pkt 1–2), „Wygląd”, „Przypadki brzegowe” (pusty stan, niepoprawne dane, uszkodzony zapis, błąd zapisu, długie teksty), decyzje D13–D15 (w tym PR).
- Domena: `src/domain/idea.ts` (`createIdea`, `IdeaDraft`, `IdeaError`, `IDEA_COLORS`); storage: `src/storage/index.ts` (T03).
- Skille: `tdd` (serwis), `frontend-design` + `vercel-react-best-practices` (UI), `web-design-guidelines` (przed PR).
- Edycja, status i usuwanie to T05, a filtry i „Losuj” T06. Ich tu nie implementuj.

## Kroki

Kolejność, testy i szczegóły: [`T04-board.plan.md`](T04-board.plan.md).

## Kontrakty

**`src/app/ideaService.ts`**:

```ts
export type IdeaService = {
  /** Pomysły w kolejności repozytorium (createdAt malejąco). Błąd odczytu storage → odrzucenie. */
  list(): Promise<Idea[]>;
  /** Walidacja przez createIdea; błędy walidacji → { ok: false } bez zapisu; błąd zapisu → odrzucenie. */
  add(draft: IdeaDraft): Promise<IdeaResult>;
  /** Listener wołany po każdym udanym zapisie; zwraca funkcję wypisania. */
  subscribe(listener: () => void): () => void;
};

export function createIdeaService(deps: {
  repo: IdeaRepository;
  now: () => number;
  newId: () => string;
}): IdeaService;
```

`src/app/index.ts` eksportuje `IdeaService` i `createIdeaService`.

**`src/ui/App.tsx`**: `export default function App({ ideaService }: { ideaService: IdeaService })`. UI importuje tylko z `app/` i `domain/`.

**`src/main.tsx`** to jedyne miejsce składania: `createLocalStorageIdeaRepository(window.localStorage)` → `createIdeaService({ repo, now: Date.now, newId: () => crypto.randomUUID() })` → `<App ideaService={…} />`.

**Teksty UI** (dokładnie tak):

| Miejsce | Tekst |
| ------- | ----- |
| etykieta pola tytułu (widoczna) | `Co ci wpadło do głowy?` |
| przycisk zapisu | `Dodaj pomysł` |
| przycisk rozwijania szczegółów (`aria-expanded`) | `Dodaj szczegóły` |
| etykiety szczegółów | `Opis`, `Tagi`, `Kolor karty` |
| podpowiedź pod tagami | `Oddziel przecinkami, np. web, mobile` |
| nazwy kolorów (etykiety radio) | Piasek, Róża, Brzoskwinia, Cytryna, Mięta, Niebo, Lawenda, Kamień |
| `title/required` | `Wpisz tytuł pomysłu.` |
| `title/tooLong` | `Tytuł może mieć najwyżej 120 znaków.` |
| `description/tooLong` | `Opis może mieć najwyżej 2000 znaków.` |
| `tags/tooMany` | `Możesz dodać najwyżej 10 tagów.` |
| `tags/tagTooLong` | `Tag może mieć najwyżej 30 znaków.` |
| pusty stan | `Tablica jest pusta. Zapisz pierwszy pomysł w polu powyżej.` |
| wczytywanie | `Wczytywanie pomysłów…` |
| błąd odczytu (`role="alert"`) | `Nie udało się odczytać zapisanych pomysłów. Zapisane dane zostały nienaruszone.` |
| błąd zapisu (`role="alert"`) | `Nie udało się zapisać pomysłu. Spróbuj ponownie.` |

**Zachowanie UI**

- Tagi z pola tekstowego: podział po przecinku; resztę (przycięcie, małe litery, duplikaty) robi `normalizeTags` w domenie.
- Błąd walidacji: komunikat pod polem (`id` powiązane przez `aria-describedby`), pole z `aria-invalid="true"`, fokus na pierwszym błędnym polu; nic nie jest zapisane, wpisany tekst zostaje.
- Udany zapis: pola wyczyszczone, kolor wraca na „Piasek”, sekcja szczegółów zostaje w obecnym stanie, fokus wraca do pola tytułu, karta pojawia się na górze tablicy.
- Błąd zapisu: komunikat `role="alert"`, wpisany tekst zostaje, tablica bez zmian.
- Błąd odczytu: tylko komunikat `role="alert"`, bez formularza i tablicy (żeby nie nadpisać danych).
- Tablica: `<ul>` z kartami `<li><article>`; tytuł karty jako `<h2>`; opis przycięty do 4 linii; tagi jako lista `#tag`; kolor karty przez klasę `card--<color>`. Długie słowa zawijają się (`overflow-wrap: anywhere`).

## Pliki

- `package.json`, `package-lock.json` — dev-zależność `@testing-library/user-event` (`^14`)
- `index.html` — `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`
- `public/favicon.svg` — utwórz (prosta ikona karty w kolorze akcentu, bez tekstu)
- `src/main.tsx` — zmień
- `src/app/ideaService.ts`, `src/app/ideaService.test.ts` — utwórz
- `src/app/index.ts` — zmień
- `src/ui/App.tsx`, `src/ui/App.css`, `src/ui/App.test.tsx` — zmień
- `src/ui/QuickAdd.tsx`, `src/ui/IdeaCard.tsx`, `src/ui/useIdeas.ts`, `src/ui/messages.ts` — utwórz

## Ograniczenia

- Bez bibliotek UI, CSS ani stanu; tylko `@testing-library/user-event` jako nowa dev-zależność (czysty JS).
- Kierunek wizualny i tokeny: decyzja D15 w `PLAN.md`; wartości kolorów dokładnie z niej, jako CSS custom properties w `App.css`.
- Typografia: tylko fonty systemowe (D15). Bez animacji wejścia kart; `transition` tylko na fokus/hover przycisków, wyłączone przy `prefers-reduced-motion: reduce`.
- Formularz to `<form>` z `onSubmit` (Enter w polu tytułu zapisuje); kolory to `<fieldset>` z `<legend>` i `<input type="radio">` z widoczną nazwą koloru dla czytników (klasa `visually-hidden` dopuszczalna).
- Fokus widoczny na każdym interaktywnym elemencie (`:focus-visible`, obrys w kolorze akcentu).

## Kryteria akceptacji

Serwis (`src/app/ideaService.test.ts`, repozytorium in-memory):

- [ ] **T04-S1** `add({ title: 'Apka' })` z `now: () => 5`, `newId: () => 'x'` → `ok`, a `list()` zwraca pomysł `{ id: 'x', createdAt: 5, … }`.
- [ ] **T04-S2** `add({ title: ' ' })` → `{ ok: false, errors: [title/required] }`; `list()` puste; listener nie wywołany.
- [ ] **T04-S3** listener wywołany dokładnie raz po udanym `add`; po wypisaniu nie jest wywoływany.
- [ ] **T04-S4** repozytorium, którego `save` odrzuca → `add` odrzuca; listener nie wywołany.

UI (`src/ui/App.test.tsx`, `jsdom` + `user-event`, serwis na repozytorium in-memory albo testowym):

- [ ] **T04-U1** pusty stan: widoczny tekst pustej tablicy, brak kart.
- [ ] **T04-U2** wpisanie „Apka do przepisów” + Enter → karta z `<h2>` „Apka do przepisów”; pole tytułu puste i z fokusem.
- [ ] **T04-U3** Enter przy tytule `'   '` → „Wpisz tytuł pomysłu.”, pole z `aria-invalid="true"`, brak karty.
- [ ] **T04-U4** szczegóły: opis „Lista zakupów”, tagi „Web, AI, web”, kolor „Mięta” → karta z opisem, tagami `#web` i `#ai` (w tej kolejności) i klasą `card--mint`.
- [ ] **T04-U5** dwa pomysły w repozytorium (`createdAt` 1 i 2) → pierwsza karta to ten z `createdAt` 2.
- [ ] **T04-U6** `list` odrzuca → alert z tekstem błędu odczytu; brak pola „Co ci wpadło do głowy?”.
- [ ] **T04-U7** `save` odrzuca → alert z tekstem błędu zapisu; pole tytułu zachowuje wpisany tekst; brak nowej karty.

Ręcznie (opis w raporcie):

- [ ] `npm run dev`: dodany pomysł zostaje po przeładowaniu strony.
- [ ] 360 px i desktop 1280 px: 1 kolumna na telefonie, ≥ 3 kolumny na desktopie, brak poziomego przewijania także dla tytułu z 60-znakowym słowem bez spacji.
- [ ] Całość obsługiwana klawiaturą (Tab: tytuł → „Dodaj pomysł” → „Dodaj szczegóły” → pola szczegółów); fokus zawsze widoczny.
- [ ] Skill `web-design-guidelines` uruchomiony na `src/ui/`; uwagi poprawione albo opisane w raporcie.

Ogólne:

- [ ] `npm run check` → kod 0; CI zielone (oba joby; bez nowych plików `*.node`).
- [ ] Diff zawiera tylko pliki z sekcji „Pliki”.

## Review Focus

- UI nie importuje `storage/`; `main.tsx` jedynym miejscem składania.
- Brak nadpisania danych przy błędzie odczytu (U6) i brak utraty wpisanego tekstu przy błędzie zapisu (U7).
- Dostępność formularza: etykiety, `aria-describedby` błędów, fokus po zapisie i po błędzie, radio kolorów z nazwami.
- Wierność tokenom D15 i kontrastom (tekst ≥ 4.5:1).
