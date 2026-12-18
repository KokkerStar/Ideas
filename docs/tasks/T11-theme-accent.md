# T11 — Motyw jasny/ciemny i kolor akcentu

## Status

approved (Dawid, 2026-12-18)

## Cel

W oknie „Ustawienia” (T10) jest sekcja „Wygląd”: wybór motywu (Systemowy / Jasny / Ciemny) i koloru akcentu (5 gotowych, sprawdzonych kontrastowo wariantów). Wybór działa od razu, zostaje po przeładowaniu i jest zastosowany przed pierwszym renderem aplikacji.

## Kontekst

- `PLAN.md` → „Model danych” (`AppSettings`), „Wygląd”, D15 (paleta jasna), D23 (w tym PR).
- Warstwy i wzorce: `IdeaRepository` + `createIdeaService` + `useIdeas` (T03, T04), składanie w `src/main.tsx` (D13). Okno: `SettingsPanel` (T10).
- Kroki, kolejność i testy: [`T11-theme-accent.plan.md`](T11-theme-accent.plan.md).
- Skille: `tdd` (`src/domain/`, `src/storage/`, `src/app/`), `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines` (przed PR).

## Kontrakty

### `src/domain/settings.ts` (nowy, eksport przez `src/domain/index.ts`)

```ts
export type ThemePreference = 'system' | 'light' | 'dark';
export type AccentName = 'granat' | 'zielen' | 'sliwka' | 'terakota' | 'grafit';
export type AppSettings = { theme: ThemePreference; accent: AccentName };

export const THEME_PREFERENCES: readonly ThemePreference[]; // w tej kolejności
export const ACCENT_NAMES: readonly AccentName[];           // w tej kolejności
export const DEFAULT_SETTINGS: AppSettings;                  // { theme: 'system', accent: 'granat' }

/** Zawsze poprawne ustawienia: każde nieznane/brakujące pole → wartość domyślna tego pola; nadmiarowe pola pomijane. */
export function parseSettings(value: unknown): AppSettings;
```

### `src/storage/settingsRepository.ts` (nowy, eksport przez `src/storage/index.ts`)

```ts
export const SETTINGS_STORAGE_KEY = 'ideas.settings.v1';
export interface SettingsRepository {
  /** Synchronicznie: wynik JSON.parse zapisu, null przy braku klucza albo nieczytelnym JSON. Nie rzuca. */
  load(): unknown;
  /** Synchronicznie; błąd setItem → StorageWriteError. */
  save(settings: AppSettings): void;
}
export function createLocalStorageSettingsRepository(storage: Storage): SettingsRepository;
export function createInMemorySettingsRepository(initial?: unknown): SettingsRepository;
```

Synchroniczny (inaczej niż `IdeaRepository`), bo motyw musi być znany przed pierwszym renderem. Zapis: `JSON.stringify({ theme, accent })`. Nieczytelny zapis nie jest nadpisywany, dopóki Dawid nie zmieni ustawienia.

### `src/app/settingsService.ts` (nowy, eksport przez `src/app/index.ts`)

```ts
export type SettingsService = {
  /** parseSettings(repo.load()) przy tworzeniu; potem bieżący stan w pamięci. Ta sama referencja do kolejnej zmiany. */
  get(): AppSettings;
  /** Stan w pamięci zmieniony i listenerzy powiadomieni zawsze; potem repo.save. Błąd zapisu → { ok: false } (ustawienie działa do zamknięcia strony). Brak zmiany → { ok: true } bez zapisu i powiadomienia. */
  update(patch: Partial<AppSettings>): { ok: true } | { ok: false };
  subscribe(listener: () => void): () => void;
};
export function createSettingsService(deps: { repo: SettingsRepository }): SettingsService;
```

### UI

