# Strona ślubna Natalii i Piotra — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Statyczna strona-zaproszenie z animowaną kopertą, RSVP z linku osobistego/QR i galerią zdjęć gości, z zapleczem w arkuszu Google.

**Architecture:** Front-end Vite + TypeScript (bez frameworka) czyta treści z `src/config/wedding.json` (wbudowane przy buildzie) i rozmawia z jednym Web App w Google Apps Script (`apps-script/`), który czyta/zapisuje arkusz „Zaproszenia/Odpowiedzi” i folder zdjęć na Dysku. Czysta logika (parsowanie URL, widoczność sekcji, model formularza, logika arkusza) jest w osobnych modułach testowanych Vitestem; kod Apps Script dzieli się na `Logic.js` (czysty, testowany w Node) i `Code.js` (I/O arkusza/Dysku).

**Tech Stack:** Node 26 LTS, Vite 6, TypeScript 5 (strict), Vitest + jsdom, animacja koperty w CSS/WAAPI przeniesiona z makiety (bez GSAP), Google Apps Script (V8), pakiet `qrcode` (skrypt generujący QR offline).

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
- Wygląd: **źródłem prawdy jest makieta `design/mockups/burgund.html` (v2) + `design/mockups/README.md` (sekcja Burgund v2)** — burgund/wino, kość słoniowa, stare złoto, zdjęcia-faktury (koronka, len, suszone kwiaty, świece na cegle), realistyczna woskowa pieczęć (PNG z `design/assets/`). Czcionki: Italiana (wersaliki/nagłówki), Cormorant Garamond (tekst), Great Vibes (odręczna). Zakaz czcionek Marcellus i DM Sans.
- Telefon i komputer są równorzędne: koperta pionowa na cały ekran na telefonie, pozioma na desktopie; strona pełnoszeroka na desktopie (treść max ~1200 px). Progi do sprawdzenia: 360×780, 390×844, 768×1024, 1366×768, 1920×1080; nigdzie poziomego przewijania.
- Zdjęcia: wybrane z makiety zdjęcia Unsplash pobrane do `public/img/` (licencja Unsplash pozwala), w dwóch rozmiarach (≈ 828 px i ≈ 1920 px szerokości, WebP przez parametry `fm=webp&w=…&q=80` Unsplash), `srcset`/`image-set`; żadnego hotlinkowania w wersji produkcyjnej.
- `prefers-reduced-motion: reduce` → koperta tylko przenikanie.
- Koszt: zero poza domeną. Żadnych płatnych usług.
- Zdjęcia: zmniejszane w przeglądarce do max 2000 px dłuższego boku, JPEG jakość 0.85.

## Review Focus

1. **Link otwarty w przeglądarce wbudowanej Messengera/Instagrama lub w starszym Safari na iOS (15+)** — koperta, formularz i wysyłka zdjęć muszą działać; brak API nowszych niż obsługiwane przez Safari 15 (bez `structuredClone` w ścieżce krytycznej itp.). Test: Task 5 sprawdza, że koperta da się otworzyć i przejść dalej nawet, gdy animacja rzuci wyjątkiem (fallback na przenikanie).
2. **Kod w URL zniekształcony przy kopiowaniu** (`?z=k7m2pqx`, `?z=K7M2PQX.`, `?z=K7M2PQX%20`) — ma zostać rozpoznany. Test w Task 3.
3. **Podwójne kliknięcie „Wyślij” / słaby zasięg** — jedna wysyłka naraz, przycisk zablokowany, przy błędzie sieci komunikat „Nie udało się wysłać — spróbuj ponownie” i zachowane odpowiedzi w formularzu. Test w Task 7.
4. **Apps Script nie odpowiada** — strona osobista nadal pokazuje informacje (z configu) i kopertę ogólną; zamiast formularza komunikat „Nie możemy teraz wczytać zaproszenia — spróbuj za chwilę”. Test w Task 6.
5. **Para wpisuje w arkuszu `tak`, ` TAK `, `Tak`, `x` lub zostawia puste w kolumnach +1/Autobus/Nocleg** — `tak/TAK/x/1/true` (bez względu na wielkość liter i spacje) = TAK, wszystko inne = NIE. Test w Task 8.

## Panel administratora (Tasks 12–14) — dodatkowe ograniczenia i Review Focus

