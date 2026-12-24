# PLAN.md — Ideas, MVP (Etap 1)

Jedno źródło prawdy dla zakresu, stacku, modelu danych i decyzji. Każda sekcja ma status **[zatwierdzone]** albo **[zatwierdzone]** (czeka na akceptację Dawida).

## Zakres MVP [zatwierdzone]

1. **Szybkie dodawanie** — pole „Nowy pomysł” zawsze na górze tablicy: tytuł + Enter zapisuje; opcjonalnie opis, tagi i kolor karty.
2. **Tablica kart** — responsywna siatka kafelków, najnowsze na górze; kolor karty, tagi, skrót opisu.
3. **Edycja, status, usuwanie** — edycja wszystkich pól; status `nowy` / `wykorzystany` / `archiwum`; usuwanie z potwierdzeniem.
4. **Filtrowanie i wyszukiwanie** — po statusie (domyślnie bez archiwum), po tagu (klik w tag) i tekstem (tytuł, opis, tagi); **„Losuj pomysł”** z aktualnie widocznych kart.
5. **Trwały zapis lokalny** w przeglądarce + **eksport/import JSON** (kopia i przeniesienie między urządzeniami).

Poza MVP (architektura ma je umożliwić bez przebudowy): PWA i hosting HTTPS (telefon), tryb ciemny, przypinanie i ręczna kolejność kart, synchronizacja między urządzeniami, odświeżanie tablicy po zmianach w innej karcie przeglądarki (zdarzenie `storage`, uwaga z review T04).

## Stack [zatwierdzone]

- Web SPA: **React 19 + TypeScript (strict) + Vite 7**. Vite 7 z `rollup` nadpisanym na `@rollup/wasm-node` (Windows Application Control blokuje moduły `.node`; Vite 8 używa natywnego `rolldown`). TypeScript `~6.0` (zakres wspierany przez `typescript-eslint`). Ten sam zestaw działa w Learnter.
- Node.js **26 LTS** (`.nvmrc`), przez `fnm`.
- Testy: **Vitest**; komponenty: React Testing Library + `user-event` w `jsdom` włączanym per plik (`// @vitest-environment jsdom`).
- Lint/format: **ESLint + Prettier**.
- Style: zwykły CSS (CSS custom properties dla palety i odstępów), bez bibliotek UI.
- Zależności runtime: tylko `react`, `react-dom`.

## Architektura [zatwierdzone]

```
src/
  domain/   # typ Idea, walidacja i normalizacja, filtr/wyszukiwanie, losowanie, format kopii — czyste funkcje
  storage/  # interfejs IdeaRepository + implementacje: localStorage, in-memory (testy)
  app/      # serwis pomysłów: use-case'y łączące domenę i storage, powiadamianie widoków o zmianach
  ui/       # komponenty React; korzystają z app/ i typów domain/
  main.tsx  # jedyne miejsce składania storage → app → ui
```

Kierunek zależności: `ui → app → domain`, `app → storage`. `domain` nie importuje innych warstw. Funkcje domeny dostają `now` i `newId` w argumentach (deterministyczne testy).

## Model danych [zatwierdzone]

```ts
type IdeaStatus = 'new' | 'inProgress' | 'used' | 'archived'; // tablica = new + inProgress (D29)

type IdeaColor = 'sand' | 'rose' | 'peach' | 'lemon' | 'mint' | 'sky' | 'lavender' | 'stone';

type Idea = {
  id: string;           // UUID (crypto.randomUUID)
  title: string;        // przycięty, 1–120 znaków
  description: string;  // przycięty, 0–2000 znaków ('' = brak)
  tags: string[];       // przycięte, małe litery, unikalne, 1–30 znaków każdy, maks. 10
  color: IdeaColor;     // domyślnie 'sand'
  status: IdeaStatus;   // nowy pomysł: 'new'
  createdAt: number;    // epoch ms
  updatedAt: number;    // epoch ms, zmienia się przy każdej edycji
  pinnedAt: number | null; // epoch ms przypięcia (D26); brak pola w starych danych = null
  rank: number | null;   // klucz ręcznej kolejności wśród nieprzypiętych (D28); brak pola = null (wg createdAt)
};

type IdeasBackup = {    // plik eksportu/importu, nie zapisywany w storage
  format: 'ideas-backup';
  version: 1;
  exportedAt: number;   // epoch ms
  ideas: Idea[];        // wszystkie, także archiwum
};
```