- `src/ui/appearance.ts`: `applyAppearance(settings: AppSettings, root: HTMLElement): void` — `root.dataset.theme = 'light' | 'dark'` przy jawnym wyborze, usunięcie atrybutu przy `system`; `root.dataset.accent = settings.accent` zawsze.
- `src/ui/useSettings.ts`: `useSettings(service): AppSettings` przez `useSyncExternalStore(service.subscribe, service.get)`.
- `App` dostaje prop `settingsService` (D13); `useLayoutEffect` woła `applyAppearance(settings, document.documentElement)` przy każdej zmianie. `main.tsx` tworzy repo i serwis, woła `applyAppearance` raz **przed** `createRoot`.
- `src/ui/AppearancePanel.tsx` (pierwsza sekcja w `SettingsPanel`, nagłówek `h3` `Wygląd`):
  - `fieldset` `Motyw`: 3 natywne radio `Systemowy`, `Jasny`, `Ciemny` (strzałki zmieniają wybór natywnie); zmiana → `update({ theme })`.
  - `fieldset` `Kolor akcentu`: 5 natywnych radio z widoczną nazwą i kółkiem koloru (`aria-hidden`): `Granat`, `Zieleń`, `Śliwka`, `Terakota`, `Grafit`; zmiana → `update({ accent })`.
  - `{ ok: false }` → `<p role="alert">` `Nie udało się zapisać ustawień. Zmiana działa do zamknięcia strony.`

### CSS — `src/ui/App.css`

- Każdy kolor przez custom property w `:root`; poza blokami tokenów brak literałów `#…`/`rgb…` (dziś ok. 30, m.in. `#ffffff` na przyciskach i białe tła hover). Nowe tokeny m.in. `--on-accent`, `--surface-hover`, `--error-soft`, `--backdrop`, `--shadow-color`; `--accent-hover` = `color-mix(in srgb, var(--accent) 82%, black)` w jasnym, `… 82%, white` w ciemnym.
- Motyw ciemny: `:root[data-theme='dark']` oraz `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) { … } }` z tymi samymi wartościami; w ciemnym `color-scheme: dark`.
- Akcent: `:root[data-accent='…']` ustawia `--accent` i `--on-accent` dla jasnego i ciemnego (selektory łączone z motywem).
- `<meta name="theme-color">` w `index.html`: dwie wersje z `media="(prefers-color-scheme: light|dark)"` (`#E4E1DB` / `#1C1B19`). Przy jawnym wyborze `applyAppearance` ustawia obu `content` na tło wybranego motywu; przy `system` przywraca te wartości.

### Paleta (dokładnie; kontrast sprawdzony WCAG)

| Token | Jasny (D15) | Ciemny |
| ----- | ----------- | ------ |
| `--bg-board` | `#E4E1DB` | `#1C1B19` |
| `--bg-dialog` | `#ECE9E3` | `#262421` |
| `--text-primary` | `#2A2723` | `#ECE7DF` (13.98:1 na tle) |
| `--text-muted` | `#5B554D` | `#B3AB9F` (7.57:1 tło, 6.81:1 okno) |
| `--error` | `#A3261F` | `#F2948C` (≥ 6.9:1) |
| karty sand / rose / peach / lemon | bez zmian | `#3B3428` / `#40292D` / `#423024` / `#3A3720` |
| karty mint / sky / lavender / stone | bez zmian | `#243A2E` / `#22344A` / `#332C45` / `#33312D` |

Tekst główny na ciemnych kartach ≥ 9.7:1, pomocniczy ≥ 5.2:1.

| Akcent | Jasny `--accent` (`--on-accent: #FFFFFF`) | Ciemny `--accent` (`--on-accent: #1C1B19`) |
| ------ | ----------------------------------------- | ------------------------------------------ |
| granat (domyślny) | `#2E4F8F` | `#9DB8EE` |
| zielen | `#2B6449` | `#8FD0AE` |
| sliwka | `#6B3F7A` | `#D2AEE0` |
| terakota | `#96402A` | `#F0A88E` |
| grafit | `#3F4650` | `#C3CAD4` |

Każdy akcent: tekst na przycisku ≥ 6.2:1, akcent jako tekst/obrys na tle, oknie i każdej karcie ≥ 4.6:1 (jasny) i ≥ 6:1 (ciemny).