**Spec panelu:** `docs/superpowers/specs/2026-12-06-panel-administratora-design.md` (zaakceptowany). Task 10 zastąpiony przez QR w panelu (Task 14).

- Panel pod `/admin/` (osobne wejście Vite `admin/index.html`, osobny bundle; strona gości go nie importuje), `<meta name="robots" content="noindex, nofollow">`, bez linku ze strony i bez wpisu w `robots.txt`.
- Hasło: tylko solony skrót w Script Properties (`ADMIN_PASSWORD_SALT`, `ADMIN_PASSWORD_HASH`) + sekret tokenów `ADMIN_TOKEN_SECRET`; **nigdy** hasło w kodzie, repo, arkuszu ani w `localStorage`. Min. długość hasła 12. Token ważny 14 dni (`ADMIN_TOKEN_TTL_MS = 14 * 24 * 3600 * 1000`), w `localStorage` pod kluczem `np-admin-session`.
- Limit logowania: 5 nieudanych prób / 15 min (globalnie, CacheService) → blokada 15 min, błąd `rate_limited`, komunikat „Za dużo prób — spróbuj za kwadrans”.
- Protokół: `POST text/plain` `{action: "admin", op, token?, ...}`; błędy: `unauthorized` (brak/zły/wygasły token, złe hasło), `rate_limited`, `invalid` (+ polski `message` z walidacji), `not_found`, `server`. Token nigdy w URL.
- Osoby zaproszenia = 8 stałych slotów (`Osoba 1…8` ↔ `p1…p8`); panel nigdy nie przesuwa osób między slotami. Kod po nadaniu niezmienny; kody nie są używane ponownie (także po usunięciu).
- Usunięcie = miękkie: kolumna `Usunięte` (ISO data) na końcu `Zaproszenia`; usunięte zaproszenie dla gości nie istnieje (strona, RSVP, galeria).
- `save` zapisuje tylko kolumny panelu (po nagłówkach): Na kopercie, Osoba 1–8, +1, Autobus, Nocleg, Notatki, Link; wartości przez `safeCell`.
- Panel: polski, czytelny (jasne tło, wino/kość słoniowa, Italiana/Cormorant), bez animacji koperty; działa na 384×832 i 1366×768. Teksty panelu w `src/admin/copy.ts`.

Review Focus — panel:
6. **Podrobiony, wygasły albo unieważniony token** („Wyloguj wszystkie urządzenia”) → `unauthorized`, panel czyści sesję i pokazuje logowanie, żadnych danych gości. Testy w Task 12 (serwer) i Task 13 (klient).
7. **Ktoś zgaduje hasło** → po 5 złych próbach nawet poprawne hasło dostaje `rate_limited` do końca okna. Test w Task 12.
8. **Edycja zaproszenia z odpowiedzią: usunięta osoba 2 z 3** → osoba 3 zostaje w slocie `p3`, odpowiedź nadal przypisana właściwym osobom. Testy w Task 12 (komórki) i Task 13 (sloty formularza).
9. **Link usuniętego zaproszenia** → gość widzi „Nie znaleźliśmy zaproszenia…”, POST RSVP → `not_found`. Test w Task 12.
10. **Polskie znaki, średniki, cudzysłowy i znaki nowej linii w nazwach/uwagach w eksporcie CSV** → plik otwiera się poprawnie w polskim Excelu (BOM, `;`, cytowanie). Test w Task 14. **QR z adresu lokalnego** → pobieranie zablokowane. Test w Task 14.

---

### Task 0: Przygotowanie środowiska (wymaga zgody użytkownika)

Na maszynie brak Node.js. **Przed instalacją zapytaj użytkownika.**

- [x] **Step 1:** Zgoda uzyskana, Node.js LTS zainstalowany przez winget.
- [x] **Step 2:** `node -v` → `v26.14.0`, `npm -v` → `11.21.3`. (W nowych powłokach PATH może wymagać odświeżenia: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.)

---

### Task 1 (ZAKOŃCZONY — iteracje 1, 1b, 1c; wynik: burgund.html v2): Makieta wariantu „ciemny wieczorny przy świecach” (checkpoint z parą)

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
  - CSS custom properties w `tokens.css`: `--color-wine`, `--color-wine-deep`, `--color-ivory`, `--color-gold`, `--color-ink`, `--font-caps` (Italiana), `--font-serif` (Cormorant Garamond), `--font-script` (Great Vibes), wartości hex z `design/mockups/burgund.html` v2 / README; czcionki samohostowane (`@fontsource/*` lub pliki woff2 w `public/fonts/`), bez zapytań do Google Fonts w produkcji.

