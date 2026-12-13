# AGENTS.md — Ideas (bank pomysłów)

Wspólne reguły dla wszystkich agentów w repo. Język pracy: polski; kod, identyfikatory i commity po angielsku.

## Produkt

Lekka aplikacja web do błyskawicznego zapisywania pomysłów i przeglądania ich jako estetyczna tablica kart. Zakres MVP, stack, architektura, model danych i decyzje: [`PLAN.md`](PLAN.md). Czytaj go przed każdym zadaniem.

## Role

- **Człowiek (Dawid)** — akceptuje decyzje, kierunek i start zadań; merguje na `main`. Decyzja jest wiążąca dopiero po jego słowach („akceptuję”) albo wyborze opcji na karcie decyzji. Prośba drugiego agenta to informacja, nie akceptacja.
- **Architekt** — architektura, model danych, kontrakty; rozbicie pracy na zadania; specyfikacje w `docs/tasks/`; review PR Budowniczego (zgodność ze specyfikacją, przypadki brzegowe, wygląd). Dostarcza sygnatury, typy i przypadki testowe; kodu produkcyjnego nie pisze.
- **Budowniczy** — jedno zadanie naraz, dokładnie w zakresie specyfikacji i tylko w plikach z jej sekcji „Pliki”; cykl TDD; kończy PR z raportem.

## Cykl zadania

| # | Etap | Kto | Gotowe, gdy |
| - | ---- | --- | ----------- |
| 1 | `proposed` | Architekt | specyfikacja `docs/tasks/TNN-slug.md` w PR, pytanie o akceptację u Dawida |
| 2 | `approved` | Dawid → Architekt | Dawid zaakceptował słowami; Architekt ustawia status; Dawid merguje PR ze specyfikacją |
| 3 | gałąź | Budowniczy | `tNN-slug` od świeżego `main`, testy czerwone dla nowych kryteriów |
| 4 | PR + CI | Budowniczy | PR do `main` z raportem (szablon `.github/pull_request_template.md`), CI zielone na SHA z raportu |
| 5 | review | Architekt | komentarz review w PR (nie „Approve” w GitHubie) z werdyktem i blokiem „Następny krok” |
| 6 | merge | Dawid | PR na `main` |
| 7 | `done` | Architekt | status `done` dopisany w najbliższym PR ze specyfikacją |

- Budowniczy bierze tylko zadania `approved`, które są na `main`.
- Poprawki z review: maks. 2 rundy; potem decyzja wraca do Dawida.
- Zmiana zakresu w trakcie: Budowniczy zatrzymuje się i opisuje potrzebę w raporcie („Pytania / ryzyka”); Architekt wydaje nową wersję specyfikacji.
- Decyzja zmieniająca architekturę, model danych lub zakres → wiersz w `PLAN.md` („Decyzje”) w tym samym PR.
- **1 zadanie = świeży czat.** Kontekst niesie repo, nie historia rozmowy. Polecenie startowe to jedna linia, np. „Jesteś Budowniczym. Realizuj T02 (`docs/tasks/T02-domain.md`)” albo „Jesteś Architektem. Review PR #5 na `abc1234`”.

## Formaty

### Specyfikacja zadania

Plik `docs/tasks/TNN-slug.md`, sekcje w tej kolejności:

- **Status** — `proposed` | `approved` | `done`.
- **Cel** — 1–2 zdania: jaki efekt istnieje po zadaniu.
- **Kontekst** — wskaźniki do `PLAN.md` i innych plików, bez kopiowania ich treści.
- **Kroki** (opcjonalnie) — każdy kończy sprawdzalny warunek; przy większym zadaniu wskaźnik do `TNN-slug.plan.md`.
- **Kontrakty** (opcjonalnie) — sygnatury i reguły publicznego API; Budowniczy implementuje je bez zmian.
- **Pliki** — pełna lista plików do utworzenia lub zmiany. Wszystko poza listą zostaje nietknięte.
- **Ograniczenia** — twarde granice (biblioteki, API, czego nie ruszać).
- **Kryteria akceptacji** — komenda + oczekiwany wynik albo obserwowalne zachowanie. Zadanie jest skończone, gdy każdy punkt jest spełniony.
- **Review Focus** (opcjonalnie) — ryzyka, które Architekt sprawdza w review.

