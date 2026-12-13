# T01 — Szkielet projektu i CI: plan wdrożenia

> **Dla Budowniczego:** realizuj zadania po kolei, odhaczając kroki (`- [ ]`). Plan uzupełnia specyfikację; przy sprzeczności wygrywa specyfikacja, a rozbieżność opisz w raporcie („Odstępstwa”). Skill `tdd` stosuj w zadaniu 4.

**Cel:** działający szkielet Vite 7 + React + TS strict z Vitest, ESLint, Prettier i CI na PR.

**Architektura:** puste warstwy `src/domain`, `src/storage`, `src/app`, `src/ui`; `src/main.tsx` montuje `App` z `src/ui/`. Konfiguracja Vitest w `vite.config.ts`, testy komponentów w `jsdom` włączanym per plik.

**Stack:** Node 26 (`fnm`), Vite 7.3 + `@rollup/wasm-node`, React 19, TypeScript ~6.0, Vitest 5, ESLint 10 + `typescript-eslint` 8, Prettier 3.

**Spec:** [`docs/tasks/T01-scaffold.md`](T01-scaffold.md)

## Global Constraints

- Komendy w PowerShell 5.1: jedna na linię albo `;`, bez `&&`.
- LF we wszystkich plikach tekstowych; pliki tworzy edytor albo `Set-Content -Encoding utf8` (nigdy `>`).
- Zależności runtime: tylko `react`, `react-dom`.
- `"overrides": { "rollup": "npm:@rollup/wasm-node@^4" }`; w `node_modules` zero plików `*.node`.
- `tsconfig`: `"strict": true`, `"noUncheckedIndexedAccess": true`.
- Zmieniasz tylko pliki z sekcji „Pliki” specyfikacji.

## Review Focus

1. **Natywne binaria wracają przez zależność przechodnią** (np. Vitest lub plugin ciągnie `rolldown`/`lightningcss`) → zadanie 2, krok 4: kontrola `*.node` i `package-lock.json`.
2. **CRLF w nowych plikach** (edytor na Windows) → zadanie 1, krok 2 i zadanie 6, krok 1: `git ls-files --eol`.
3. **`npm ci` w CI rozjeżdża się z lokalnym `npm install`** (lock wygenerowany bez override) → zadanie 2, krok 3: `npm ci` lokalnie po wygenerowaniu locka.
4. **Testy komponentów w środowisku `node`** (brak `document`) → zadanie 4: komentarz `// @vitest-environment jsdom` w `App.test.tsx`.
5. **Pozioma belka przewijania na telefonie** (stałe szerokości z szablonu) → zadanie 5, krok 3: sprawdzenie przy 360 px.

---

### Zadanie 1: Node i końce linii

**Pliki:** brak (konfiguracja lokalna).

- [ ] **Krok 1:** `fnm install 26`, potem `fnm use 26`. Oczekiwane: `node -v` → `v26.x.x`; `npm -v`, `npx -v` zwracają wersję. Zanotuj wyniki do raportu.
- [ ] **Krok 2:** `git switch main`; `git pull`; `git switch -c t01-scaffold`; `git config core.autocrlf false`. Oczekiwane: `git config core.autocrlf` → `false`.

### Zadanie 2: Szablon i zależności

**Pliki:**
- Utwórz: `.nvmrc`, `.gitignore`, `package.json`, `package-lock.json`, `index.html`

