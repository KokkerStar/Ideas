# T08 — PWA i publikacja na GitHub Pages

## Status

done (PR #19, review Architekta 2026-12-15)

## Cel

Aplikacja jest dostępna pod `https://kokkerstar.github.io/Ideas/`, da się ją zainstalować na telefonie i komputerze (ikona, osobne okno) i otwiera się bez sieci po pierwszej wizycie. Każdy merge na `main` publikuje nową wersję automatycznie.

## Kontekst

- `PLAN.md` → „Zakres MVP” (poza MVP: PWA i hosting), D10 (dane zostają lokalne na każdym urządzeniu), D19 (w tym PR).
- Ikony są już w repo: `public/icons/` (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`), wygenerowane z `public/favicon.svg` przez Architekta (od D20: żarówka na żółtym tle). Budowniczy ich nie zmienia.
- CI: `.github/workflows/ci.yml` (wzór przypiętych akcji i Node z `.nvmrc`).
- Skille: `frontend-design` (meta i kolory motywu), `web-design-guidelines` (przed PR).

## Kontrakty

**Ścieżki.** `vite.config.ts`: `base: './'`. Wszystkie adresy w zbudowanym `dist/index.html`, w manifeście i w service workerze są względne (bez wiodącego `/`), więc ta sama paczka działa pod `/Ideas/`, w `vite preview` i lokalnie.

**`public/manifest.webmanifest`**:

```json
{
  "name": "Ideas — bank pomysłów",
  "short_name": "Ideas",
  "description": "Szybkie zapisywanie i przeglądanie pomysłów.",
  "lang": "pl",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#E4E1DB",
  "theme_color": "#E4E1DB",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

**`index.html`** w `<head>`: `<link rel="manifest" href="manifest.webmanifest">`, `<meta name="theme-color" content="#E4E1DB">`, `<meta name="description" content="Szybkie zapisywanie i przeglądanie pomysłów.">`, `<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">`, favicon jako `favicon.svg` (względnie).

**`public/sw.js`** (zwykły JavaScript, bez bibliotek):

- `const CACHE = 'ideas-v1'` (zmiana tylko przy zmianie logiki service workera).
- `install`: zapisuje w `CACHE` adresy: `./`, `./index.html`, `./manifest.webmanifest`, `./favicon.svg` i cztery ikony; `self.skipWaiting()`.
- `activate`: usuwa cache o innej nazwie niż `CACHE`; `self.clients.claim()`.
- `fetch`: obsługuje tylko `GET` z tego samego originu, resztę przepuszcza.
  - nawigacja (`request.mode === 'navigate'`) → **najpierw sieć**: udana odpowiedź trafia do cache jako `./index.html`; bez sieci → `./index.html` z cache.
  - ścieżka zawiera `/assets/` (pliki z hashem) → **najpierw cache**; brak w cache → sieć i zapis do cache.
  - pozostałe → najpierw sieć, bez sieci → cache.

**`src/main.tsx`** (jedyne miejsce rejestracji), tylko gdy `import.meta.env.PROD`:

- `'serviceWorker' in navigator` → po zdarzeniu `load`: `navigator.serviceWorker.register('./sw.js')`; błąd rejestracji ignorowany (aplikacja działa dalej).
- `navigator.storage?.persist?.()` — prośba o trwały zapis (mniejsze ryzyko wyczyszczenia danych przez przeglądarkę); wynik ignorowany.

**`.github/workflows/deploy.yml`**: `on: push` do `main` + `workflow_dispatch`; `permissions: contents: read, pages: write, id-token: write`; `concurrency: { group: pages, cancel-in-progress: false }`.

- Job `build` (ubuntu-latest): checkout i setup-node jak w `ci.yml`, `npm ci`, `npm run build`, `actions/configure-pages@45bfe0192ca1faeb007ade9deae92b16b8254a0d # v6.0.0`, `actions/upload-pages-artifact@fc324d3547104276b827a68afc52ff2a11cc49c9 # v5.0.0` z `path: dist`.
- Job `deploy`: `needs: build`, `environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }`, `actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346 # v5.0.1` (`id: deployment`).

## Pliki

- `vite.config.ts`, `index.html`, `src/main.tsx` — zmień
- `public/manifest.webmanifest`, `public/sw.js` — utwórz
- `src/pwa.test.ts` — utwórz (test manifestu, `index.html` i plików ikon)
- `.github/workflows/deploy.yml` — utwórz

## Ograniczenia

- Bez nowych zależności (bez `vite-plugin-pwa` i Workbox, D19).
- `public/icons/*`, `public/favicon.svg`, `ci.yml` i kod w `src/` poza `main.tsx` bez zmian.
- Service worker nie przechwytuje żądań do innych originów i nie cache'uje odpowiedzi z błędem (`!response.ok`).
- Dane zostają w `localStorage` przeglądarki (D10); żadnej synchronizacji.

## Kryteria akceptacji

Automatyczne:

- [ ] **T08-P1** `src/pwa.test.ts` (pliki czytane przez Vite, bez `node:fs`, bo `tsconfig.app.json` nie ma typów Node: `import manifestText from '../public/manifest.webmanifest?raw'`, `import indexHtml from '../index.html?raw'`, lista ikon z `Object.keys(import.meta.glob('../public/icons/*.png'))`): `public/manifest.webmanifest` to poprawny JSON z polami z kontraktu (`start_url` i `scope` = `./`, `display` = `standalone`); każda ikona z `icons` istnieje w `public/` i ma typ `image/png`; jest ikona `purpose: "maskable"`.
- [ ] **T08-P2** ten sam plik testów: `index.html` zawiera `rel="manifest"`, `rel="apple-touch-icon"`, `name="theme-color"` i nie zawiera `href="/` ani `src="/`.
- [ ] `npm run check` → kod 0; CI zielone (oba joby). `deploy.yml` przechodzi walidację GitHuba (workflow widoczny w zakładce Actions na gałęzi PR nie jest wymagany; uruchomi się po merge).

Ręcznie (`npm run build`, `npm run preview`, Chrome/Edge; opis i zrzuty w raporcie):

- [ ] `dist/index.html`: wszystkie `src`/`href` względne (zaczynają się od `./` albo nazwy pliku).
- [ ] DevTools → Application → Manifest: brak błędów; aplikacja oferuje instalację.
- [ ] DevTools → Application → Service workers: `sw.js` aktywny; po przełączeniu na Offline i przeładowaniu tablica się wyświetla z zapisanymi pomysłami.
- [ ] Skill `web-design-guidelines` na `index.html` (meta, kolory motywu); uwagi poprawione albo opisane w raporcie.

Po merge (sprawdza Architekt z Dawidem):

- [ ] Dawid włącza Pages: Settings → Pages → Source: **GitHub Actions**; job `deploy` zielony; `https://kokkerstar.github.io/Ideas/` działa, instaluje się na telefonie i działa offline.

## Review Focus

- Względne ścieżki: aplikacja pod `/Ideas/` nie może ładować zasobów z `/assets/` w korzeniu domeny.
- Nawigacja najpierw z sieci: po nowym wdrożeniu użytkownik online dostaje nową wersję bez czyszczenia cache.
- Service worker nie cache'uje odpowiedzi błędów ani żądań spoza originu.
- Rejestracja tylko w buildzie produkcyjnym (dev i testy bez service workera).
- Workflow publikacji z minimalnymi uprawnieniami i przypiętymi akcjami.
