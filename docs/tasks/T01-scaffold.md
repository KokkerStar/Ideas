# T01 — Szkielet projektu i CI

## Status

done (PR #2, review Architekta 2026-12-13)

## Cel

Repo zawiera działający szkielet aplikacji web (Vite 7 + React + TypeScript strict) z Vitest, ESLint i Prettier, pustymi warstwami `domain/ storage/ app/ ui/` oraz CI, które na każdym PR do `main` uruchamia typecheck, lint, format, testy i build.

## Kontekst

- Stack, wersje i struktura katalogów: `PLAN.md` → „Stack”, „Architektura”, decyzja D4.
- Środowisko i zasady: `AGENTS.md` → „Środowisko Budowniczego”, „Zasady jakości”.
- Wzorzec sprawdzonej konfiguracji (te same wersje i obejście `.node`): repo [KokkerStar/Learnter](https://github.com/KokkerStar/Learnter) — `package.json` (`overrides`), `vite.config.ts`, `eslint.config.js`, `.prettierrc`, `.github/workflows/ci.yml` (job `checks`). Kopiuj tylko to, co wymienia ta specyfikacja (bez PWA, granic warstw, zakresu plików, macierzy stref).
- Komendy poniżej są w składni PowerShell 5.1.

## Kroki

Szczegóły kroków, komendy i treść testów: [`T01-scaffold.plan.md`](T01-scaffold.plan.md).

1. **Node.** W nowym oknie PowerShell w katalogu repo: `fnm install 26`, potem `fnm use 26`. Gotowe, gdy `node -v` → `v26.x.x`, a `npm -v` i `npx -v` zwracają numer wersji. (Brak `fnm`: instalacja jak w Learnter `docs/tasks/T01-scaffold.md`, krok 0.)
2. **Końce linii przed pierwszym plikiem.** `git config core.autocrlf false` (`.gitattributes` jest już w repo). Gotowe, gdy `git config core.autocrlf` → `false`.
3. **Szablon.** Poza repo: `npm create vite@7 ideas-tmp -- --template react-ts`; przenieś pliki do repo i dostosuj wg „Pliki” i „Ograniczenia”. Gotowe, gdy `npm install` przechodzi, a w `node_modules` nie ma plików `*.node` (`Get-ChildItem node_modules -Recurse -Filter *.node` → brak wyników).
4. **Checki lokalne.** Gotowe, gdy wszystkie komendy z „Kryteriów akceptacji” dają oczekiwany wynik.
5. **CI.** Wypchnij gałąź `t01-scaffold`, otwórz PR z szablonu. Gotowe, gdy CI jest zielone na SHA z raportu.

## Pliki

Utwórz:

- `.nvmrc` — zawartość `26`
- `.gitignore` — m.in. `node_modules/`, `dist/`, `*.local`
- `.prettierrc` — jak w Learnter (`"endOfLine": "lf"`, `singleQuote`, `printWidth: 100`)
- `package.json`, `package-lock.json`
- `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`
- `vite.config.ts` — konfiguracja Vitest w tym pliku (`defineConfig` z `vitest/config`)
- `eslint.config.js`
- `index.html` — `lang="pl"`, `<title>Ideas</title>`, `<meta name="viewport" content="width=device-width, initial-scale=1">`
- `src/main.tsx`
- `src/ui/App.tsx`, `src/ui/App.css`
- `src/domain/index.ts`, `src/storage/index.ts`, `src/app/index.ts` — puste moduły (`export {};`)
- `src/domain/smoke.test.ts` — jeden test potwierdzający, że Vitest działa
- `src/ui/App.test.tsx` — test w `jsdom` (`// @vitest-environment jsdom`): `App` renderuje nagłówek „Ideas”
- `.github/workflows/ci.yml`

Pozostałe pliki repo (`.gitattributes`, `AGENTS.md`, `CLAUDE.md`, `PLAN.md`, `.claude/`, `docs/`, `.github/pull_request_template.md`) zostają bez zmian.

## Ograniczenia

- Wersje: `vite` `^7`, `typescript` `~6.0`, `vitest` aktualne stabilne zgodne z Vite 7, `@vitejs/plugin-react` zgodne z Vite 7; w `package.json` `"overrides": { "rollup": "npm:@rollup/wasm-node@^4" }` i `"engines": { "node": ">=26" }`.
- Zależności runtime: tylko `react`, `react-dom`. Dev: tylko to, czego wymagają skrypty i testy z tej specyfikacji (Vite, TS, Vitest, ESLint + `typescript-eslint` + pluginy React z szablonu, Prettier, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@types/*`). Bez plików `*.node` w `node_modules`.
- `tsconfig`: `"strict": true`, `"noUncheckedIndexedAccess": true`.
- `App.tsx` renderuje `<main>` z nagłówkiem `<h1>Ideas</h1>` i jednym zdaniem „Tu zamieszkają Twoje pomysły.”; demo licznika, logotypy, `src/assets/` i style szablonu usunięte. `App.css`: tylko reset odstępów, systemowy font, wyśrodkowanie treści.
- Skrypty w `package.json`: `dev` (`vite`), `build` (`tsc -b && vite build`), `preview`, `test` (`vitest run`), `lint` (`eslint . --max-warnings 0`), `typecheck` (`tsc -b`), `format:check` (`prettier --check src`). Skrypty przenośne (działają w `cmd.exe` i `bash`).
- CI: wyzwalacz `pull_request` do `main`; `permissions: contents: read`; jeden job na `ubuntu-latest`: checkout → setup-node (`node-version-file: .nvmrc`, `cache: npm`) → `npm ci` → `typecheck` → `lint` → `format:check` → `test` → `build`. Akcje przypięte do SHA z komentarzem wersji, jak w Learnter.

## Kryteria akceptacji

- [ ] `node -v` → `v26.x.x`; `npm -v`, `npx -v` zwracają wersję (wynik w raporcie).
- [ ] `git ls-files --eol` → każdy plik tekstowy ma `i/lf`.
- [ ] `npm ci` kończy się bez błędów; `Get-ChildItem node_modules -Recurse -Filter *.node` → brak wyników.
- [ ] `npm run typecheck` → 0 błędów.
- [ ] `npm run lint` → 0 błędów i 0 ostrzeżeń.
- [ ] `npm run format:check` → „All matched files use Prettier code style!”.
- [ ] `npm test` → 2 testy, oba zielone.
- [ ] `npm run build` → katalog `dist/` bez błędów.
- [ ] `npm run dev` → strona pokazuje „Ideas” i zdanie powitalne; przy szerokości 360 px brak poziomego przewijania (zrzut albo opis w raporcie).
- [ ] Istnieją `src/domain`, `src/storage`, `src/app`, `src/ui`.
- [ ] CI zielone na SHA z raportu; PR zawiera raport w formacie z `AGENTS.md`.

## Review Focus

- `package-lock.json` bez `rolldown`, `lightningcss` i `@rollup/rollup-*` z binariami natywnymi.
- Brak pozostałości szablonu (assety, licznik, `index.css` z motywem Vite).
- `ci.yml`: minimalne uprawnienia, akcje przypięte do SHA.