- [ ] **Step 1:** `npm create vite@latest . -- --template vanilla-ts`, dodaj devDependencies `vitest jsdom` (bez GSAP). Ustaw w `vite.config.ts` `test.include`: `src/**/*.test.ts`, `apps-script/**/*.test.ts`, `tools/**/*.test.ts`, `environment: "jsdom"`. Wybrane zdjęcia z makiety pobierz do `public/img/` (dwa rozmiary, WebP) i zapisz listę z autorami/linkami Unsplash w `public/img/CREDITS.md`. Skrypty: `dev`, `build`, `test` (`vitest run`), `typecheck` (`tsc --noEmit`).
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

Wygląd i przebieg animacji **przeniesione z makiety `design/mockups/burgund.html` v2** (pieczęć pęka → klapka 3D → karta wysuwa się → FLIP do hero), wersja pionowa (telefon) i pozioma (desktop); assety PNG z `design/assets/` kopiowane do `public/img/envelope/`. Pełna animacja ≤ 3,5 s. Przy `hasSeenEnvelope()` widoczny przycisk „Pomiń”. Koperta to `<button>` dostępny z klawiatury z etykietą „Otwórz zaproszenie”.

- [ ] **Step 1: Failing testy** (jsdom, `animate` podstawione):
  - po kliknięciu koperty Promise się rozwiązuje, a `root` nie zawiera koperty
  - `reducedMotion: true` → nie wywołuje `animate`, Promise rozwiązuje się po kliknięciu
  - `animate` rzuca wyjątek → Promise i tak się rozwiązuje (fallback)
  - greeting „Kochani Anna i Tomek” jest w DOM
  - `markEnvelopeSeen()` przy `localStorage.setItem` rzucającym wyjątek nie rzuca; `hasSeenEnvelope()` wtedy `false`
- [ ] **Step 2:** FAIL → **Step 3:** implementacja (domyślne `animate` = choreografia z makiety: CSS transitions/WAAPI, `transform`/`opacity`) → **Step 4:** PASS.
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
Wygląd sekcji (tła-zdjęcia, karty, pas odliczania, koronkowa ramka, układ desktopowy dwukolumnowy itd.) **przenieś z makiety `burgund.html` v2** — HTML/CSS makiety jest wzorcem, rozbitym na komponenty.

- [ ] **Step 7:** Wizualnie w Chrome na progach z Global Constraints (co najmniej 390×844 i 1366×768) wszystkie trzy tryby; porównaj ze zrzutami makiety `design/mockups/zrzuty/burgund-v2-*.png`. Commit: `feat: strona informacyjna i tryby wejścia`.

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

### Task 10 (ZASTĄPIONY przez Task 14 — QR generowane w panelu; nie wykonywać): Generator kodów QR do druku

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

`docs/INSTRUKCJA.md` (po polsku, dla pary): jak uzupełnić `wedding.json` (każde pole z przykładem, w tym `siteUrl` — ten sam adres co Script Property `SITE_URL`, i `rsvpDeadline` — ta sama data co `RSVP_DEADLINE`), wdrożenie Apps Script (właściwości skryptu, zakresy, nowa wersja wdrożenia), **panel `/admin`**: ustawienie hasła (Wesele → Ustaw hasło panelu), logowanie, dodawanie/edycja/usuwanie gości, linki i QR (pojedynczo, ZIP, QR na stoły), raport PDF i eksport CSV, wylogowanie wszystkich urządzeń, odzyskanie dostępu; edycja arkusza tylko awaryjnie; jak usunąć zdjęcie, jak ukryć/pokazać galerię, jak podpiąć domenę `nataliaipiotrek.*` do GitHub Pages. Wykonywany **po Task 12–14**.