```ts
type AppSettings = {    // preferencje wyglądu urządzenia (D23), osobny klucz storage, poza kopią zapasową
  theme: 'system' | 'light' | 'dark';                                // domyślnie 'system'
  accent: 'granat' | 'zielen' | 'sliwka' | 'terakota' | 'grafit';    // domyślnie 'granat'
};
```

- Kolor to nazwa z palety, a nie hex: paleta w CSS może się zmienić (np. tryb ciemny) bez migracji danych.
- Kolejność tablicy: przypięte na górze (`pinnedAt` malejąco), potem pozostałe wg `rank ?? createdAt` malejąco (D26, D28); edycja nie przesuwa karty.

## Wygląd [zatwierdzone]

- Spokojna, jasna tablica: tło w ciepłej szarości, karty w 8 pastelowych kolorach palety, zaokrąglone rogi, delikatny cień, hojne odstępy.
- Typografia systemowa (bez pobieranych fontów); tytuł karty wyraźny, opis przycięty do 4 linii na karcie (pełny w edycji).
- Siatka `auto-fill` (karta min. ~240 px): 1 kolumna na telefonie, 3–4 na desktopie.
- Status widoczny bez koloru tekstu (etykieta / przygaszenie archiwum), żeby kolor karty niósł tylko kategorię.

## Przypadki brzegowe [zatwierdzone]

- **Pusty stan** — pusta tablica i brak wyników filtra mają osobne komunikaty z jedną akcją (dodaj pomysł / wyczyść filtry).
- **Niepoprawne dane wejściowe** — pusty tytuł po przycięciu blokuje zapis; tagi deduplikowane bez względu na wielkość liter; nadmiar znaków/tagów → komunikat, nie cięcie po cichu.
- **Wyszukiwanie** — bez względu na wielkość liter i polskie znaki („zolw” znajduje „Żółw”); pusta fraza = brak filtra.
- **Losowanie** — 0 widocznych kart: przycisk nieaktywny; 1 karta: zawsze ona; ≥ 2: nie powtarza poprzednio wylosowanej.
- **Uszkodzony zapis** — nieczytelne dane w storage: aplikacja pokazuje błąd i nie nadpisuje ich pustą listą.
- **Błąd zapisu** (np. brak miejsca, tryb prywatny) — komunikat `role="alert"`, stan w UI zgodny z tym, co faktycznie zapisano.
- **Import** — walidacja całego pliku przed zapisem (wszystko albo nic); obcy/nowszy format odrzucony z czytelnym komunikatem; podgląd liczby dodanych/zaktualizowanych pomysłów przed potwierdzeniem.
- **Długie teksty** — długi tytuł i słowa bez spacji zawijają się na karcie bez poziomego przewijania przy 360 px.

## Zadania [zatwierdzone]

| ID  | Zadanie | Zależy od |
| --- | ------- | --------- |
| T01 | Szkielet projektu + CI (Vite + React + TS + Vitest + ESLint + Prettier) | — |
| T02 | Domena: `Idea`, walidacja i normalizacja (`createIdea`, `updateIdea`, tagi) | T01 |
| T03 | Storage: `IdeaRepository` + localStorage + in-memory, wspólne testy kontraktowe | T02 |
| T04 | Serwis pomysłów + tablica kart + szybkie dodawanie (pierwszy widoczny efekt; kierunek wizualny) | T03 |
| T05 | Edycja, zmiana statusu i usuwanie pomysłu | T04 |
| T06 | Filtry (status, tag), wyszukiwarka i „Losuj pomysł” — z czystymi funkcjami domeny (`filterIdeas`, `pickRandomIdea`) | T04 |
| T07 | Eksport i import kopii JSON — z walidacją i scalaniem w domenie (`parseBackup`, `mergeIdeas`) | T04 |
| T01b | CI na Windows + skrypt `npm run check` | T01 |
| T08 | (po MVP) PWA + hosting GitHub Pages | T07 |
| T09 | Przyciski „Dodaj” i „Historia” z oknami (`<dialog>`) zamiast stałych sekcji | T08 |
| T10 | Okno „Ustawienia” (zębatka): kopia zapasowa przeniesiona z tablicy + kopiowanie do schowka (JSON, Markdown) | T09 |
| T11 | Motyw jasny/ciemny/systemowy i kolor akcentu w „Ustawieniach” | T10 |
| T12 | Odświeżanie między kartami przeglądarki + „Anuluj” zwija „Szczegóły” | T10 |
| T13 | Przypinanie pomysłów na górze tablicy (`pinnedAt`) | T12 |
| T14 | Edycja pomysłu w oknie „Edytuj pomysł” zamiast w karcie | T13 |
| T15 | Ręczna kolejność kart: przeciąganie uchwytu (mysz, dotyk) i strzałki (`rank`) | T14 |
| T16 | Status „W trakcie” (karta zostaje na tablicy z etykietą) | T15 |
| T17 | Płynny interfejs wg skilla `apple-design` (reakcja na dotyk, sprężyny, okna, materiały) | T16 |
| T18 | Zamykanie wylosowanego pomysłu (× i Esc) + „Losuj ponownie” na karcie | T17 |