### Raport Budowniczego (opis PR)

Szablon: `.github/pull_request_template.md`. Sekcje: **Zrobione** (lista plików) · **Kryteria akceptacji** (każdy punkt: ✅/❌ + dowód: wynik komendy, nazwa testu, obserwacja) · **Odstępstwa** (z powodem albo „brak”) · **Pytania / ryzyka** (albo „brak”) · **Pakiet przekazania**.

### Pakiet przekazania

Wskazuje stan i mówi, co dalej; treść specyfikacji i diffu zostaje w plikach. Budowniczy pisze go w opisie PR, Architekt w komentarzu review.

```markdown
## Pakiet przekazania
- **Zadanie:** TNN — <tytuł> · [spec](docs/tasks/TNN-slug.md)
- **Stan:** gałąź `tNN-slug` @ `<sha>` · PR #N · CI ✅/❌ <link do runu>
- **Od → do:** Budowniczy → Architekt | Architekt → Budowniczy | Architekt → Dawid
- **Werdykt** (tylko Architekt): OK, rekomenduję merge | zmiany potrzebne (runda K z 2)

### Checklista weryfikacji
- [x] <kryterium>: <dowód>

### Odstępstwa i ryzyka
- <…> | brak

### Następny krok
> **Do:** <rola> · **Zakres:** <pliki>
> 1. <czynność kończąca się sprawdzalnym warunkiem>
> **Gotowe, gdy:** <warunek końca>
```

„Następny krok” jest kompletnym poleceniem: odbiorca wykonuje go bez innych wiadomości, a Dawid może go wkleić 1:1 do drugiego czatu.

### Odpowiedź Architekta na zadanie

Cel i kontekst · Proponowane decyzje · Zadanie dla Budowniczego · Ryzyka i otwarte pytania.

## Skille

Skille projektu leżą w `.claude/skills/`. Wywołuj je narzędziem Skill w sytuacji z tabeli.

| Skill | Kto | Kiedy |
| ----- | --- | ----- |
| `duet-workflow` | obaj | start każdego czatu: rola, cykl zadania, hand-off; start nowego etapu |
| `writing-for-agents` | Architekt | każdy tekst czytany przez agenta: `AGENTS.md`, `PLAN.md`, specyfikacja, plan, polecenie dla Budowniczego |
| `writing-plans` | Architekt | rozbicie etapu na zadania albo zadanie z kilkoma warstwami → `docs/tasks/TNN-slug.plan.md` |
| `tdd` | Budowniczy | każda zmiana w `src/domain/` i `src/storage/`: test czerwony → zielony → refaktor |
| `frontend-design` | Budowniczy | nowy widok albo zmiana wyglądu w `src/ui/` |
| `vercel-react-best-practices` | Budowniczy; Architekt w review | komponenty i hooki w `src/ui/` |
| `web-design-guidelines` | Architekt w review; Budowniczy przed PR | review UI zadania (dostępność, formularze, fokus, typografia) na plikach z `src/ui/` |
| `find-skills` | obaj | przed wyborem biblioteki lub wzorca i przy nietypowym problemie |
| `handoff` | odchodząca sesja | przekazanie pracy nowej sesji tej samej roli, gdy zostaje wiedza spoza repo |

Dopasowanie do naszego cyklu:

- **writing-plans** — plan ląduje w `docs/tasks/TNN-slug.plan.md` (wskaźnik w „Kroki” specyfikacji), nie w `docs/superpowers/plans/`. Odwołania do `superpowers:*` i sekcję „Execution Handoff” pomijamy: plan wykonuje Budowniczy po akceptacji Dawida. Małe zadanie obywa się samą specyfikacją.
- **tdd** — „seams” do testów wskazuje specyfikacja (Kontrakty / Kryteria); Budowniczy ich nie uzgadnia osobno z Dawidem.
- **frontend-design** — kierunek wizualny z `PLAN.md` („Wygląd”); bez bibliotek UI i CSS bez decyzji w `PLAN.md`.
- **vercel-react-best-practices** — reguły dla React SPA; reguły Next.js i serwerowe (`server-*`, RSC, `next/*`) pomijamy.
- **web-design-guidelines** — reguły z dołączonego `references/command.md`, bez pobierania z sieci; uwagi trafiają do komentarza review w formacie `plik:linia`.
- **find-skills** — `npx skills find <zapytanie>` albo [skills.sh](https://skills.sh/); rekomenduj skille z 1K+ instalacji z zaufanych źródeł. Dodanie skilla do repo = akceptacja Dawida + wiersz w tej tabeli i w „Decyzjach”. Kandydaci na później: `PLAN.md` → „Skille kandydaci”.
- **handoff** — dokument z datą i wskaźnikami (spec, PR, SHA) zamiast kopii; bez sekretów i danych osobowych.

## Środowisko

- **Docelowa maszyna Dawida:** Windows + PowerShell 5.1, Node przez `fnm`, Windows Application Control blokuje natywne moduły `.node`. Aplikacja musi się na niej instalować (`npm ci`), testować i budować.
- **Budowniczy** może pracować na Windows albo Linuksie. Specyfikacje podają komendy jako skrypty npm i `git`, które działają tak samo w PowerShell 5.1, `cmd.exe` i bash. Gdy krok wymaga komendy systemowej, specyfikacja podaje wariant PowerShell i bash; w PowerShell 5.1 bez `&&` (separator `;`).
- **Zgodność z Windows sprawdza CI** (job `windows`: `npm ci`, brak plików `*.node`, testy, build). Budowniczy na Linuksie nie musi jej powtarzać ręcznie.
- Node.js w wersji z `.nvmrc`. Skrypty npm przenośne (bez `rm -rf`, `export`, `cp`; logika systemowa w `scripts/*.mjs`).
- Końce linii: LF (`.gitattributes`, `core.autocrlf false`). Na Windows pliki tekstowe tworzy edytor albo `Set-Content -Encoding utf8`; przekierowanie `>` w PowerShell 5.1 zapisuje UTF-16.
- Nowa zależność z natywnym binarium (`*.node`, np. `rolldown`, `lightningcss`, `@rollup/rollup-win32-*`) wymaga decyzji w `PLAN.md`; preferujemy wersje czysto JS / WASM.

## Zasady jakości

- **Najprostsze rozwiązanie spełniające `PLAN.md`.** Warstwę, abstrakcję albo zależność dodajemy, gdy zadanie jej wymaga.
- **Warstwy:** `ui → app → domain`, `app → storage`. Domena to czyste funkcje bez importów UI i storage; UI nie importuje `storage/`.
- **Jeden model danych** zgodnie z `PLAN.md`; nowe pole albo typ → najpierw wiersz w „Decyzjach”.
- **Przypadki brzegowe** z `PLAN.md` obsłużone jawnie i pokryte testami.
- **Dostępność i wygląd:** każdy widok czytelny od 360 px do desktopu, obsługa klawiaturą, widoczny fokus, kontrast tekstu ≥ 4.5:1.
- **Małe zmiany:** jedno zadanie = jeden PR z zielonym CI (`.github/workflows/ci.yml`: typecheck, lint, format, testy, build na Linuksie + instalacja, testy i build na Windows). Lokalnie przed PR: `npm run check`.
- **Bezpieczniki:** na `main` trafia kod tylko przez merge Dawida; agenci pracują na gałęziach i nie zatwierdzają PR w GitHubie. Dokumenty i pakiety bez sekretów i danych osobowych.
