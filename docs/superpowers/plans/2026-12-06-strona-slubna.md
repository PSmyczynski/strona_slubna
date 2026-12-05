# Strona ślubna Natalii i Piotra — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Statyczna strona-zaproszenie z animowaną kopertą, RSVP z linku osobistego/QR i galerią zdjęć gości, z zapleczem w arkuszu Google.

**Architecture:** Front-end Vite + TypeScript (bez frameworka) czyta treści z `src/config/wedding.json` (wbudowane przy buildzie) i rozmawia z jednym Web App w Google Apps Script (`apps-script/`), który czyta/zapisuje arkusz „Zaproszenia/Odpowiedzi” i folder zdjęć na Dysku. Czysta logika (parsowanie URL, widoczność sekcji, model formularza, logika arkusza) jest w osobnych modułach testowanych Vitestem; kod Apps Script dzieli się na `Logic.js` (czysty, testowany w Node) i `Code.js` (I/O arkusza/Dysku).

**Tech Stack:** Node 26 LTS, Vite 6, TypeScript 5 (strict), Vitest + jsdom, GSAP 3 (animacja koperty), Google Apps Script (V8), pakiet `qrcode` (skrypt generujący QR offline).

**Spec:** `docs/superpowers/specs/2026-12-06-strona-slubna-design.md`

## Global Constraints

- Język interfejsu: polski. Wszystkie teksty dla gości w `wedding.json` lub w stałych `src/copy.ts` — nie rozsiane po komponentach.
- Data ślubu: `2028-08-18`. Para: Natalia Paluch i Piotr Smyczyński; inicjały na pieczęci: `N & P`.
- Sala: Sarah, Kuklice, współrzędne `50.9558957, 16.9459974`.
- Link osobisty: `/?z=<KOD>`; link wydarzeniowy (galeria ze stołów): `/?g=<KOD_WYDARZENIA>`; kod zaproszenia: 7 znaków z alfabetu `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`.
- Strona ogólna (`/`): bez RSVP, bez galerii, bez wyszukiwania gości. Komunikat w miejscu RSVP (dokładnie): „Potwierdź obecność, skanując kod QR z zaproszenia lub otwierając link, który od nas dostałeś”.
- Nieznany kod: strona ogólna + komunikat (dokładnie): „Nie znaleźliśmy zaproszenia — sprawdź link lub skontaktuj się z nami”.
- Backend nigdy nie zwraca danych więcej niż jednego zaproszenia; lista gości nie trafia do przeglądarki.
- Nie zbieramy: dzieci, diet, alergii.
- Wygląd: klimat wnętrza sali (cegła/terakota, stare złoto, głęboki brąz, kremowy papier, blask świec, łuki). Zakaz czcionek Marcellus i DM Sans. Mobile-first (projekt od 360 px szerokości).
- `prefers-reduced-motion: reduce` → koperta tylko przenikanie.
- Koszt: zero poza domeną. Żadnych płatnych usług.
- Zdjęcia: zmniejszane w przeglądarce do max 2000 px dłuższego boku, JPEG jakość 0.85.

## Review Focus

1. **Link otwarty w przeglądarce wbudowanej Messengera/Instagrama lub w starszym Safari na iOS (15+)** — koperta, formularz i wysyłka zdjęć muszą działać; brak API nowszych niż obsługiwane przez Safari 15 (bez `structuredClone` w ścieżce krytycznej itp.). Test: Task 5 sprawdza, że koperta da się otworzyć i przejść dalej nawet, gdy GSAP rzuci wyjątkiem (fallback na przenikanie).
2. **Kod w URL zniekształcony przy kopiowaniu** (`?z=k7m2pqx`, `?z=K7M2PQX.`, `?z=K7M2PQX%20`) — ma zostać rozpoznany. Test w Task 3.
3. **Podwójne kliknięcie „Wyślij” / słaby zasięg** — jedna wysyłka naraz, przycisk zablokowany, przy błędzie sieci komunikat „Nie udało się wysłać — spróbuj ponownie” i zachowane odpowiedzi w formularzu. Test w Task 7.
4. **Apps Script nie odpowiada** — strona osobista nadal pokazuje informacje (z configu) i kopertę ogólną; zamiast formularza komunikat „Nie możemy teraz wczytać zaproszenia — spróbuj za chwilę”. Test w Task 6.
5. **Para wpisuje w arkuszu `tak`, ` TAK `, `Tak`, `x` lub zostawia puste w kolumnach +1/Autobus/Nocleg** — `tak/TAK/x/1/true` (bez względu na wielkość liter i spacje) = TAK, wszystko inne = NIE. Test w Task 8.