Podział sprawdzony skillem `writing-plans` („Task Right-Sizing”): każde zadanie kończy się samodzielnie testowalnym efektem, a logika domeny trafia do zadania, które jej używa (filtr i losowanie w T06, format kopii w T07). T05–T07 zależą tylko od T04, więc ich kolejność można zmienić.

Specyfikacje: `docs/tasks/`. Kolejną specyfikację Architekt pisze po merge poprzedniego zadania; zadanie z kilkoma warstwami dostaje plan `TNN-slug.plan.md`.

## Skille kandydaci

Wynik `find-skills` (skills.sh, 2026-12-13; liczba instalacji). Włączone skille: `AGENTS.md` → „Skille”. Poniższe dodajemy, gdy pojawi się potrzeba, po akceptacji Dawida.

| Skill | Instalacje | Kiedy warto |
| ----- | ---------- | ----------- |
| `anthropics/skills@webapp-testing` | 231K | testy UI w prawdziwej przeglądarce (Playwright), jeśli RTL w `jsdom` przestanie wystarczać |
| `obra/superpowers@verification-before-completion` | 315K | gdy raporty Budowniczego deklarują ✅ bez dowodu |
| `mattpocock/skills@diagnosing-bugs` | 1.0M | przy pierwszym trudnym błędzie |
| `mattpocock/skills@code-review` | 1.0M | gdy review Architekta potrzebuje stałej listy kontrolnej poza specyfikacją |
| `addyosmani/web-quality-skills@accessibility` | 81K | pełny audyt WCAG 2.2 przed publikacją (T08) |

Pominięte: `brainstorming` (zakres już ustalony), `subagent-driven-development` / `executing-plans` (plan wykonuje Budowniczy w naszym cyklu), skille Next.js i deployu Vercel (inny stack).

## Decyzje

Nowe wiersze dostają status `propozycja`; zmiana na `zatwierdzone` tylko po słowach Dawida.

