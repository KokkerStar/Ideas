# T11 — Motyw i akcent: plan wdrożenia

**Cel:** sekcja „Wygląd” w „Ustawieniach” z motywem i akcentem, zapisana lokalnie i zastosowana przed renderem.
**Architektura:** `domain/settings` (typy + `parseSettings`) → `storage/settingsRepository` (synchroniczny localStorage) → `app/settingsService` (stan + subskrypcja) → `ui` (`useSettings`, `applyAppearance`, `AppearancePanel`); kolory wyłącznie w tokenach CSS.
**Spec:** [`T11-theme-accent.md`](T11-theme-accent.md) — kontrakty, paleta, teksty, przypadki brzegowe.

## Globalne ograniczenia

- Bez nowych zależności; `Idea` i `IdeasBackup` bez zmian; UI nie importuje `storage/`.
- Wartości palety i teksty dokładnie jak w specyfikacji.

## Review Focus

1. Zapis z nieznanym akcentem i poprawnym motywem → zachowany motyw (pokrywa T11-P2).
2. Błąd zapisu nie cofa wyglądu w bieżącej sesji (T11-V3, T11-U3).
3. `get()` zwraca stabilną referencję — inaczej `useSyncExternalStore` zapętla render (T11-V4).
4. `Systemowy` usuwa `data-theme` (inaczej CSS media nie działa) (T11-X1).
5. Biały literał w CSS w ciemnym motywie (kryterium `grep`).

---

### Zadanie 1: domena `settings`

**Pliki:** `src/domain/settings.ts`, `src/domain/settings.test.ts`, `src/domain/index.ts`.

- [ ] Testy czerwone:
  - `T11-P1` `parseSettings(null)`, `parseSettings('x')`, `parseSettings([])` → `DEFAULT_SETTINGS`.
  - `T11-P2` `parseSettings({ theme: 'dark', accent: 'róż' })` → `{ theme: 'dark', accent: 'granat' }`; `{ accent: 'sliwka' }` → `{ theme: 'system', accent: 'sliwka' }`.
  - `T11-P3` nadmiarowe pola pominięte: wynik ma dokładnie klucze `theme`, `accent`.
  - `T11-P4` `THEME_PREFERENCES` = `['system','light','dark']`, `ACCENT_NAMES` = `['granat','zielen','sliwka','terakota','grafit']`.
- [ ] Implementacja → `npm test -- src/domain` zielone.

### Zadanie 2: `SettingsRepository`

**Pliki:** `src/storage/settingsRepository.ts`, `src/storage/settingsRepository.test.ts`, `src/storage/index.ts`.

- [ ] Testy (`// @vitest-environment jsdom` dla wariantu localStorage; obie implementacje tym samym zestawem gdzie się da):
  - `T11-R1` pusty storage → `load()` = `null`.
  - `T11-R2` `save({ theme: 'dark', accent: 'zielen' })` → `getItem('ideas.settings.v1')` = `'{"theme":"dark","accent":"zielen"}'`; `load()` zwraca ten obiekt.
  - `T11-R3` `setItem(key, '{oops')` → `load()` = `null`, `getItem` nadal `'{oops'`.
  - `T11-R4` `setItem` rzuca → `save` rzuca `StorageWriteError`.
- [ ] `npm test -- src/storage` zielone.

### Zadanie 3: `SettingsService`

**Pliki:** `src/app/settingsService.ts`, `src/app/settingsService.test.ts`, `src/app/index.ts`.

- [ ] Testy (repo in-memory, dla błędu zapisu repo z `save` rzucającym):
  - `T11-V1` `get()` = `parseSettings(initial)`.
  - `T11-V2` `update({ theme: 'dark' })` → `{ ok: true }`, `get().theme === 'dark'`, listener raz, repo zapisane.
  - `T11-V3` `save` rzuca → `{ ok: false }`, `get().theme === 'dark'`, listener raz.
  - `T11-V4` `get()` dwa razy bez zmiany → ta sama referencja; `update` z tą samą wartością → `{ ok: true }`, bez zapisu i powiadomienia.
- [ ] `npm test -- src/app` zielone.

### Zadanie 4: zastosowanie wyglądu i składanie

**Pliki:** `src/ui/appearance.ts`, `src/ui/appearance.test.ts`, `src/ui/useSettings.ts`, `src/main.tsx`, `src/ui/App.tsx`, `index.html`, testy renderujące `App` (prop).

- [ ] Testy `appearance.test.ts` (jsdom):
  - `T11-X1` `system` → brak `data-theme`; `light`/`dark` → `data-theme` ustawione; `data-accent` zawsze.
  - `T11-X2` jawny `dark` → obie `meta[name="theme-color"]` mają `content="#1C1B19"`; potem `system` → `#E4E1DB` i `#1C1B19` wg `media`.
- [ ] `App` z propem `settingsService`; `useLayoutEffect` → `applyAppearance`; `main.tsx` woła `applyAppearance` przed `createRoot`. Istniejące testy zielone po dodaniu propa.

### Zadanie 5: `AppearancePanel` + tokeny CSS

**Pliki:** `src/ui/AppearancePanel.tsx`, `src/ui/AppearancePanel.test.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/SettingsPanel.test.tsx`, `src/ui/messages.ts`, `src/ui/App.css`.

- [ ] Testy (App z in-memory repo):
  - `T11-U1` „Ustawienia” → sekcja `Wygląd` pierwsza; radio `Systemowy` i `Granat` zaznaczone domyślnie.
  - `T11-U2` klik `Ciemny` → `document.documentElement.dataset.theme === 'dark'`; klik `Terakota` → `dataset.accent === 'terakota'`; repo zapisane.
  - `T11-U3` `save` rzuca → alert `Nie udało się zapisać ustawień. Zmiana działa do zamknięcia strony.`, `dataset.theme` zmienione.
  - `T11-U4` render z repo `{ theme: 'light', accent: 'grafit' }` → `Jasny` i `Grafit` zaznaczone.
  - `T11-U5` eksport/kopiowanie JSON po zmianie motywu → tekst bez klucza `theme`/`accent`.
- [ ] Tokeny: zamiana literałów w `App.css` na custom properties; bloki ciemne i akcenty wg tabeli spec. Kryterium `grep` ze specyfikacji.
- [ ] Ręczna kontrola 3 × 5 w `npm run preview`, zrzuty; `web-design-guidelines`; `npm run check` → 0.