---

### Task 0: Przygotowanie środowiska (wymaga zgody użytkownika)

Na maszynie brak Node.js. **Przed instalacją zapytaj użytkownika.**

- [x] **Step 1:** Zgoda uzyskana, Node.js LTS zainstalowany przez winget.
- [x] **Step 2:** `node -v` → `v26.14.0`, `npm -v` → `11.21.3`. (W nowych powłokach PATH może wymagać odświeżenia: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.)

---

### Task 1: Makieta wariantu „ciemny wieczorny przy świecach” (checkpoint z parą)

Para wybrała kierunek: **ciemny wieczorny** — tło głębokiego brązu, blask świec, koperta podświetlona ciepłym światłem; cegła/terakota i stare złoto jako akcenty, kremowy papier tylko na kopercie i karcie zaproszenia.

**Files:**
- Create: `design/mockups/wieczorny-1.html`, `design/mockups/wieczorny-2.html`, `design/mockups/README.md`

Dwie odsłony tego samego kierunku, różniące się parą czcionek (szeryf + bezszeryf + odręczna) i detalami (np. kształt pieczęci, ornament, rodzaj poświaty). Każdy plik samodzielny (CSS/JS inline, Google Fonts), pokazuje w widoku 390 px: kopertę w wersji osobistej („Kochani Anna i Tomek”) z działającą animacją otwarcia oraz pierwszy ekran strony informacyjnej + sekcję Ceremonia. Pary czcionek wypisane w README. Użyj skilla `frontend-design:frontend-design`.

- [ ] **Step 1:** Zbuduj obie odsłony.
- [ ] **Step 2:** Otwórz każdą w Chrome (narzędzia claude-in-chrome) w szerokości 390 px, zrób zrzut przed i po animacji; sprawdź, że animacja kończy się na stronie informacyjnej.
- [ ] **Step 3:** Commit: `git add design && git commit -m "design: makiety wariantu wieczornego"`.
- [ ] **Step 4: CHECKPOINT** — pokaż parze obie odsłony (ścieżki plików + zrzuty), zapytaj o wybór czcionek i poprawki. Zapisz decyzję w `design/mockups/README.md` (wybrany wariant, paleta hex, czcionki, uwagi). Kolejne taski używają tej decyzji jako źródła tokenów. Nie przechodź dalej bez wyboru.

---

### Task 2: Szkielet projektu, tokeny wyglądu, typy i ładowanie configu

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/styles/tokens.css`, `src/styles/base.css`, `src/config/types.ts`, `src/config/wedding.json`, `src/config/load.ts`, `.gitignore`
- Test: `src/config/load.test.ts`

**Interfaces:**
- Produces:
  - `type Flag = boolean`
  - `interface WeddingConfig { couple: { bride: string; groom: string; initials: string }; date: string /* ISO "2028-08-18" */; rsvpDeadline: string | null; ceremony: Place | null; reception: Place; schedule: { time: string; label: string }[]; bus: { info: string | null; stops: string[] }; lodging: { info: string | null }; gifts: { text: string | null }; gallery: { visibleFrom: string | null /* ISO date */ }; contact: { name: string; phone: string }[]; apiUrl: string | null }`
  - `interface Place { name: string; address: string; time: string | null; lat: number; lng: number }`
  - `loadConfig(raw: unknown): WeddingConfig` — waliduje i normalizuje (puste stringi → `null`), rzuca `ConfigError` z polską wiadomością wskazującą pole.
  - `config: WeddingConfig` (eksport domyślny z `src/config/index.ts`, wynik `loadConfig(wedding.json)`).
  - CSS custom properties w `tokens.css`: `--color-brick`, `--color-gold`, `--color-umber`, `--color-paper`, `--color-ink`, `--font-serif`, `--font-sans`, `--font-script`, wartości z decyzji w Task 1.

- [ ] **Step 1:** `npm create vite@latest . -- --template vanilla-ts`, dodaj `vitest jsdom gsap` (gsap jako dependency). Skrypty: `dev`, `build`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`).
- [ ] **Step 2: Napisz failing testy** w `load.test.ts`:
  - `loadConfig(validFixture).date === "2028-08-18"`
  - `loadConfig({...valid, lodging: { info: "" }}).lodging.info === null`
  - `loadConfig({...valid, reception: undefined})` rzuca `ConfigError` z wiadomością zawierającą `"reception"`
  - `loadConfig({...valid, bus: { info: null, stops: ["Oleśnica", " "] }}).bus.stops` równa się `["Oleśnica"]`
