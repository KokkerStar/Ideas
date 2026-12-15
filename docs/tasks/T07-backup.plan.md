# T07 — Eksport i import kopii JSON: plan wdrożenia

> **Dla Budowniczego:** zadania po kolei, odhaczając kroki. Przy sprzeczności wygrywa specyfikacja; rozbieżność opisz w raporcie („Odstępstwa”). `tdd` w zadaniach 1–3, `frontend-design` i `vercel-react-best-practices` w zadaniu 4, `web-design-guidelines` w zadaniu 5.

**Cel:** plik kopii JSON: eksport wszystkich pomysłów i import ze scaleniem po `id` (nowsze `updatedAt` wygrywa), z podglądem przed zapisem.

**Architektura:** format, walidacja i scalanie to czyste funkcje w `src/domain/backup.ts`. Storage dostaje `saveMany` (jeden zapis). Serwis łączy je w `exportBackup` / `previewImport` / `importBackup`. `BackupPanel` w UI obsługuje plik, podgląd i komunikaty.

**Spec:** [`T07-backup.md`](T07-backup.md)

## Global Constraints

- Teksty UI dokładnie z tabeli „Teksty UI” specyfikacji (dopisz je do `messages.ts`).
- UI importuje tylko `../app` i `../domain`.
- `App.test.tsx`, `IdeaCard.test.tsx`, `FilterBar.test.tsx` bez zmian i zielone po każdym zadaniu.
- Bez nowych zależności.

## Review Focus

1. **Import zapisuje połowę danych** (błąd przy N-tym `save`) → zadanie 2: `saveMany` czyta stan raz, scala w pamięci i robi jeden `setItem`; test T07-R2.
2. **Podgląd nieaktualny w chwili potwierdzenia** (użytkownik edytuje kartę między podglądem a „Importuj”) → zadanie 3: `importBackup` liczy `mergeIdeas` od nowa; test T07-S4.
3. **Ten sam plik nie otwiera się drugi raz** (`change` nie odpala przy tej samej wartości) → zadanie 4: `event.target.value = ''` po odczycie; test T07-U7.
4. **Nazwa pliku z datą UTC** (po 23:00 w Polsce zła data) → zadanie 1: `backupFileName` używa `getFullYear/getMonth/getDate`; test T07-D6.
5. **Wyciek obiektu URL** → zadanie 4: `revokeObjectURL` po `click()`; test T07-U2 sprawdza wywołanie.

---

### Zadanie 1: Domena kopii (TDD)

**Pliki:** `src/domain/backup.ts`, `src/domain/backup.test.ts`, `src/domain/index.ts`.

**Interfejsy:** produkuje wszystko z „Kontrakty → `src/domain/backup.ts`”. Konsumuje `isIdea`, `normalizeTags`, `IDEA_LIMITS`.

- [ ] **Krok 1:** testy T07-D1…D6. `npm test -- src/domain` → FAIL.
- [ ] **Krok 2:** implementacja według reguł specyfikacji. `parseBackup` kopiuje pomysły jawnie po polach (jak `cloneIdea` w storage), żeby odciąć dodatkowe pola (D4). `npm test -- src/domain` → PASS.

### Zadanie 2: `saveMany` w storage (TDD)

**Pliki:** `src/storage/ideaRepository.ts`, `src/storage/ideaRepository.contract.ts`, `src/storage/inMemoryIdeaRepository.ts`, `src/storage/localStorageIdeaRepository.ts`, `src/storage/localStorageIdeaRepository.test.ts`.

- [ ] **Krok 1:** T07-R1 w testach kontraktowych (obie implementacje), T07-R2 w `localStorageIdeaRepository.test.ts` (szpieg na `setItem` jak w testach T03). `npm test -- src/storage` → FAIL.
- [ ] **Krok 2:** `saveMany`: pusta lista → return; inaczej odczyt, zastąpienie/wstawienie po `id` (kopie), jeden zapis. `npm test -- src/storage` → PASS.

### Zadanie 3: Serwis (TDD)

**Pliki:** `src/app/ideaService.ts`, `src/app/ideaService.test.ts`, `src/app/index.ts`.

**Interfejsy:** produkuje `exportBackup`, `previewImport`, `importBackup`, `ImportCounts`, `ImportPreview`.

- [ ] **Krok 1:** testy T07-S1…S5 (repozytorium-szpieg jak w T05-S3). `npm test -- src/app` → FAIL.
- [ ] **Krok 2:** implementacja według kontraktu. `npm test -- src/app` → PASS.

### Zadanie 4: `BackupPanel`

**Pliki:** `src/ui/BackupPanel.tsx`, `src/ui/BackupPanel.test.tsx`, `src/ui/App.tsx`, `src/ui/App.css`, `src/ui/messages.ts`.

**Interfejsy:** `BackupPanel({ ideaService, ideaCount }: { ideaService: IdeaService; ideaCount: number })`.

- [ ] **Krok 1:** testy T07-U1…U9. Plik w teście: `new File([text], 'kopia.json', { type: 'application/json' })` + `user.upload(input, file)`; input znajdziesz przez `container.querySelector('input[type="file"]')`. `URL.createObjectURL`/`revokeObjectURL` przypisz jako `vi.fn()` w `beforeEach` i przywróć w `afterEach`; tekst `Blob` przez `await blob.text()`. Plik > 5 MB: `Object.defineProperty(file, 'size', { value: 5_000_001 })`. → FAIL.
- [ ] **Krok 2:** stan panelu: `'idle' | 'preview' | 'nothing'` + komunikat (`status` albo `alert`). Ukryty input (`className="visually-hidden"`, `tabIndex={-1}`), otwierany `inputRef.current.click()` z przycisku `Importuj kopię`. Blokada przycisków podczas operacji (jak `pending` w `IdeaCard`). `App`: `<BackupPanel>` pod sekcją tablicy, gdy `ideasState.state === 'ready'`. → PASS.
- [ ] **Krok 3:** styl sekcji spokojny, oddzielony linią jak pasek filtrów; przyciski drugorzędne (obrys), `Importuj` w podglądzie jako główny.

### Zadanie 5: Przegląd UI i raport

- [ ] **Krok 1:** `web-design-guidelines` na `src/ui/`; popraw albo opisz uwagi.
- [ ] **Krok 2:** ręcznie: eksport → wyczyszczenie `localStorage` → import tego pliku odtwarza tablicę (z archiwum). Zrzuty 360 i 1280 px (sekcja, podgląd, błąd).
- [ ] **Krok 3:** `npm run check` → kod 0; PR `t07-backup` z raportem wg szablonu.
