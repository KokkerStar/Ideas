# T01b — CI na Windows i `npm run check`

## Status

approved (wybór narzędzi delegowany przez Dawida, 2026-12-13)

## Cel

Każdy PR sprawdza automatycznie, że aplikacja instaluje się, testuje i buduje na Windows bez natywnych modułów `.node`, a Budowniczy uruchamia wszystkie checki lokalne jedną komendą `npm run check` na dowolnym systemie.

## Kontekst

- `AGENTS.md` → „Środowisko”, „Zasady jakości”; `PLAN.md` → decyzje D11, D12.
- Obecne CI: `.github/workflows/ci.yml` (job `checks` z T01).

## Pliki

Zmień:

- `package.json` — nowy skrypt `check`
- `.github/workflows/ci.yml` — nowy job `windows`

## Ograniczenia

- `check`: `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` (operator `&&` działa w `cmd.exe` i `sh`, którymi npm uruchamia skrypty).
- Job `checks` bez zmian.
- Job `windows`: `runs-on: windows-latest`; te same akcje i SHA co w `checks` (`checkout`, `setup-node` z `node-version-file: '.nvmrc'`, `cache: 'npm'`); kroki: `npm ci` → krok „No native modules” w `shell: pwsh`, który wypisuje ścieżki plików `*.node` z `node_modules` i kończy się kodem 1, gdy jakiś istnieje → `npm test` → `npm run build`.
- Bez nowych zależności.

## Kryteria akceptacji

- [ ] `npm run check` lokalnie → kończy się kodem 0 i uruchamia kolejno typecheck, lint, format, testy (2/2) i build.
- [ ] CI na PR ma dwa zielone joby: `checks` i `windows`.
- [ ] Log joba `windows`: krok „No native modules” zielony, bez wypisanych ścieżek.
- [ ] Kontrola negatywna (opis w raporcie): krok „No native modules” uruchomiony lokalnie w PowerShell (albo odpowiednik bash) na katalogu z podrzuconym plikiem `x.node` kończy się kodem 1.
- [ ] Diff zawiera tylko pliki z sekcji „Pliki”.