- [ ] **Step 3:** `npm test` → FAIL (brak `loadConfig`).
- [ ] **Step 4:** Zaimplementuj `types.ts`, `load.ts`, `index.ts`. `wedding.json` wypełnij znanymi danymi (para, data, sala ze współrzędnymi z Global Constraints) i `null` dla nieznanych (kościół, godziny, termin RSVP, przystanki, pokoje, prezenty, kontakt pusta lista, `apiUrl: null`).
- [ ] **Step 5:** `npm test` → PASS; `npm run typecheck` → brak błędów.
- [ ] **Step 6:** `tokens.css` + `base.css` (reset, typografia, czcionki z wybranego wariantu). Commit: `feat: szkielet projektu, config i tokeny`.

---

### Task 3: Tryb wejścia z URL

**Files:**
- Create: `src/entry/mode.ts`
- Test: `src/entry/mode.test.ts`

**Interfaces:**
- Produces: `type EntryMode = { kind: "public"; invalidCode?: true } | { kind: "personal"; code: string } | { kind: "event"; code: string }`; `parseEntry(search: string): EntryMode`; `normalizeCode(raw: string): string | null` — wielkie litery, usuwa wszystko spoza `[A-Z0-9]`, zwraca `null`, jeśli wynik ma inną długość niż 7 albo zawiera znaki spoza alfabetu kodów.

- [ ] **Step 1: Failing testy:**
  - `parseEntry("")` → `{ kind: "public" }`
  - `parseEntry("?z=K7M2PQX")` → `{ kind: "personal", code: "K7M2PQX" }`
  - `parseEntry("?z=k7m2pqx")`, `parseEntry("?z=K7M2PQX.")`, `parseEntry("?z=K7M2PQX%20")` → ten sam wynik co wyżej
  - `parseEntry("?z=ABC")` → `{ kind: "public", invalidCode: true }`
  - `parseEntry("?g=WESELE28")` → `{ kind: "event", code: "WESELE28" }` (kod wydarzenia: tylko `trim` + wielkie litery, dowolna długość 4–20)
  - `parseEntry("?z=K7M2PQX&g=X")` → personal (z ma pierwszeństwo)
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Zaimplementuj (`URLSearchParams`).
- [ ] **Step 4:** `npm test` → PASS. Commit: `feat: rozpoznawanie linku osobistego i wydarzeniowego`.

---

### Task 4: Klient API z trybem atrapy

**Files:**
- Create: `src/api/types.ts`, `src/api/client.ts`, `src/api/mock.ts`
- Test: `src/api/client.test.ts`

**Interfaces:**
- Produces:
  - `interface Invitation { code: string; envelopeName: string; people: { id: string; name: string }[]; plusOne: boolean; bus: boolean; lodging: boolean; response: RsvpResponse | null }`
  - `interface RsvpResponse { attendance: Record<string /* person id */, boolean>; companion: string | null; bus: { wanted: boolean; seats: number; stop: string | null } | null; lodging: { wanted: boolean; persons: number; notes: string } | null; notes: string; submittedAt?: string }`
  - `interface Photo { id: string; thumbUrl: string; fullUrl: string; author: string; createdAt: string }`
  - `interface Api { getInvitation(code: string): Promise<Invitation | null>; submitRsvp(code: string, r: RsvpResponse): Promise<{ ok: true; submittedAt: string }>; listPhotos(code: string): Promise<Photo[]>; uploadPhoto(code: string, file: { base64: string; mime: "image/jpeg"; author: string }): Promise<Photo> }`
  - `class ApiError extends Error { kind: "network" | "server" | "deadline" | "forbidden" }`
  - `createApi(apiUrl: string | null, fetchImpl?: typeof fetch): Api` — przy `apiUrl === null` zwraca atrapę z `mock.ts` (zaproszenia testowe `K7M2PQX` — 2 osoby, +1, autobus, nocleg; `ABCD234` — 1 osoba, bez opcji).