| Data | Decyzja | Status |
| ---- | ------- | ------ |
| 2026-12-13 | D1. Role, cykl zadania i formaty wg `AGENTS.md`; `CLAUDE.md` tylko importuje `AGENTS.md` | zatwierdzone |
| 2026-12-13 | D2. Lekki proces na start: pakiet przekazania w `AGENTS.md` (bez osobnego `docs/process/`), plan `.plan.md` tylko dla zadań wielowarstwowych, T01 z planem `T01-scaffold.plan.md` (pierwsze zadanie na nowym repo), CI bez checku zakresu plików i granic warstw (dodamy, gdy pojawi się problem) | zatwierdzone |
| 2026-12-13 | D3. Skille w `.claude/skills/`: `duet-workflow`, `writing-for-agents`, `writing-plans`, `tdd`, `frontend-design`, `find-skills`, `handoff` oraz z `find-skills`: `vercel-react-best-practices` (985K instalacji) i `web-design-guidelines` (977K) | zatwierdzone |
| 2026-12-13 | D4. Stack jak w Learnter: Vite 7 + `@rollup/wasm-node`, TypeScript `~6.0`, Node 26 LTS przez `fnm`; LF w repo | zatwierdzone |
| 2026-12-13 | D5. Storage: `localStorage` (jeden klucz z tablicą `Idea[]` i wersją schematu) za interfejsem `IdeaRepository`; IndexedDB dopiero, gdy dane lub funkcje tego wymagają | zatwierdzone |
| 2026-12-13 | D6. Kategoria = wolne tagi (wiele na pomysł) + kolor karty z palety 8 nazw; bez osobnej encji „kategoria” | zatwierdzone |
| 2026-12-13 | D7. Status `new` / `used` / `archived`; archiwum ukryte w domyślnym filtrze; usuwanie trwałe po potwierdzeniu | zatwierdzone |
| 2026-12-13 | D8. Import scala po `id`: nowsze `updatedAt` wygrywa, nowe pomysły dochodzą, nic nie jest usuwane | zatwierdzone |
| 2026-12-13 | D9. Teksty UI po polsku wpisane w komponentach (bez i18n); nazwa aplikacji „Ideas” | zatwierdzone |
| 2026-12-13 | D10. PWA i hosting (GitHub Pages) po MVP jako T08; dane zostają lokalne na każdym urządzeniu | zatwierdzone |
| 2026-12-13 | D11. Budowniczy pracuje na Windows albo Linuksie; komendy w specyfikacjach jako skrypty npm (warianty PowerShell/bash tylko dla kroków systemowych); docelowa maszyna Dawida to Windows z blokadą `.node` | zatwierdzone (wybór delegowany przez Dawida) |
| 2026-12-13 | D12. CI: drugi job `windows` (`windows-latest`: `npm ci`, brak `*.node` w `node_modules`, `npm test`, `npm run build`) i skrypt `npm run check` (wszystkie checki jedną komendą) — zadanie T01b | zatwierdzone (wybór delegowany przez Dawida) |
| 2026-12-13 | D13. UI dostaje serwis `IdeaService` przez prop `App` z `main.tsx` (jedyne miejsce składania storage); bez kontekstu React i bibliotek stanu, dopóki drzewo komponentów jest płytkie | zatwierdzone |
| 2026-12-13 | D14. Testy UI: `@testing-library/user-event` (dev, czysty JS) obok RTL w `jsdom`; tagi wpisywane w jednym polu, oddzielone przecinkami | zatwierdzone |
| 2026-12-13 | D15. Kierunek wizualny „notes na tablicy”: tło `#E4E1DB`, tekst `#2A2723`, tekst pomocniczy `#5B554D`, akcent (przyciski, fokus) `#2E4F8F`, błąd `#A3261F`; karty: sand `#F3E6CC`, rose `#F5D5D8`, peach `#F8DBC3`, lemon `#F4ECB0`, mint `#D2ECDB`, sky `#D3E5F4`, lavender `#E1D9F1`, stone `#E5E2DD` (kontrast tekstu ≥ 5.4:1); tytuły kart i pole tytułu systemowym szeryfem (`ui-serif, Georgia, serif`), reszta `system-ui`; wyróżniający element: pole „Co ci wpadło do głowy?” jako duży wiersz notesu (dolna linia, bez ramki); karty bez obrysu, z jednym subtelnym cieniem | zatwierdzone |
| 2026-12-13 | D16. T05: edycja w miejscu karty (bez okien modalnych), status zmieniany selectem na karcie od razu, usuwanie trwałe po potwierdzeniu w karcie (domyślny fokus na „Anuluj”); archiwum przygaszone (`saturate` tła, etykieta „Archiwum”) i do T06 widoczne na tablicy; `IdeaService.update` bez zmian nie zapisuje i nie powiadamia | zatwierdzone |
| 2026-12-13 | D17. T06: filtry (status, tag, fraza) żyją w stanie `App` i nie są zapisywane (po przeładowaniu domyślne: aktywne = nowe + wykorzystane); filtr i losowanie to czyste funkcje w `src/domain/filter.ts`; wyszukiwanie łączy słowa przez „i” w tytule, opisie i tagach, bez wielkości liter i polskich znaków; tag filtruje kliknięciem tagu na karcie (jeden tag naraz); „Losuj pomysł” zaznacza i ustawia fokus na wylosowanej karcie w siatce (bez okna); nowy pomysł ukryty przez aktywny filtr nie zmienia filtrów, liczba widocznych pomysłów to pokazuje | zatwierdzone |
| 2026-12-15 | D18. T07: `IdeaRepository.saveMany` (jeden zapis, wszystko albo nic) dla importu; walidacja całego pliku przed podglądem (jeden błędny rekord odrzuca plik); podgląd liczb i potwierdzenie w sekcji „Kopia zapasowa” pod tablicą (bez okien), widocznej także przy pustej tablicy; scalanie liczone ponownie przy potwierdzeniu; plik `ideas-kopia-RRRR-MM-DD.json` (data lokalna); limit pliku 5 MB | zatwierdzone |
| 2026-12-15 | D19. T08: PWA bez zależności (ręczny `public/sw.js`: nawigacja najpierw z sieci, pliki `/assets/` z hashem najpierw z cache; manifest i ikony PNG w `public/`); względne ścieżki (`base: './'`); publikacja na GitHub Pages przez GitHub Actions przy każdym merge na `main` (`https://kokkerstar.github.io/Ideas/`); `navigator.storage.persist()` przy starcie; dane na stronie w sieci są osobne od lokalnej wersji, przenosi się je eksportem/importem (T07) | zatwierdzone |
| 2026-12-15 | D20. Logo aplikacji: jasna, świecąca żarówka (półprzezroczysta bańka z poświatą, żarnik w kształcie pętli, złoty gwint) na ciepłym żółto-pomarańczowym gradiencie `#FFD35C` → `#F2A93B` (kierunek wskazany przez Dawida, własny rysunek); ten sam rysunek w `public/favicon.svg` i ikonach `public/icons/` (maskable i apple-touch bez zaokrągleń, z marginesem bezpieczeństwa) | zatwierdzone |
| 2026-12-18 | D21. T09: główny ekran = tablica tylko nowych pomysłów (`new`); pomysły `used` i `archived` w oknie „Historia” z pełnymi akcjami kart; filtr „Pokaż” znika, domyślny filtr domeny `status: 'new'`; formularz dodawania w oknie „Dodaj”; okna to natywny `<dialog>` + `showModal()` jak w Learnter T20; edycja zostaje w karcie (D16) | zatwierdzone |
| 2026-12-18 | D22. T10: przycisk z ikoną zębatki (nazwa dostępna „Ustawienia”) w nagłówku otwiera okno `Dialog` (T09); sekcja „Kopia zapasowa” (T07, logika bez zmian) przenosi się spod tablicy do okna; nowa sekcja „Kopiuj dane”: JSON (ten sam format co plik eksportu, daje się zaimportować) i Markdown (`ideasToMarkdown` w domenie) przez `navigator.clipboard.writeText` wołane synchronicznie w kliknięciu; brak lub odmowa schowka → alert + pole tylko do odczytu z zaznaczonym tekstem do ręcznego skopiowania | zatwierdzone |
| 2026-12-18 | D23. T11: `AppSettings` (motyw `system`/`light`/`dark`, 5 akcentów z palety T11, domyślnie systemowy + granat) w osobnym kluczu `ideas.settings.v1` przez synchroniczne `SettingsRepository` i `SettingsService`, zastosowane na `<html>` (`data-theme`, `data-accent`) przed pierwszym renderem; kopia zapasowa i kopiowanie **nie** obejmują ustawień (format `IdeasBackup` v1 bez zmian; wygląd to preferencja urządzenia); wszystkie kolory w CSS przez custom properties, paleta ciemna i akcenty z kontrastem tekstu ≥ 4.5:1 | zatwierdzone |
| 2026-12-18 | D24. Przycisk „Historia” w nagłówku bez licznika (sama etykieta `Historia`); liczby zostają w nagłówkach sekcji okna. Zmianę wprowadził Architekt bezpośrednio na prośbę Dawida (zamykający PR, mały zakres) | zatwierdzone (prośba Dawida) |
| 2026-12-18 | D25. T12: zmiany pomysłów w innej karcie tej samej przeglądarki odświeżają tablicę przez zdarzenie `storage` (`subscribeToExternalIdeaChanges` w `storage/`, `IdeaService.refresh()`, połączone w `main.tsx`); otwarta edycja karty i szkic w „Dodaj” zostają; „Anuluj” w „Dodaj” zwija „Szczegóły”. Wykonuje Architekt bezpośrednio na prośbę Dawida | zatwierdzone (wybór Dawida) |
| 2026-12-18 | D26. T13: `Idea.pinnedAt: number \| null` (wstecznie zgodnie: brak pola = `null`, schemat storage i kopii zostaje `1`); przypięte `new` na górze tablicy, ostatnio przypięty pierwszy; zmiana statusu na `used`/`archived` zdejmuje przypięcie; przypięcie zmienia `updatedAt` (przenosi się importem, D8); przycisk z pinezką w nagłówku karty tylko na tablicy; ręczna kolejność kart osobno, później | zatwierdzone |
| 2026-12-19 | D27. T14: „Edytuj” otwiera okno `Dialog` „Edytuj pomysł” z formularzem `IdeaEditor` (zastępuje edycję w karcie z D16; status i usuwanie zostają na karcie); okno renderowane wewnątrz karty, także nad „Historią”; „Anuluj”, ✕ i Escape z każdego pola zamykają bez zapisu; klik w tło nie zamyka okna edycji (nowy prop `Dialog.closeOnBackdrop`), żeby przypadkowe dotknięcie nie gubiło tekstu | zatwierdzone |
| 2026-12-19 | D28. T15: ręczna kolejność przez pole `Idea.rank: number \| null` (wstecznie zgodne, schemat storage i kopii zostaje `1`); tablica ma dwie strefy: przypięte (kolejność w `pinnedAt`) i zwykłe (`rank ?? createdAt`), karta przesuwa się w swojej strefie, do przypiętych trafia pinezką; przeniesienie zmienia klucz jednej karty (środek między sąsiadami, przenumerowanie strefy przy braku miejsca) i `updatedAt` (import przenosi kolejność, D8); uchwyt na karcie tablicy: przeciąganie Pointer Events bez bibliotek (mysz, dotyk, autoprzewijanie) i strzałki/Home/End z klawiatury; nowy pomysł na górze zwykłych; synchronizacja z serwerem nadal poza zakresem | zatwierdzone |
| 2026-12-19 | D29. T16: nowy status `inProgress` („W trakcie”) między `new` i `used`; tablica pokazuje `new` + `inProgress` (zmienia D21), obie dzielą strefy przypiętych i zwykłych (D26, D28) i można je przesuwać między sobą; karta `inProgress` ma etykietę statusu, kolor karty bez zmian; „Historia” dalej `used` + `archived`; schemat storage i kopii zostaje `1` (stare dane poprawne, nowsza kopia nie wczyta się w starszej wersji) | zatwierdzone |
| 2026-12-24 | D30. T17: ruch wg skilla `apple-design` bez nowych zależności: własna sprężyna (`src/ui/spring.ts`) dla kart, CSS dla okien; nagłówek aplikacji przyklejony u góry, półprzezroczysty z rozmyciem; okna wyrastają z przycisku, który je otworzył; ustawienia systemowe ograniczające ruch i przezroczystość oraz zwiększające kontrast są respektowane | zatwierdzone (merge PR #42) |
| 2026-12-24 | D31. T18: wylosowana karta dostaje u góry pasek z „Losuj ponownie” i × (uzupełnia D17); × i Esc zamykają tylko podgląd, bez zapisu i bez zmiany tablicy; fokus wraca na „Losuj pomysł” bez przewijania; następne losowanie pomija właśnie zamkniętą kartę | zatwierdzone |

## Zamknięcie etapu (2026-12-18)

Etap zamknięty na prośbę Dawida. Na `main`:

- **Zrobione:** T01–T10 (`done`), poprawka D24, po zamknięciu T12 (D25), T13 — przypinanie pomysłów (D26) T11 — motyw jasny/ciemny/systemowy i kolor akcentu (D23), T14 — edycja w oknie (D27), T15 — ręczna kolejność kart (D28) i T16 — status „W trakcie” (D29). Aplikacja działa jako PWA na `https://kokkerstar.github.io/Ideas/`: szybkie dodawanie w oknie „Dodaj”, tablica nowych pomysłów z wyszukiwaniem, tagiem i „Losuj pomysł”, „Historia” (wykorzystane i archiwum), edycja w oknie, status/usuwanie w karcie, ręczna kolejność kart (uchwyt: przeciąganie i strzałki), „Ustawienia” z wyglądem (motyw i 5 akcentów), kopią zapasową JSON (eksport/import z walidacją i potwierdzeniem) i kopiowaniem do schowka (JSON/Markdown).
- **Odłożone:** synchronizacja między urządzeniami (wymaga serwera lub chmury).
- **Wznowienie:** nowy czat Architekta czyta `AGENTS.md`, ten plik i `docs/tasks/`; brak zadań `approved`; kolejne zadanie zaczyna się od nowej specyfikacji (`proposed`).