- [ ] **Step 1:** `npm run build` → brak błędów; `npm test` → wszystkie PASS; `npm run typecheck` → czysto.
- [ ] **Step 2:** Lighthouse w Chrome (mobile) na `npm run preview`: Performance ≥ 85, Accessibility ≥ 90; popraw, jeśli niżej.
- [ ] **Step 3:** Commit: `chore: wdrożenie i instrukcja`.
- [ ] **Step 4 (z użytkownikiem):** utworzenie repo na GitHubie i publikacja to działanie zewnętrzne — zapytaj o zgodę i nazwę repo przed pushem.

---

### Task 12: Zaplecze panelu administratora (Apps Script)

Kolejność wykonania: 12 → 13 → 14 → 11.

**Files:**
- Modify: `apps-script/Logic.js` (czyste funkcje panelu + eksport w stopce), `apps-script/Code.js` (routing `action: "admin"`, I/O arkusza, pomijanie usuniętych), `apps-script/Setup.js` (kolumna `Usunięte`, menu hasła), `apps-script/README.md`
- Test: `apps-script/Logic.test.ts`, `apps-script/Code.test.ts`

**Interfaces:**
- Consumes: istniejące `generateCode(existing: Set<string>, rnd)`, `safeCell`, `rowToInvitation`, `readInvitationRows_()`, `findInvitation_`, `checkRate_`, `jsonOut_/fail_`, `prop_`, stałe `MAX_PEOPLE`, `MAX_NAME`, `MAX_NOTES`.
- Produces (protokół dla Task 13):
  - `POST {action:"admin", op:"login", password}` → `{ok:true, token, expiresAt /* ms epoch */}`
  - `POST {action:"admin", op:"list", token}` → `{ok:true, invitations: AdminInvitation[], eventCode: string|null, generatedAt: string}`
  - `POST {action:"admin", op:"save", token, invitation: AdminInvitationInput}` → `{ok:true, invitation: AdminInvitation}`
  - `POST {action:"admin", op:"delete", token, code}` → `{ok:true}`
  - `POST {action:"admin", op:"history", token, code}` → `{ok:true, responses: {submittedAt: string, response: RsvpResponse}[]}` (najnowsze pierwsze)
  - błędy `{ok:false, error:"unauthorized"|"rate_limited"|"invalid"|"not_found"|"server", message?}`
  - `AdminInvitation = {code, envelopeName, slots: string[8] /* "" = pusty */, plusOne, bus, lodging, notes, response: RsvpResponse|null, respondedAt: string|null}`
  - `AdminInvitationInput = {code?: string, envelopeName, slots: string[8], plusOne, bus, lodging, notes}`
- Logic.js (czyste, z wstrzykniętymi funkcjami kryptograficznymi — w Apps Script `Utilities.computeDigest`/`computeHmacSha256Signature`, w testach `node:crypto`):
  - `hashPassword(password: string, salt: string, sha256Hex: (s:string)=>string): string` — `ADMIN_HASH_ITERATIONS = 2000` iteracji `h = sha256Hex(h + salt + password)` (budowniczy może zmniejszyć, jeśli logowanie > 2 s — jedna stała dla Setup i Code)
  - `safeEqual(a: string, b: string): boolean` — porównanie w stałym czasie
  - `makeToken(expiresAt: number, secret: string, hmacHex: (msg:string, key:string)=>string): string` → `"<expiresAt>.<hmac>"`
  - `verifyToken(token: unknown, now: number, secret: string, hmacHex): boolean`
  - `loginAllowed(failedCount: number): boolean` (`ADMIN_LOGIN_MAX_FAILS = 5`, okno `ADMIN_LOGIN_WINDOW_SEC = 900`)
  - `validateInvitationInput(x: unknown): string | null` — polski komunikat albo null
  - `adminCells(input: AdminInvitationInput): Record<string, string>` — mapa nagłówek → wartość (`"TAK"`/`"NIE"` dla flag, `safeCell` dla tekstów, `Osoba n` = `slots[n-1]`)
  - `isDeletedRow(row: Record<string, unknown>): boolean`
  - `rowToAdminInvitation(row, latest: {submittedAt: string, response: RsvpResponse} | null): AdminInvitation`
  - `MIN_ADMIN_PASSWORD = 12`, `ADMIN_TOKEN_TTL_MS = 14 * 24 * 3600 * 1000`