- Protokół (wspólny z Task 8/11): GET `${apiUrl}?action=invitation&code=X` → `{ ok: true, invitation } | { ok: false, error: "not_found" }`; GET `?action=photos&code=X` → `{ ok: true, photos }`; POST (body JSON jako `text/plain`, żeby uniknąć preflight CORS) `{ action: "rsvp", code, response }` / `{ action: "photo", code, base64, mime, author }`. Błędy: `{ ok: false, error: "not_found" | "deadline" | "forbidden" | "rate_limited" | "server" }`.

- [ ] **Step 1: Failing testy** (z podstawionym `fetchImpl`):
  - `getInvitation("K7M2PQX")` przy odpowiedzi `{ok:true, invitation}` zwraca invitation
  - przy `{ok:false,error:"not_found"}` zwraca `null`
  - gdy `fetch` rzuca `TypeError` → `ApiError` z `kind: "network"`
  - `submitRsvp` przy `{ok:false,error:"deadline"}` → `ApiError` `kind: "deadline"`
  - POST wysyłany z nagłówkiem `Content-Type: text/plain;charset=utf-8`
  - `createApi(null).getInvitation("K7M2PQX")` zwraca zaproszenie atrapy
  - timeout: `fetch`, który nie odpowiada 15 s → `ApiError` `network` (użyj fake timers)
- [ ] **Step 2:** FAIL → **Step 3:** implementacja (`AbortController`, timeout 15 000 ms) → **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat: klient API z atrapą`.

---

### Task 5: Koperta i animacja otwarcia

**Files:**
- Create: `src/envelope/envelope.ts`, `src/envelope/envelope.css`, `src/envelope/seen.ts`
- Test: `src/envelope/envelope.test.ts`, `src/envelope/seen.test.ts`

**Interfaces:**
- Consumes: `config.couple`, `Invitation.envelopeName`.
- Produces: `mountEnvelope(root: HTMLElement, opts: { greeting: string; initials: string; reducedMotion: boolean; animate?: (el: HTMLElement) => Promise<void> }): Promise<void>` — renderuje kopertę, rozwiązuje Promise po kliknięciu/Enter i zakończeniu animacji (albo po „Pomiń”). `hasSeenEnvelope(): boolean`, `markEnvelopeSeen(): void` (localStorage, klucz `np-envelope-seen`, odporne na wyjątek localStorage w trybie prywatnym).

Wygląd i przebieg animacji wg wariantu z Task 1 (pieczęć → klapka → karta wysuwa się → przejście). Pełna animacja ≤ 3,5 s. Przy `hasSeenEnvelope()` widoczny przycisk „Pomiń”. Koperta to `<button>` dostępny z klawiatury z etykietą „Otwórz zaproszenie”.

- [ ] **Step 1: Failing testy** (jsdom, `animate` podstawione):
  - po kliknięciu koperty Promise się rozwiązuje, a `root` nie zawiera koperty
  - `reducedMotion: true` → nie wywołuje `animate`, Promise rozwiązuje się po kliknięciu
  - `animate` rzuca wyjątek → Promise i tak się rozwiązuje (fallback)
  - greeting „Kochani Anna i Tomek” jest w DOM
  - `markEnvelopeSeen()` przy `localStorage.setItem` rzucającym wyjątek nie rzuca; `hasSeenEnvelope()` wtedy `false`
- [ ] **Step 2:** FAIL → **Step 3:** implementacja (domyślne `animate` = timeline GSAP) → **Step 4:** PASS.
- [ ] **Step 5:** `npm run dev`, sprawdź w Chrome w 390 px: animacja płynna, „Pomiń” po drugim wejściu, przenikanie przy emulacji reduced-motion. Commit: `feat: koperta z animacją otwarcia`.

---

### Task 6: Strona informacyjna i składanie aplikacji

**Files:**
- Create: `src/page/sections.ts`, `src/page/render.ts`, `src/page/countdown.ts`, `src/page/page.css`, `src/copy.ts`, `src/app.ts`
- Modify: `src/main.ts`
- Test: `src/page/sections.test.ts`, `src/page/countdown.test.ts`, `src/app.test.ts`

**Interfaces:**
- Consumes: `WeddingConfig`, `EntryMode`, `Api`, `Invitation`, `mountEnvelope`.
- Produces:
  - `type SectionId = "welcome" | "ceremony" | "reception" | "schedule" | "bus" | "lodging" | "rsvp" | "gifts" | "gallery" | "contact"`
  - `visibleSections(cfg: WeddingConfig, ctx: { mode: EntryMode["kind"]; invitation: Invitation | null; today: Date }): SectionId[]` — kolejność jak w specu 7.3.
  - `countdown(target: Date, now: Date): { days: number; hours: number; minutes: number } | null` (`null` po dacie).
  - `startApp(opts: { root: HTMLElement; search: string; config: WeddingConfig; api: Api; now?: () => Date }): Promise<void>`
  - `copy.ts`: stałe tekstów z Global Constraints + `apiDown: "Nie możemy teraz wczytać zaproszenia — spróbuj za chwilę"`.

Reguły `visibleSections`: sekcja bez treści (null/pusta lista) ukryta; `rsvp` zawsze widoczna (w public pokazuje komunikat o QR); `bus`/`lodging` w personal tylko, gdy `invitation.bus`/`invitation.lodging` i jest `info`; w public gdy jest `info`; `gallery` tylko w personal/event i gdy `gallery.visibleFrom` null lub `today >= visibleFrom`; w event widoczne tylko `welcome` i `gallery`, a koperta jest pomijana (wejście prosto do galerii). Mapy: link `https://www.google.com/maps/search/?api=1&query=<lat>,<lng>` (bez osadzania iframe).