- [ ] **Krok 1:** Poza repo (np. w `$env:TEMP`): `npm create vite@7 ideas-tmp -- --template react-ts`. Skopiuj do repo: `index.html`, `package.json`, `tsconfig*.json`, `vite.config.ts`, `eslint.config.js`, `.gitignore`, `src/main.tsx`. Pozostałych plików szablonu (`src/App.*`, `src/index.css`, `src/assets/`, `public/`, `README.md`) nie kopiuj.
- [ ] **Krok 2:** `Set-Content -Encoding ascii .nvmrc '26'`. W `package.json`: `"name": "ideas"`, `"engines": { "node": ">=26" }`, `"overrides": { "rollup": "npm:@rollup/wasm-node@^4" }`, skrypty dokładnie jak w specyfikacji („Ograniczenia”). W `index.html`: `lang="pl"`, `<title>Ideas</title>`, `<meta name="viewport" content="width=device-width, initial-scale=1">` zostaje, link do favicony usunięty. `.gitignore` zawiera `node_modules`, `dist`, `*.local`.
- [ ] **Krok 3:** Dev-zależności: `npm install -D vite@^7.3 @vitejs/plugin-react@^5.2 vitest@^5 typescript@~6.0 jsdom @testing-library/react @testing-library/dom prettier`; pozostałe (`eslint`, `typescript-eslint`, `@eslint/js`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`, `@types/react`, `@types/react-dom`, `@types/node`) zostają z szablonu w aktualnych wersjach. Potem usuń `node_modules` (`Remove-Item -Recurse -Force node_modules`) i uruchom `npm ci`. Oczekiwane: `npm ci` bez błędów.
- [ ] **Krok 4:** `Get-ChildItem node_modules -Recurse -Filter *.node`. Oczekiwane: brak wyników. `Select-String -Path package-lock.json -Pattern 'rolldown|lightningcss|@rollup/rollup-'` → brak wyników. Jeśli coś się pojawi: zatrzymaj się i opisz w raporcie („Pytania / ryzyka”), co i która paczka to ciągnie.

### Zadanie 3: Konfiguracja TS, ESLint, Prettier, Vite

**Pliki:**
- Utwórz/zmień: `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `eslint.config.js`, `.prettierrc`, `vite.config.ts`

- [ ] **Krok 1:** W `tsconfig.app.json` i `tsconfig.node.json`: `"strict": true`, `"noUncheckedIndexedAccess": true` (reszta z szablonu).
- [ ] **Krok 2:** `.prettierrc`: `{ "semi": true, "singleQuote": true, "trailingComma": "all", "printWidth": 100, "endOfLine": "lf" }`.
- [ ] **Krok 3:** `eslint.config.js` z szablonu; `globalIgnores(['dist'])` zostaje. Oczekiwane: `npm run lint` → 0 błędów, 0 ostrzeżeń (na tym etapie może zgłaszać brak `src/ui/App` — wtedy wróć po zadaniu 4).
- [ ] **Krok 4:** `vite.config.ts`: `import { defineConfig } from 'vitest/config'`, `plugins: [react()]`, `test: { include: ['src/**/*.test.ts', 'src/**/*.test.tsx'] }`. Oczekiwane: `npm run typecheck` → 0 błędów (po zadaniu 4).

### Zadanie 4: Warstwy, App i testy (TDD)

**Pliki:**
- Utwórz: `src/domain/index.ts`, `src/storage/index.ts`, `src/app/index.ts`, `src/domain/smoke.test.ts`, `src/ui/App.test.tsx`, `src/ui/App.tsx`, `src/ui/App.css`
- Zmień: `src/main.tsx`

**Interfejsy:**
- Produkuje: domyślny eksport komponentu `App` (bez propsów) w `src/ui/App.tsx` (T04 zastąpi treść tablicą).

- [ ] **Krok 1:** `src/domain/index.ts`, `src/storage/index.ts`, `src/app/index.ts`: każdy zawiera tylko `export {};`.
- [ ] **Krok 2: test smoke** — `src/domain/smoke.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

describe('smoke', () => {
  it('runs vitest', () => {
    expect(1 + 1).toBe(2);
  });
});
```

- [ ] **Krok 3: test czerwony App** — `src/ui/App.test.tsx`:

```tsx
// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the app heading and welcome line', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Ideas' })).toBeDefined();
    expect(screen.getByText('Tu zamieszkają Twoje pomysły.')).toBeDefined();
  });
});
```

  Uruchom `npm test`. Oczekiwane: FAIL (brak modułu `./App`).
- [ ] **Krok 4:** `src/ui/App.tsx`: `<main className="app">` z `<h1>Ideas</h1>` i `<p>Tu zamieszkają Twoje pomysły.</p>`; importuje `./App.css`. `App.css`: `box-sizing: border-box` dla wszystkich elementów, `body { margin: 0; font-family: system-ui, sans-serif; }`, `.app { max-width: 64rem; margin: 0 auto; padding: 1.5rem 1rem; }`. `src/main.tsx` importuje `App` z `./ui/App` i nie importuje `index.css`.
- [ ] **Krok 5:** `npm test`. Oczekiwane: `Tests  2 passed (2)`.
- [ ] **Krok 6:** `npx prettier --write src`; potem `npm run format:check`, `npm run lint`, `npm run typecheck`. Oczekiwane: każda komenda bez błędów.
- [ ] **Krok 7:** Commit: `git add -A`; `git commit -m "Scaffold Vite React TS app with Vitest, ESLint and Prettier"`.

### Zadanie 5: Build i podgląd

**Pliki:** brak nowych.

- [ ] **Krok 1:** `npm run build`. Oczekiwane: powstaje `dist/index.html`, brak błędów.
- [ ] **Krok 2:** `npm run dev`, otwórz adres z konsoli. Oczekiwane: nagłówek „Ideas” i zdanie powitalne.
- [ ] **Krok 3:** W narzędziach deweloperskich szerokość 360 px. Oczekiwane: brak poziomego przewijania. Opisz wynik w raporcie.

### Zadanie 6: CI i PR

**Pliki:**
- Utwórz: `.github/workflows/ci.yml`

- [ ] **Krok 1:** `ci.yml`: `name: CI`; `on: pull_request: branches: ['main']`; `permissions: contents: read`; `concurrency: { group: ci-${{ github.head_ref }}, cancel-in-progress: true }`; job `checks` na `ubuntu-latest`: `actions/checkout` i `actions/setup-node` przypięte do SHA jak w Learnter `.github/workflows/ci.yml` (z komentarzem wersji), `node-version-file: '.nvmrc'`, `cache: 'npm'`, potem kroki `npm ci`, `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`. Oczekiwane: `git ls-files --eol` → każdy plik `i/lf`.
- [ ] **Krok 2:** Commit, `git push -u origin t01-scaffold`, PR do `main` z szablonu `.github/pull_request_template.md`.
- [ ] **Krok 3:** Oczekiwane: CI zielone. Uzupełnij raport (każde kryterium ze specyfikacji: ✅/❌ + dowód) i pakiet przekazania z SHA, na którym CI jest zielone.