- [ ] **Step 1: Failing testy `Logic.test.ts`:**
  - `hashPassword("HasloTestowe123", "sol", sha)` deterministyczne, różne dla innej soli
  - `verifyToken(makeToken(t0 + 1000, "s", hmac), t0, "s", hmac)` → true; ten sam token przy `now = t0 + 2000` → false; z sekretem `"inny"` → false; `"abc"`, `null`, `"1.2.3"` → false
  - `loginAllowed(4)` → true, `loginAllowed(5)` → false
  - `validateInvitationInput`: pusta nazwa na kopercie → komunikat; wszystkie sloty puste → komunikat; `slots.length !== 8` → komunikat; imię dłuższe niż `MAX_NAME` → komunikat; poprawne → null
  - `adminCells({slots:["Anna","","Tomek","","","","",""], ...})` → `"Osoba 1":"Anna"`, `"Osoba 2":""`, `"Osoba 3":"Tomek"` (Review Focus 8); `"=SUMA()"` w notatkach → `"'=SUMA()"`
  - `isDeletedRow({"Usunięte":"2027-05-01"})` → true, `{"Usunięte":""}` → false
  - `rowToAdminInvitation` zwraca 8 slotów z zachowaniem pustych pozycji
- [ ] **Step 2: Failing testy `Code.test.ts`** (sandbox jak dotąd, atrapy Properties/Cache/Lock/arkusza):
  - `admin` + `op:"list"` bez tokenu i z podrobionym tokenem → `unauthorized`, bez danych (Review Focus 6)
  - token wystawiony przed zmianą `ADMIN_TOKEN_SECRET` → `unauthorized`
  - 5 × złe hasło, potem dobre → `rate_limited` (Review Focus 7)
  - `login` poprawne → token; `list` z tokenem → tylko nieusunięte, z `response` i `respondedAt`, `eventCode` z `EVENT_CODE`
  - `save` bez kodu → nowy unikalny kod (nie koliduje z kodem usuniętego zaproszenia), wiersz dopisany; `save` z kodem → nadpisane tylko kolumny panelu, inne kolumny bez zmian
  - `save` z niepoprawnym wejściem → `invalid` + `message`
  - `delete` → `Usunięte` ustawione; potem `GET ?action=invitation&code=…` → `not_found`, `POST rsvp` → `not_found` (Review Focus 9)
  - `history` → odpowiedzi kodu, najnowsze pierwsze
- [ ] **Step 3:** uruchom `npx vitest run apps-script` → FAIL (brak funkcji/obsługi `admin`).
- [ ] **Step 4: Implementacja.** `doPost`: `body.action === "admin"` obsłużyć **przed** normalizacją `code` (`handleAdmin_(body)`). `findInvitation_` i ścieżki galerii pomijają `isDeletedRow`. `save` pod `LockService`; nowe zaproszenie: `generateCode` z zestawem kodów **wszystkich** wierszy; kolumna `Link` jak w `generateMissingCodes` (wspólny helper z `SITE_URL`). Nieudane logowanie zwiększa licznik w CacheService (`adm_fail`, TTL 900 s); odpowiedź na złe hasło = `unauthorized`. `Setup.js`: `INVITATION_HEADERS` + `"Usunięte"` na końcu; menu **Wesele → Ustaw hasło panelu** (`ui.prompt` dwa razy, min. 12 znaków, zgodność; zapis soli `Utilities.getUuid()`, skrótu i nowego `ADMIN_TOKEN_SECRET`) i **Wesele → Wyloguj wszystkie urządzenia** (nowy sekret). README: nowe właściwości, menu, odzyskanie dostępu.
- [ ] **Step 5:** `npx vitest run apps-script` → PASS; `npm run typecheck` → czysto.
- [ ] **Step 6:** Commit: `feat: zaplecze panelu administratora`.

---

### Task 13: Panel administratora — logowanie, goście, podsumowanie, odpowiedzi

**Files:**
- Create: `admin/index.html`, `src/admin/main.ts`, `src/admin/api.ts`, `src/admin/mock.ts`, `src/admin/session.ts`, `src/admin/summary.ts`, `src/admin/slots.ts`, `src/admin/copy.ts`, `src/admin/admin.css`, `src/admin/views/login.ts`, `src/admin/views/summary.ts`, `src/admin/views/guests.ts`, `src/admin/views/guest-form.ts`, `src/admin/views/responses.ts`, `src/api/transport.ts`
- Modify: `vite.config.ts` (`build.rollupOptions.input = { main: "index.html", admin: "admin/index.html" }`), `src/api/client.ts` (używa `transport.ts`; zachowanie bez zmian — istniejące testy klienta muszą przejść)
- Test: `src/admin/summary.test.ts`, `src/admin/session.test.ts`, `src/admin/slots.test.ts`, `src/admin/api.test.ts`, `src/admin/views/guest-form.test.ts`