- [ ] **Step 1: Failing testy `sections.test.ts`:**
  - public, config z pustym lodging → brak `lodging`, brak `gallery`, jest `rsvp`
  - personal z `invitation.bus = false` i `bus.info` ustawionym → brak `bus`
  - personal, `gallery.visibleFrom = "2028-08-18"`, today `2028-08-17` → brak `gallery`; today `2028-08-18` → jest
  - event → dokładnie `["welcome", "gallery"]` (gdy galeria widoczna); event przed `visibleFrom` → `["welcome", "gallery"]` też (stoły z QR są w dniu wesela — w trybie event ignoruj `visibleFrom`)
- [ ] **Step 2: Failing testy `countdown.test.ts`:** `countdown(2028-08-18T00:00, 2028-08-16T12:00)` → `{days:1,hours:12,minutes:0}`; po dacie → `null`.
- [ ] **Step 3: Failing testy `app.test.ts`** (jsdom, atrapa API, `mountEnvelope` przez kliknięcie):
  - `search="?z=K7M2PQX"` → po otwarciu koperty w DOM jest „Kochani” + nazwa z atrapy i formularz RSVP (`[data-section=rsvp] form`)
  - `search=""` → tekst komunikatu QR z Global Constraints, brak `form`
  - `search="?z=ZZZZZZZ"` (atrapa zwraca null) → komunikat „Nie znaleźliśmy zaproszenia…”
  - `search="?z=ABC"` → ten sam komunikat
  - API rzuca `ApiError("network")` → koperta ogólna, sekcje z configu widoczne, w RSVP tekst `copy.apiDown`
- [ ] **Step 4:** FAIL → **Step 5:** implementacja (RSVP w tym tasku jako placeholder `<form>` montowany przez Task 7 — `render.ts` wywołuje `mountRsvp`, na razie stub) → **Step 6:** PASS.
- [ ] **Step 7:** Wizualnie w Chrome (390 px i 1280 px) wszystkie trzy tryby. Commit: `feat: strona informacyjna i tryby wejścia`.

---

### Task 7: Formularz RSVP

**Files:**
- Create: `src/rsvp/model.ts`, `src/rsvp/form.ts`, `src/rsvp/rsvp.css`
- Modify: `src/page/render.ts` (zamiana stubu)
- Test: `src/rsvp/model.test.ts`, `src/rsvp/form.test.ts`

**Interfaces:**
- Consumes: `Invitation`, `RsvpResponse`, `Api.submitRsvp`, `config.bus.stops`, `config.rsvpDeadline`.
- Produces:
  - `initialState(inv: Invitation): RsvpResponse` — z `inv.response`, jeśli jest, inaczej obecność nieustawiona.
  - `validate(state: Partial<RsvpResponse>, inv: Invitation, stops: string[]): Record<string, string>` — klucz pola → polski komunikat; puste = OK.
  - `isClosed(deadline: string | null, now: Date): boolean` (deadline włącznie, do 23:59 czasu PL).
  - `mountRsvp(el: HTMLElement, opts: { invitation: Invitation; api: Api; stops: string[]; deadline: string | null; now: Date; contact: WeddingConfig["contact"] }): void`

