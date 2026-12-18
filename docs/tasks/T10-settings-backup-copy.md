# T10 — Okno „Ustawienia”: kopia zapasowa i kopiowanie danych

## Status

done (PR #25, review Architekta 2026-12-18)

## Cel

W nagłówku obok „Dodaj” i „Historia” jest przycisk z ikoną zębatki. Otwiera okno „Ustawienia” z dwiema sekcjami: „Kopia zapasowa” (eksport i import pliku JSON z T07, przeniesione spod tablicy) oraz „Kopiuj dane” (kopiowanie wszystkich pomysłów do schowka jako JSON albo Markdown). Główny ekran to tylko tablica.

## Kontekst

- `PLAN.md` → „Zakres MVP” pkt 5, „Przypadki brzegowe” (Import), D8, D18 (format i walidacja kopii), D21 (okna), D22 (w tym PR).
- Okno: `src/ui/Dialog.tsx` (T09). Kopia: `src/ui/BackupPanel.tsx`, `src/domain/backup.ts`, `IdeaService.exportBackup / previewImport / importBackup` (T07) — zachowanie bez zmian.
- T11 (motyw i akcent) dokłada w tym oknie sekcję „Wygląd” nad tymi dwiema.
- Skille: `tdd` (`src/domain/`), `frontend-design`, `vercel-react-best-practices`, `web-design-guidelines` (przed PR).

## Kroki

1. Domena: `ideasToMarkdown` + testy T10-M*. Gotowe, gdy `npm test -- src/domain` przechodzi.
2. `src/ui/clipboard.ts` + `CopyPanel` + testy T10-C*. Gotowe, gdy `npm test -- src/ui/CopyPanel` przechodzi.
3. `SettingsPanel` w `Dialog`, przycisk z zębatką w nagłówku, `BackupPanel` przeniesiony do okna; testy T10-S*; dostosowanie testów wg „Ograniczeń”.
4. CSS; ręczna kontrola 360/1280 px; `web-design-guidelines`; `npm run check`.

## Kontrakty

### `src/domain/markdown.ts` (nowy, eksport przez `src/domain/index.ts`)

```ts
/** Czytelny eksport tekstowy. Czysta funkcja; `date` tylko do nagłówka (data lokalna). */
export function ideasToMarkdown(ideas: readonly Idea[], date: Date): string;
```

Format (dokładnie; `\n` jako koniec linii, jedna pusta linia między blokami, na końcu jeden `\n`):

```markdown
# Ideas — pomysły (18.12.2026)

## Nowe (2)

### Tytuł pomysłu

Opis, z zachowanymi liniami.

Tagi: aplikacja, mobile

### Drugi pomysł

## Wykorzystane (1)

### …
```

- Sekcje w kolejności `Nowe`, `Wykorzystane`, `Archiwum`; sekcja bez pomysłów pominięta. Pusta lista → sam nagłówek `# Ideas — pomysły (DD.MM.RRRR)`.
- W sekcji kolejność jak na wejściu (repozytorium: `createdAt` malejąco).
- Pusty opis → bez akapitu opisu; brak tagów → bez linii `Tagi:`. Kolor, id i daty pomysłu nie trafiają do tekstu.
- Tekst pomysłów bez escapowania Markdown (to eksport do czytania, nie do ponownego importu).

### `src/ui/clipboard.ts` (nowy)

```ts
/** true po udanym navigator.clipboard.writeText(text); false, gdy API brak albo zapis odrzucony. Nigdy nie rzuca. */
export function copyText(text: string): Promise<boolean>;
```

### `src/ui/CopyPanel.tsx` (nowy)

```ts
type CopyPanelProps = { ideas: readonly Idea[] }; // wszystkie pomysły z useIdeas (także Historia)
```

- Sekcja z nagłówkiem `h3` `Kopiuj dane`, opis, przyciski `Kopiuj jako JSON` i `Kopiuj jako Markdown`; oba nieaktywne przy pustej liście i w trakcie kopiowania.
- Tekst liczony synchronicznie z `ideas` w obsłudze kliknięcia, a `copyText` wołane bez wcześniejszego `await` (Safari wymaga gestu użytkownika przy zapisie do schowka).
- JSON = `serializeBackup(createBackup(ideas, Date.now()))` — ten sam format co plik eksportu (wklejony do pliku `.json` daje się zaimportować). Markdown = `ideasToMarkdown(ideas, new Date())`.
- Sukces → `<p role="status">`: `Skopiowano <n> <pomysł|pomysły|pomysłów> jako JSON.` / `… jako Markdown.` (odmiana jak w istniejących komunikatach `messages.ts`).
- `copyText` → `false` → `<p role="alert">` `Nie udało się skopiować do schowka. Zaznaczyliśmy tekst poniżej — skopiuj go ręcznie (Ctrl+C albo „Kopiuj” w menu).` oraz `<textarea readOnly>` z etykietą `Tekst do skopiowania`, z całą treścią, z fokusem i zaznaczeniem (`select()`). Kolejne udane kopiowanie usuwa pole.

### `src/ui/SettingsPanel.tsx` (nowy)

```ts
type SettingsPanelProps = { ideaService: IdeaService; ideas: readonly Idea[] };
```

- Treść okna: `BackupPanel` (`ideaCount = ideas.length`), potem `CopyPanel`. (T11 doda sekcję „Wygląd” na początku.)

### `src/ui/App.tsx`

- `OpenPanel = 'add' | 'history' | 'settings' | null`. Pasek akcji: `Dodaj`, `Historia (<n>)`, przycisk ikonowy (zębatka, inline SVG `aria-hidden="true"`, `aria-label="Ustawienia"`, `aria-haspopup="dialog"`, `title="Ustawienia"`, min. 2.5 × 2.5 rem) — ostatni w pasku.
- Okno: `<Dialog title="Ustawienia" …>` z `SettingsPanel`; fokus po otwarciu na „Zamknij” (jak Historia).
- `BackupPanel` znika spod tablicy. Przy pustej aplikacji import jest dostępny przez „Ustawienia”.
- Przy błędzie odczytu storage pasek akcji (wraz z zębatką) się nie pokazuje — jak w T09.

### `src/ui/BackupPanel.tsx`

- Nagłówek sekcji `h3` zamiast `h2` (okno ma `h2`). Logika, teksty i fokus bez zmian.

### Teksty UI (dokładnie tak)

| Miejsce | Tekst |
| ------- | ----- |
| przycisk nagłówka (`aria-label`, `title`) | `Ustawienia` |
| nagłówek okna | `Ustawienia` |
| sekcja | `Kopiuj dane` |
| opis sekcji | `Wszystkie pomysły (także z Historii) do wklejenia w notatkach, mailu albo innym urządzeniu.` |
| przyciski | `Kopiuj jako JSON`, `Kopiuj jako Markdown` |
| sukces | `Skopiowano <n> <odmiana> jako JSON.` / `Skopiowano <n> <odmiana> jako Markdown.` |
| brak schowka / odmowa | `Nie udało się skopiować do schowka. Zaznaczyliśmy tekst poniżej — skopiuj go ręcznie (Ctrl+C albo „Kopiuj” w menu).` |
| etykieta pola | `Tekst do skopiowania` |

## Przypadki brzegowe

| Przypadek | Zachowanie |
| --------- | ---------- |
| Brak `navigator.clipboard` (http, stara przeglądarka) albo odmowa uprawnień | alert + zaznaczone pole tylko do odczytu; dane nietknięte |
| 0 pomysłów | oba przyciski kopiowania i „Eksportuj kopię” nieaktywne; „Importuj kopię” aktywny |
| Szybkie podwójne kliknięcie | jedno kopiowanie (przyciski nieaktywne w trakcie) |
| Błędny plik importu | jak T07: alert, nic nie zapisane, okno otwarte |
| Udany import z `used`/`archived` | licznik „Historia (n)” i tablica aktualne bez przeładowania, okno zostaje otwarte ze statusem |
| Escape / tło / ✕ w trakcie podglądu importu | okno zamknięte; podgląd zostaje do ponownego otwarcia (dzieci zamontowane, T09); import tylko po „Importuj” |
| Długi tekst w polu ręcznego kopiowania | pole przewija się w pionie, bez poziomego przewijania okna przy 360 px |
| 360 px | pasek „Dodaj”, „Historia (n)”, zębatka mieści się albo zawija; brak poziomego przewijania z zamkniętym i otwartym oknem |

## Pliki

Utwórz: `src/domain/markdown.ts`, `src/domain/markdown.test.ts`, `src/ui/clipboard.ts`, `src/ui/CopyPanel.tsx`, `src/ui/CopyPanel.test.tsx`, `src/ui/SettingsPanel.tsx`, `src/ui/SettingsPanel.test.tsx`.

Zmień: `src/domain/index.ts`, `src/ui/App.tsx`, `src/ui/BackupPanel.tsx`, `src/ui/messages.ts`, `src/ui/App.css`, `src/ui/App.test.tsx`, `src/ui/BackupPanel.test.tsx`.

## Ograniczenia

- Bez nowych zależności. `src/app/`, `src/storage/`, model danych i format kopii (`IdeasBackup` v1) bez zmian; UI nie importuje `storage/`.
- Zmiany istniejących testów tylko w dojściu do widoku: przed akcjami kopii zapasowej w `App.test.tsx` — klik `Ustawienia`; w `BackupPanel.test.tsx` — poziom nagłówka `h3`. Asercje o danych bez zmian.
- W testach schowek przez `userEvent.setup()` (stub `navigator.clipboard`); brak API: `Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })` po `setup()`; odmowa: `vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'))`.
- Test ID: prefiks `T10-`.

## Kryteria akceptacji

| ID | Plik testu | Przypadek | Oczekiwany wynik |
| -- | ---------- | --------- | ---------------- |
| T10-M1 | `markdown.test.ts` | 1 `new` z opisem i tagami, 1 `used` bez opisu i tagów, data 2026-12-18 | tekst dokładnie wg formatu z „Kontraktów”; brak sekcji `Archiwum` |
| T10-M2 | `markdown.test.ts` | pusta lista | `# Ideas — pomysły (18.12.2026)\n` |
| T10-M3 | `markdown.test.ts` | opis wieloliniowy, tytuł z `#` i `*` | linie opisu zachowane; tytuł bez escapowania |
| T10-C1 | `CopyPanel.test.tsx` | 2 pomysły → `Kopiuj jako JSON` | `parseBackup(schowek).backup.ideas` równe wejściu; `parseBackup(schowek).ok === true`; status `Skopiowano 2 pomysły jako JSON.` |
| T10-C2 | `CopyPanel.test.tsx` | `Kopiuj jako Markdown` | schowek zaczyna się od `# Ideas — pomysły (`; status `… jako Markdown.` |
| T10-C3 | `CopyPanel.test.tsx` | brak `navigator.clipboard` | alert; `textbox` „Tekst do skopiowania” z całą treścią, `readOnly`, z fokusem |
| T10-C4 | `CopyPanel.test.tsx` | `writeText` odrzuca, potem kolejne kopiowanie się udaje | najpierw alert + pole; potem status i brak pola |
| T10-C5 | `CopyPanel.test.tsx` | `ideas = []` | oba przyciski `disabled` |
| T10-S1 | `SettingsPanel.test.tsx` | start App z danymi | przycisk `Ustawienia` w pasku po „Historia”; brak sekcji „Kopia zapasowa” poza oknem |
| T10-S2 | `SettingsPanel.test.tsx` | `Ustawienia` → okno | `dialog` „Ustawienia”, fokus na „Zamknij”, sekcje „Kopia zapasowa” i „Kopiuj dane” (`h3`) |
| T10-S3 | `SettingsPanel.test.tsx` | import błędnego pliku w oknie | alert T07, `repo.saveMany` niewywołane, okno otwarte |
| T10-S4 | `SettingsPanel.test.tsx` | udany import 1 `archived` w oknie → zamknij | „Historia (n+1)”, tablica bez zmian |
| T10-S5 | `SettingsPanel.test.tsx` | Escape (`dialog.close()`) | okno zamknięte, fokus na `Ustawienia` |

Oraz:

- [ ] Istniejące testy zielone po zmianach dozwolonych w „Ograniczeniach”; `npm run check` → kod 0; CI zielone (oba joby).
- [ ] Ręcznie (`npm run build` ; `npm run preview`, Chrome/Edge): eksport pobiera plik, import z podglądem i potwierdzeniem w oknie, kopiowanie wkleja się w Notatniku; przy 360 px i 1280 px `scrollWidth <= clientWidth` z zamkniętym i otwartym oknem. Zrzuty w raporcie.
- [ ] Skill `web-design-guidelines` na `src/ui/`; uwagi poprawione albo opisane w raporcie.
- [ ] Diff tylko w plikach z sekcji „Pliki”.

## Review Focus

- Import nadal „wszystko albo nic” i dopiero po „Importuj” — przeniesienie do okna nie zmienia logiki T07.
- Schowek na iPhonie: `writeText` wołane synchronicznie w obsłudze kliknięcia (bez `await` przed nim); fallback z zaznaczonym polem działa. Architekt sprawdza kod i prosi Dawida o test na telefonie.
- Zębatka: dostępna nazwa, widoczny fokus, cel dotyku ≥ 40 px, ikona czytelna przy 360 px.