**Interfaces:**
- Consumes: protokół z Task 12; `config` (`src/config`), `RsvpResponse` (`src/api/types.ts`).
- Produces (dla Task 14):
  - `type AdminInvitation`, `type AdminInvitationInput` (jak w Task 12) w `src/admin/api.ts`
  - `createAdminApi(apiUrl: string | null, fetchImpl?: typeof fetch): AdminApi` — `login(password) → {token, expiresAt}`, `list(token) → {invitations, eventCode, generatedAt}`, `save(token, input) → AdminInvitation`, `remove(token, code) → void`, `history(token, code) → {submittedAt, response}[]`; każde żądanie z `cache: "no-store"`; błędy `AdminError` z `kind: "unauthorized"|"rate_limited"|"invalid"|"network"|"server"` i `message`. `apiUrl === null` → atrapa w pamięci (`mock.ts`), która przyjmuje **dowolne hasło ≥ 12 znaków** (żadnego hasła w kodzie) i ma 6 przykładowych zaproszeń w różnych stanach (będą / nie będą / bez odpowiedzi / z autobusem i przystankiem / bez przystanku / z noclegiem i uwagami).
  - `summarize(invs: AdminInvitation[]): Summary` w `src/admin/summary.ts`:
    `{ invitations, invitedPersons, plusOneAllowed, attending, companions, totalAttending, declined, pendingInvitations, pendingPersons, bus: { total, byStop: { stop: string; seats: number; who: string[] }[] }, lodging: { total, list: { envelopeName: string; persons: number; notes: string }[] }, remarks: { envelopeName: string; text: string }[], lastResponseAt: string | null }`
    Reguły: osoby = niepuste sloty; `attending`/`declined` = osoby z `attendance` true/false w aktualnej odpowiedzi; `companions` = odpowiedzi z niepustym `companion` i ≥ 1 obecną osobą; `totalAttending = attending + companions`; bez odpowiedzi → `pendingInvitations`/`pendingPersons`; autobus tylko `bus.wanted`, `stop` null → etykieta `"bez przystanku"`; `byStop` posortowane alfabetycznie (pl); nocleg tylko `lodging.wanted`; `remarks` z niepustego `notes` odpowiedzi.
  - `addPersonSlot(slots: string[]): number` (indeks pierwszego pustego albo -1), `removePersonSlot(slots: string[], i: number): string[]` (czyści slot, nie przesuwa) w `src/admin/slots.ts`
  - `loadSession(now: number): string | null`, `saveSession(token: string, expiresAt: number): void`, `clearSession(): void` (klucz `np-admin-session`, try/catch na `localStorage`)
  - `mountAdmin(root: HTMLElement, opts: { api: AdminApi; now?: () => number }): void` w `src/admin/main.ts`; widoki przez hash: `#podsumowanie` (domyślny), `#goscie`, `#odpowiedzi`.

- [ ] **Step 1: Failing testy:**
  - `summary.test.ts` na danych z 4 zaproszeń (2 osoby + companion, wszyscy będą, autobus 3 miejsca „Oleśnica”; 1 osoba nie będzie; 3 osoby bez odpowiedzi; 1 osoba będzie, autobus 1 miejsce bez przystanku, nocleg 1 os. z uwagą „pokój na parterze”) → `attending 3`, `companions 1`, `totalAttending 4`, `declined 1`, `pendingInvitations 1`, `pendingPersons 3`, `bus.total 4`, `byStop` = `[{stop:"bez przystanku",seats:1,…},{stop:"Oleśnica",seats:3,…}]`, `lodging.total 1`, `remarks` z „pokój na parterze” tylko gdy to `notes` odpowiedzi
  - `slots.test.ts`: `addPersonSlot(["A","","C","","","","",""])` → 1; `removePersonSlot(["A","B","C",…], 1)` → `["A","","C",…]` (Review Focus 8)
  - `session.test.ts`: wygasły token → `null`; `localStorage.setItem` rzuca → `saveSession` nie rzuca
  - `api.test.ts` (podstawiony `fetch`): odpowiedź `{ok:false,error:"unauthorized"}` → `AdminError("unauthorized")`; błąd sieci → `"network"`; `invalid` przenosi `message`
  - `guest-form.test.ts` (jsdom): usunięcie osoby 2 i zapis wysyła `slots` z pustym indeksem 1; pusta nazwa na kopercie blokuje zapis z komunikatem; edycja zaproszenia z odpowiedzią pokazuje ostrzeżenie
  - `mountAdmin` (jsdom, atrapa API): `list` rzuca `unauthorized` → sesja wyczyszczona, widoczny formularz logowania (Review Focus 6)