## Przypadki brzegowe

| Przypadek | Zachowanie |
| --------- | ---------- |
| Brak zapisu / nieczytelny JSON / nieznana wartość | domyślne pole po polu (np. `{ theme: 'dark', accent: 'róż' }` → ciemny + granat); zapis nietknięty do pierwszej zmiany |
| `Systemowy` i zmiana motywu systemu w trakcie | wygląd zmienia się od razu (CSS media), bez JS |
| Błąd zapisu (tryb prywatny, brak miejsca) | wygląd zmieniony, alert; po przeładowaniu poprzedni |
| Błąd odczytu pomysłów (alert T04) | motyw i akcent i tak zastosowane |
| Kopia zapasowa (eksport/import, kopiowanie JSON) | nie zawiera ustawień (D23); import ich nie zmienia |
| Ciemny motyw: archiwum, wylosowana karta, okna, tło okna, cień | czytelne; obrys wylosowanej karty i fokus w kolorze akcentu |
| 360 px | radio w sekcji „Wygląd” zawijają się; brak poziomego przewijania |

## Pliki

Utwórz: `src/domain/settings.ts`, `src/domain/settings.test.ts`, `src/storage/settingsRepository.ts`, `src/storage/settingsRepository.test.ts`, `src/app/settingsService.ts`, `src/app/settingsService.test.ts`, `src/ui/appearance.ts`, `src/ui/appearance.test.ts`, `src/ui/useSettings.ts`, `src/ui/AppearancePanel.tsx`, `src/ui/AppearancePanel.test.tsx`.

Zmień: `src/domain/index.ts`, `src/storage/index.ts`, `src/app/index.ts`, `src/main.tsx`, `src/ui/App.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/SettingsPanel.test.tsx`, `src/ui/messages.ts`, `src/ui/App.css`, `src/ui/App.test.tsx` i pozostałe `src/ui/*.test.tsx` renderujące `App` (tylko dodanie propa `settingsService`), `index.html`.

## Ograniczenia

- Bez nowych zależności i bez zmian modelu `Idea` i formatu `IdeasBackup`. UI nie importuje `storage/` (repo ustawień tworzy `main.tsx`).
- `public/manifest.webmanifest` bez zmian (`background_color` ekranu startowego PWA zostaje jasny).
- Zmiany istniejących testów: tylko dodanie `settingsService={createSettingsService({ repo: createInMemorySettingsRepository() })}` przy renderze `App`.
- Test ID: prefiks `T11-`.

## Kryteria akceptacji

Testy T11-* z planu (`T11-theme-accent.plan.md`) zielone. Oraz:

- [ ] `npm run check` → kod 0; CI zielone (oba joby).
- [ ] `grep -nE "#[0-9a-fA-F]{3,8}\b|rgba?\(" src/ui/App.css` — trafienia tylko w blokach tokenów (`:root…`).
- [ ] Ręcznie (`npm run build` ; `npm run preview`, Chrome/Edge): każdy z 3 motywów × 5 akcentów na tablicy i w otwartym oknie; po przeładowaniu wybór zachowany bez mignięcia przy `Systemowy`; emulacja `prefers-color-scheme: dark` w DevTools przełącza `Systemowy`. Zrzuty 360 i 1280 px (jasny granat, ciemny granat, ciemny terakota) w raporcie.
- [ ] Skill `web-design-guidelines` na `src/ui/`; uwagi poprawione albo opisane w raporcie.
- [ ] Diff tylko w plikach z sekcji „Pliki”.

## Review Focus

- Jawny `Ciemny` przy jasnym systemie: możliwe krótkie mignięcie jasnego tła przed uruchomieniem skryptu modułu. Akceptujemy (bez skryptu inline w `index.html`); jeśli na iPhonie przeszkadza, osobne zadanie.
- Pełne pokrycie tokenami: brak białych przycisków i jasnych hoverów w ciemnym motywie.
- Kontrast akcentu w obu motywach zgodny z tabelą; fokus widoczny na każdym tle.