Reguły walidacji: każda osoba musi mieć wybraną obecność („Zaznacz, czy {imię} będzie”); `companion` wymagane niepuste, gdy zaznaczono „przychodzę z osobą towarzyszącą”; pola bus/lodging tylko gdy `inv.bus`/`inv.lodging`; `seats`/`persons` 1–(liczba osób + companion) gdy `wanted`; `stop` wymagany, gdy `wanted` i `stops.length > 0`; jeśli nikt nie przychodzi — bus/lodging/companion wysyłane jako `null`/`false`.

- [ ] **Step 1: Failing testy `model.test.ts`:**
  - brak obecności dla osoby → błąd z jej imieniem
  - `inv.plusOne=false` i ustawione companion → companion wyzerowane w wyniku `normalize` (dodaj `normalize(state, inv): RsvpResponse`)
  - `bus.wanted=true, seats=0` → błąd; `stops=["Oleśnica"]`, `stop=null` → błąd; `stops=[]` → brak błędu stop
  - wszyscy „nie” → `normalize` daje `bus:null`, `lodging:null`, `companion:null`
  - `isClosed("2028-06-30", new Date("2028-06-30T21:00:00Z"))` → `false`; `2028-06-30T22:30:00Z` → `true`
- [ ] **Step 2: Failing testy `form.test.ts`:**
  - pole osoby towarzyszącej nieobecne w DOM, gdy `plusOne=false`
  - podwójne kliknięcie „Wyślij” → `submitRsvp` wywołane raz; przycisk `disabled` w trakcie
  - `submitRsvp` odrzuca `ApiError("network")` → komunikat „Nie udało się wysłać — spróbuj ponownie”, wartości pól zachowane
  - sukces → ekran podziękowania z podsumowaniem („Anna — będzie”, „Autobus: 2 miejsca, Oleśnica”) i przyciskiem „Zmień odpowiedź”
  - zaproszenie z istniejącą odpowiedzią → formularz wstępnie wypełniony
  - po terminie → brak formularza, tekst z prośbą o kontakt i telefon z `contact`
- [ ] **Step 3:** FAIL → **Step 4:** implementacja → **Step 5:** PASS.
- [ ] **Step 6:** Wizualnie w Chrome z atrapą (`K7M2PQX`, `ABCD234`). Commit: `feat: formularz RSVP`.

---

### Task 8: Backend Apps Script — zaproszenia i odpowiedzi

**Files:**
- Create: `apps-script/appsscript.json`, `apps-script/Logic.js`, `apps-script/Code.js`, `apps-script/Setup.js`, `apps-script/README.md`
- Test: `apps-script/Logic.test.ts` (Vitest, ładuje `Logic.js` przez `require`)

**Interfaces:**
- Consumes: protokół z Task 4.
- Produces (`Logic.js`, funkcje globalne + na końcu `if (typeof module !== "undefined") module.exports = {...}`):
  - `parseFlag(v: unknown): boolean`
  - `generateCode(existing: Set<string>, rand: () => number): string` (7 znaków z alfabetu, unikalny)
  - `rowToInvitation(row: object /* nagłówek→wartość */, latestResponse: object | null): Invitation` — kolumny osób: `Osoba 1`…`Osoba 8`; id osoby = `p1`…`p8`.
  - `responseToRow(code: string, r: RsvpResponse, inv: Invitation, now: Date): any[]` — kolejność kolumn arkusza Odpowiedzi: `Czas | Kod | Zaproszenie | Obecni | Nieobecni | Osoba towarzysząca | Autobus | Miejsca | Przystanek | Nocleg | Osoby nocleg | Uwagi nocleg | Uwagi | Aktualna | JSON`.
  - `validateResponse(r: unknown, inv: Invitation): string | null` (serwerowa wersja reguł z Task 7; `null` = OK).
  - `rateLimitOk(count: number): boolean` — max 20 żądań na kod na 10 minut (licznik w `CacheService` w `Code.js`).