- [ ] **Step 2:** `npx vitest run src/admin src/api` → FAIL.
- [ ] **Step 3: Implementacja.** `admin/index.html` z `noindex, nofollow`, tytuł „Panel — Natalia & Piotr”. Widoki wg spec panelu (szkic w sekcji „Widoki panelu”): kafle liczb + listy; lista gości z wyszukiwaniem (nazwa na kopercie i imiona, bez polskich znaków też trafia: „Lukasz” znajduje „Łukasz”), filtry Wszyscy / Bez odpowiedzi / Będą / Nie będą, „+ Dodaj”, akcje: Edytuj, Kopiuj link (Task 14 dostarczy `inviteLink`; do tego czasu link z `location.origin`), Historia, Usuń z potwierdzeniem; formularz w oknie (`<dialog>` z fallbackiem — Safari 15.4+) ze slotami; widok Odpowiedzi (najnowsze pierwsze). Po zapisie/usunięciu ponowne `list`. Logowanie: pole hasła `autocomplete="current-password"`, komunikaty dla `unauthorized` („Nieprawidłowe hasło”) i `rate_limited`.
- [ ] **Step 4:** `npx vitest run src/admin src/api` → PASS; `npm test`, `npm run typecheck`, `npm run build` (w `dist/` jest `admin/index.html`, a bundel strony gości nie zawiera kodu panelu — sprawdź brak napisu „Panel — Natalia” w plikach JS strony gości).
- [ ] **Step 5:** Wizualnie w Chrome (atrapa, `npm run dev` na porcie innym niż 5173): `/admin/` — logowanie, podsumowanie, goście, formularz, odpowiedzi, historia przy 384×832 i 1366×768; brak poziomego przewijania. Commit: `feat: panel administratora — goście i podsumowanie`.

---

### Task 14: Panel — linki, kody QR, raport i eksport CSV

**Files:**
- Create: `src/admin/links.ts`, `src/admin/qr.ts`, `src/admin/csv.ts`, `src/admin/views/report.ts`, `src/admin/report.css`
- Modify: `src/config/wedding.json` (`"siteUrl": null`), `src/config/types.ts`, `src/config/load.ts` (`siteUrl: string | null`, bez końcowego `/`), `src/admin/views/guests.ts` (akcje QR, ZIP, QR stołowy), `src/admin/main.ts` (przycisk Raport), `package.json` (`dependencies`: `qrcode`, `fflate`; `devDependencies`: `@types/qrcode`) — **bez** commitowania niezatwierdzonej linii użytkownika `"dev:lan"`
- Test: `src/admin/links.test.ts`, `src/admin/qr.test.ts`, `src/admin/csv.test.ts`, `src/config/load.test.ts`