- `Code.js`: `doGet(e)`, `doPost(e)` → `ContentService` JSON; przed zapisem odpowiedzi: `LockService`, oznaczenie poprzednich wierszy tego kodu `Aktualna = NIE`, nowy `TAK`; sprawdza `RSVP_DEADLINE` ze Script Properties (`deadline`).
- `Setup.js`: menu „Wesele” w arkuszu: „Utwórz arkusze” (Zaproszenia: `Kod | Na kopercie | Osoba 1..8 | +1 | Autobus | Nocleg | Link | Notatki`; Odpowiedzi; Podsumowanie z formułami: potwierdzeni, odmowy, brak odpowiedzi, miejsca w autobusie per przystanek, osoby na nocleg, lista zaproszeń bez aktualnej odpowiedzi — tylko z wierszy `Aktualna=TAK`), „Generuj brakujące kody” (wpisuje kod i formułę linku `=SITE_URL&"/?z="&kod` z Script Property `SITE_URL`).
- `README.md`: krok po kroku dla pary — utworzenie arkusza, wklejenie skryptu (lub `clasp push`), ustawienie Script Properties (`SITE_URL`, `RSVP_DEADLINE`, `EVENT_CODE`, `PHOTOS_FOLDER_ID`), wdrożenie jako Web App („Wykonuj jako: ja”, „Dostęp: każdy”), wklejenie URL do `wedding.json` → `apiUrl`.

- [ ] **Step 1: Failing testy `Logic.test.ts`:**
  - `parseFlag` dla `"tak"`, `" TAK "`, `"Tak"`, `"x"`, `1`, `true` → `true`; dla `""`, `"nie"`, `null`, `0` → `false`
  - `generateCode` zwraca 7 znaków z alfabetu i nie powtarza istniejącego (podstaw `rand` zwracające tę samą sekwencję)
  - `rowToInvitation` pomija puste kolumny osób i nie zwraca pól spoza `Invitation` (brak `Notatki`)
  - `responseToRow` → `Obecni` = „Anna Kowalska, Tomek Kowalski” dla obecnych, `Aktualna` = „TAK”
  - `validateResponse` odrzuca companion przy `plusOne=false` i osobę o nieznanym id
- [ ] **Step 2:** FAIL → **Step 3:** implementacja → **Step 4:** PASS.
- [ ] **Step 5:** Commit: `feat: backend Apps Script dla zaproszeń i RSVP`.
- [ ] **Step 6 (z użytkownikiem):** poprowadź parę przez README na ich koncie Google (nie loguj się za nich). Po wdrożeniu: wpisz `apiUrl`, przetestuj w Chrome pełną ścieżkę z kodem testowym; sprawdź w arkuszu wiersz w Odpowiedziach i podsumowanie.

---

### Task 9: Galeria zdjęć

**Files:**
- Create: `src/gallery/resize.ts`, `src/gallery/upload.ts`, `src/gallery/gallery.ts`, `src/gallery/gallery.css`
- Modify: `apps-script/Code.js`, `apps-script/Logic.js`, `src/page/render.ts`
- Test: `src/gallery/resize.test.ts`, `src/gallery/upload.test.ts`, `apps-script/Logic.test.ts`

**Interfaces:**
- Consumes: `Api.listPhotos`, `Api.uploadPhoto`, `EntryMode`.
- Produces:
  - `targetSize(w: number, h: number, max = 2000): { w: number; h: number }`
  - `resizeToJpeg(file: File, max = 2000, quality = 0.85): Promise<string /* base64 bez prefiksu */>` (canvas; `createImageBitmap` z fallbackiem na `<img>`; nieobsługiwany format → `ApiError`-podobny `UnsupportedImageError`)
  - `uploadQueue(files: File[], deps: { resize: typeof resizeToJpeg; upload: (b64: string) => Promise<Photo>; onProgress: (done: number, total: number) => void }): Promise<{ ok: Photo[]; failed: string[] /* nazwy plików */ }>` — sekwencyjnie, błąd jednego pliku nie przerywa reszty.
  - `mountGallery(el: HTMLElement, opts: { code: string; mode: "personal" | "event"; api: Api; authorName: string | null }): void` — siatka miniatur, powiększenie po kliknięciu, „Dodaj zdjęcia” (`<input type=file accept="image/*" multiple>`); w trybie event pole „Podpisz się (opcjonalnie)”.
  - Apps Script: `action=photos` (lista plików folderu `PHOTOS_FOLDER_ID`, sort malejąco po dacie; `thumbUrl = https://drive.google.com/thumbnail?id=<id>&sz=w600`, `fullUrl = ...&sz=w2000`), `action=photo` (zapis JPEG, nazwa `<czas>_<autor>.jpg`, opis pliku = autor, udostępnienie „każdy z linkiem — przeglądający”). Kod: zaproszenie istniejące **lub** równy `EVENT_CODE`; inaczej `forbidden`. Limit rozmiaru base64 4 MB → `server`. `Logic.js`: `photoAccessOk(code, eventCode, invitationExists): boolean`, `photoFileName(now: Date, author: string): string` (autor oczyszczony do `[\p{L}0-9 _-]`, max 40 znaków).

- [ ] **Step 1: Failing testy:**
  - `targetSize(4000, 3000)` → `{w:2000,h:1500}`; `targetSize(1200, 1600)` → bez zmian
  - `uploadQueue` z trzema plikami, drugi rzuca `UnsupportedImageError` → `ok.length === 2`, `failed` = nazwa drugiego, `onProgress` wywołane 3 razy
  - `photoAccessOk("WESELE28","WESELE28",false)` → true; `("XYZ","WESELE28",false)` → false; `photoFileName` usuwa `/` i `..` z autora
  - `mountGallery` w trybie event pokazuje pole podpisu, w personal nie
- [ ] **Step 2:** FAIL → **Step 3:** implementacja → **Step 4:** PASS.
- [ ] **Step 5:** W Chrome z atrapą: wysyłka 3 zdjęć (jedno duże), postęp, pojawienie się w siatce. Komunikat dla nieudanych: „Nie udało się dodać: {nazwy}”. Commit: `feat: galeria zdjęć gości`.

---

### Task 10: Generator kodów QR do druku

**Files:**
- Create: `tools/qr.mjs`
- Modify: `package.json` (skrypt `qr`, devDependency `qrcode`), `.gitignore` (`qr-out/`, `*.csv`)
- Test: `tools/qr.test.ts`

**Interfaces:**
- Produces: `npm run qr -- <plik.csv>` — CSV wyeksportowany z zakładki Zaproszenia (kolumny `Kod`, `Na kopercie`, `Link`) → `qr-out/<Kod>_<na-kopercie-slug>.svg`, ciemny kolor `--color-umber` z tokenów, margines 2. Dodatkowo `npm run qr -- --event <URL>` → `qr-out/stol.svg`. Funkcje eksportowane do testu: `parseCsv(text: string): { code: string; name: string; link: string }[]`, `slug(name: string): string`.

- [ ] **Step 1: Failing testy:** `parseCsv` obsługuje cudzysłowy i przecinki w nazwie („Kochani Anna, Tomek”); pomija wiersze bez linku; `slug("Kochani Ania i Łukasz")` → `"kochani-ania-i-lukasz"`.
- [ ] **Step 2:** FAIL → **Step 3:** implementacja → **Step 4:** PASS; ręcznie: wygeneruj QR z przykładowego CSV i zeskanuj telefonem/sprawdź dekoderem, że prowadzi na link.
- [ ] **Step 5:** Commit: `feat: generator QR do zaproszeń i stołów`.

---

### Task 11: Wdrożenie i instrukcja dla pary

**Files:**
- Create: `.github/workflows/deploy.yml` (build + test + publikacja na GitHub Pages przy pushu na `main`), `public/robots.txt` (`Allow: /` — strona ogólna ma być wyszukiwalna; strony z `?z=`/`?g=` mają `<meta name="robots" content="noindex">` ustawiane w `app.ts`), `docs/INSTRUKCJA.md`
- Modify: `README.md`

`docs/INSTRUKCJA.md` (po polsku, dla pary): jak uzupełnić `wedding.json` (każde pole z przykładem), jak dodać gościa w arkuszu i wygenerować kod, jak wydrukować QR, jak usunąć zdjęcie, jak ukryć/pokazać galerię, jak podpiąć domenę `nataliaipiotrek.*` do GitHub Pages.

- [ ] **Step 1:** `npm run build` → brak błędów; `npm test` → wszystkie PASS; `npm run typecheck` → czysto.
- [ ] **Step 2:** Lighthouse w Chrome (mobile) na `npm run preview`: Performance ≥ 85, Accessibility ≥ 90; popraw, jeśli niżej.
- [ ] **Step 3:** Commit: `chore: wdrożenie i instrukcja`.
- [ ] **Step 4 (z użytkownikiem):** utworzenie repo na GitHubie i publikacja to działanie zewnętrzne — zapytaj o zgodę i nazwę repo przed pushem.