**Interfaces:**
- Consumes: `AdminInvitation`, `summarize`, `Summary` (Task 13), `config.siteUrl`.
- Produces:
  - `siteBase(siteUrl: string | null, loc: { origin: string; hostname: string }): { base: string; local: boolean }` — `siteUrl` ma pierwszeństwo; `local` = host lokalny
  - `isLocalHost(hostname: string): boolean` — `localhost`, `127.0.0.1`, `[::1]`/`::1`, `*.local`, `10.*`, `192.168.*`, `172.16–31.*`
  - `inviteLink(base: string, code: string): string` → `${base}/?z=${code}`; `eventLink(base, eventCode)` → `${base}/?g=${eventCode}`
  - `slug(name: string): string` (polskie znaki → ASCII, małe litery, `-`), `qrFileName(code, envelopeName): string` → `${code}_${slug(envelopeName)}.svg`
  - `qrSvg(text: string): Promise<string>` (`qrcode.toString`, `type:"svg"`, `margin: 2`, `color.dark = "#4a0e17"` = `--color-ink`, `color.light = "#ffffff"`), `qrPng(text: string): Promise<Blob>`, `qrZip(items: {name: string; svg: string}[]): Blob` (`fflate.zipSync`)
  - `toCsv(invs: AdminInvitation[]): string` — `"﻿"` + wiersze rozdzielone `\r\n`, separator `;`, pola z `;`, `"`, `\n` w cudzysłowie z podwojonym `"`; kolumny: `Kod;Na kopercie;Osoby;Status;Będą;Nie będą;Osoba towarzysząca;Autobus;Miejsca;Przystanek;Nocleg;Osoby nocleg;Uwagi nocleg;Uwagi;Data odpowiedzi;Link`
  - `renderReport(root: HTMLElement, invs: AdminInvitation[], generatedAt: Date): void`

- [ ] **Step 1: Failing testy:**
  - `links.test.ts`: `siteBase(null, {origin:"http://localhost:5173", hostname:"localhost"})` → `{base:"http://localhost:5173", local:true}`; `siteBase("https://nataliaipiotrek.pl/", …)` → `{base:"https://nataliaipiotrek.pl", local:false}`; `isLocalHost("192.168.1.20")` → true, `("nataliaipiotrek.pl")` → false; `inviteLink("https://x.pl","K7M2PQX")` → `"https://x.pl/?z=K7M2PQX"`
  - `qr.test.ts`: `slug("Kochani Ania i Łukasz")` → `"kochani-ania-i-lukasz"`; `qrFileName("K7M2PQX","Kochani Anna i Tomek")` → `"K7M2PQX_kochani-anna-i-tomek.svg"`; `qrSvg("https://x.pl/?z=K7M2PQX")` zawiera `<svg` i `#4a0e17`; `qrZip` z 2 plikami → `Blob` > 0
  - `csv.test.ts`: zaczyna się od BOM; nazwa `Kochani "Ania"; Łukasz` → pole `"Kochani ""Ania""; Łukasz"`; uwagi z `\n` w cudzysłowie; zaproszenie bez odpowiedzi → `Status` = `Bez odpowiedzi` (Review Focus 10)
  - `load.test.ts`: `siteUrl` z końcowym `/` znormalizowany; brak pola → `null`
- [ ] **Step 2:** `npx vitest run src/admin src/config` → FAIL.
- [ ] **Step 3: Implementacja.** W widoku Gości: „Kopiuj link” (gdy `local` — kopiuje z ostrzeżeniem „Ten link działa tylko na tym komputerze — ustaw adres strony”), „QR” pokazuje podgląd w oknie i przyciski SVG/PNG — **zablokowane, gdy `local`**, z tekstem „Ustaw adres strony (siteUrl), zanim wydrukujesz kody” (Review Focus 10); „Pobierz wszystkie QR (ZIP)”; „QR na stoły” z `eventCode` (wyłączony, gdy `null`). Raport (`#raport`): nagłówek „Natalia & Piotr · 18.08.2028 · stan na <data godzina>”, liczby z `summarize`, sekcje Będą / Nie będą / Bez odpowiedzi / Autobus (wg przystanków, z sumami) / Nocleg / Uwagi gości; przyciski „Drukuj / Zapisz jako PDF” (`window.print()`) i „Pobierz Excel (CSV)” (plik `goscie-<RRRR-MM-DD>.csv`); `@media print`: A4, bez nawigacji i przycisków, `break-inside: avoid` dla wierszy, czarny tekst na białym.
- [ ] **Step 4:** `npx vitest run src/admin src/config` → PASS; `npm test`, `npm run typecheck`, `npm run build`.
- [ ] **Step 5:** Wizualnie w Chrome (atrapa): podgląd QR (zeskanuj zrzut dekoderem albo `jsQR` w skrypcie weryfikacyjnym poza repo — link się zgadza), raport na ekranie i podgląd wydruku (emulacja `print` przez DevTools `Emulation.setEmulatedMedia`) przy 384×832 i 1366×768; otwórz CSV jako tekst i sprawdź BOM/separator. Commit: `feat: panel — QR, raport i eksport`.
