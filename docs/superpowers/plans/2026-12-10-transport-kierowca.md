# Transport w panelu i strona kierowcy — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Przystanki autobusu zarządzane w panelu (zakładka „Transport”), lista z serwera w RSVP gościa i strona `/kierowca/` na linku z kluczem.

**Architecture:** Dokument z wersją w karcie arkusza „Transport” (wzór planera: `readJsonDoc_` / `saveVersionedDoc_`). Serwer dokleja `stops` do zaproszenia i sprawdza wybór gościa. Kierowca ma operację `driver` z kluczem `DRIVER_KEY` (wzór DJ-a), a panel ten klucz tworzy i zmienia.

**Tech Stack:** Vite 8 + TypeScript (strict), vitest + jsdom, Google Apps Script (ES5: `Logic.js` czyste, `Code.js` I/O).

**Spec:** `docs/superpowers/specs/2026-12-10-transport-kierowca-design.md`

## Global Constraints

- `Logic.js` i `Code.js` w ES5 (bez `let/const`, strzałek, szablonów); nowe funkcje `Logic.js` eksportowane w `module.exports`.
- Do 20 przystanków; nazwa 1–100 znaków (`MAX_NAME`), bez spacji na brzegach, unikalna bez względu na wielkość liter; id `/^[A-Za-z0-9_-]{1,20}$/` unikalne; `time` `HH:MM` 00:00–23:59 albo null; `lat` ∈ [-90, 90], `lng` ∈ [-180, 180], oba liczby albo oba null.
- Odpowiedzi gości nadal trzymają **nazwę** przystanku (`bus.stop`); format arkusza „Odpowiedzi” bez zmian.
- DOM tylko przez `h()` (textContent), bez `innerHTML`.
- Teksty po polsku w `copy.ts` danego modułu. Komunikaty serwera: „Transport jest za duży”, „Wybierz przystanek z listy”.
- Strona kierowcy: `noindex, nofollow`, bez danych przy złym kluczu („Nieprawidłowy link kierowcy”).
- Linki nawigacji: `https://www.google.com/maps/dir/?api=1&...` bez klucza API; „Cała trasa” tylko przy ≤ 3 punktach pośrednich (limit Google Maps URLs w przeglądarkach mobilnych), czyli ≤ 4 przystankach.
- Nie commitować linii `dev:lan` w `package.json`.

## Review Focus

1. Zmiana nazwy przystanku po zapisach gości — te osoby muszą być widoczne (panel i kierowca) jako „spoza listy”, nikt nie znika.
2. Transport jeszcze niezapisany (`stops: null`) — gość widzi listę z `wedding.json`, RSVP przechodzi jak dziś, kierowca widzi osoby jako „spoza listy”.
3. Gość z formularzem otwartym przed usunięciem przystanku — serwer odrzuca z „Wybierz przystanek z listy”, formularz nie traci reszty odpowiedzi.
4. Dwie osoby edytują transport naraz — `conflict`, nie ciche nadpisanie.
5. Link kierowcy po „Nowy link” — stary klucz od razu dostaje `forbidden`.

---

### Task 1: Serwer — transport, kierowca, przystanki w zaproszeniu

**Files:**
- Modify: `apps-script/Logic.js` (nowe funkcje przed `module.exports`, eksport), `apps-script/Code.js`, `apps-script/README.md`
- Test: `apps-script/Logic.test.ts`, `apps-script/Code.test.ts`

**Interfaces:**
- Produces (Logic.js):
  - `TRANSPORT_MAX_STOPS = 20`
  - `validateTransportDoc(doc) -> string | null` — doc `{ version: int ≥ 0, stops: Stop[] }`.
  - `driverManifest(stops: Stop[], invitations: {envelopeName, response}[]) -> Entry[]`, gdzie
    `Entry = { kind: "stop"|"unknown"|"none", id: string|null, name: string|null, time, lat, lng, seats: number, who: {name: string, seats: number}[] }`.
    Kolejność: wszystkie przystanki z `stops` (także z 0 osób), potem `unknown` po jednym na nazwę spoza listy (sortowane `localeCompare(…, "pl")`), na końcu `none` tylko gdy seats > 0. Liczy się odpowiedź z `response.bus.wanted === true`.
  - `validateResponse(r, inv)`: gdy `inv.stops` jest tablicą, `r.bus.wanted` i `r.bus.stop != null`, a nazwy nie ma wśród `inv.stops[].name` → `"Wybierz przystanek z listy"`. `stop: null` przechodzi jak dziś.
- Produces (Code.js protokół):
  - `findInvitation_` ustawia `inv.stops = [{name, time}] | null` (z dokumentu „Transport”) — trafia do `GET action=invitation` i do `handleRsvp_`.
  - admin `transportGet` → `{ ok, doc: TransportDoc | {version:0, stops:null}, driverKey: string|null }`
  - admin `transportSave {doc}` → `{ ok, doc: {...doc, version: doc.version+1} }` | `invalid` | `conflict`
  - admin `driverKeyNew` → `{ ok, driverKey }` (nowy `generateCode(new Set(), Math.random, DJ_KEY_LENGTH)` w `DRIVER_KEY`)
  - `POST {action:"driver", key}` → `forbidden` | `{ ok, stops: Entry[] }`

- [ ] **Step 1: Testy `validateTransportDoc`** w `Logic.test.ts`: poprawny dokument (2 przystanki, jeden bez czasu i współrzędnych) → null; `it.each` odrzuceń: brak `stops`, `version` -1, 21 przystanków, złe id, powtórzone id, pusta nazwa, nazwa ze spacją na brzegu, nazwa 101 znaków, „Rynek” i „rynek”, czas „24:00”, czas „9:00”, sam `lat`, `lat` 91, `lng` „17” (tekst).
- [ ] **Step 2: Testy `driverManifest`**: dwa przystanki + odpowiedzi: na przystanek 1 (2 miejsca), na nazwę spoza listy „Stary” (1), bez przystanku (3), `bus.wanted: false` (pominięta), `response: null` (pominięta). Oczekiwane: `[stop A seats 2 who [{name, seats:2}], stop B seats 0 who [], unknown "Stary" 1, none 3]`.
- [ ] **Step 3: Test `validateResponse`** z `inv.stops = [{name:"A", time:null}]`: stop „B” → „Wybierz przystanek z listy”; stop „A” → null; stop null → null; `inv.stops` brak → stop „B” przechodzi (jak dziś).
- [ ] **Step 4: Uruchom** `npx vitest run apps-script/Logic.test.ts` — Expected: FAIL (funkcje nie istnieją / brak reguły).
- [ ] **Step 5: Zaimplementuj** w `Logic.js` (użyj `plannerId_` do id, `MAX_NAME`), eksportuj.
- [ ] **Step 6: Uruchom** `npx vitest run apps-script/Logic.test.ts` — Expected: PASS.
- [ ] **Step 7: Testy `Code.test.ts`** (wzorem testów planera i DJ-a): `transportGet/transportSave/driverKeyNew` w pętli „bez tokena → unauthorized”; `transportGet` pusty → `{version:0, stops:null}`, `driverKey: null`; save v0 → v1, ponowny save z v0 → `conflict`; zły dokument → `invalid`; za duży → `{ok:false, error:"invalid", message:"Transport jest za duży"}`; `driverKeyNew` zwraca klucz, `transportGet` go oddaje; `driver` bez `DRIVER_KEY` → forbidden, ze złym kluczem → forbidden, po `driverKeyNew` stary klucz → forbidden, dobry → `stops` z manifestem; `invitation` zwraca `stops: null` bez karty i `[{name, time}]` po zapisie (bez `lat/lng`); RSVP z przystankiem spoza zapisanej listy → błąd „Wybierz przystanek z listy”.
- [ ] **Step 8: Uruchom** `npx vitest run apps-script/Code.test.ts` — Expected: FAIL.
- [ ] **Step 9: Zaimplementuj** w `Code.js`: `SHEET_TRANSPORT = "Transport"`, `transportStops_()`, doklejenie w `findInvitation_`, `adminTransportSave_` (jak `adminPlannerSave_`), trzy przypadki w `handleAdmin_`, `handleDriver_` (klucz jak `handleDj_`; lista zaproszeń jak w `adminList_` — wydziel wspólny odczyt `{envelopeName, response}` zamiast kopiować), `body.action === "driver"` w `doPost`, komentarz protokołu na górze pliku.
- [ ] **Step 10: Uruchom** `npx vitest run apps-script` — Expected: PASS (także dotychczasowe testy planera, planu sali, DJ-a).
- [ ] **Step 11: README** — w sekcji 6 akapit: Transport wymaga nowej wersji wdrożenia; karta „Transport” powstaje przy pierwszym zapisie; link kierowcy tworzy się w panelu.
- [ ] **Step 12: Commit** `feat(transport): serwer — przystanki, strona kierowcy, walidacja RSVP`

### Task 2: Strona gości — przystanki z serwera

**Files:**
- Modify: `src/api/types.ts`, `src/api/mock.ts`, `src/rsvp/form.ts`, `src/page/render.ts`
- Test: `src/rsvp/form.test.ts`, `src/app.test.ts`

**Interfaces:**
- Consumes: `invitation.stops` z Task 1.
- Produces: `export interface StopOption { name: string; time: string | null }` w `src/api/types.ts`; `Invitation.stops?: StopOption[] | null`; `RsvpOptions.stops: StopOption[]`.

- [ ] **Step 1: Testy `form.test.ts`**: opcja przystanku z czasem ma tekst „14:00 — Wrocław” i `value` „Wrocław”; bez czasu tekst = nazwa; zapisana odpowiedź z przystankiem spoza listy → select pusty, wysłanie pokazuje błąd `copy.rsvp.errStop`, `api.submit` niewywołane.
- [ ] **Step 2: Test `app.test.ts`**: zaproszenie z `stops: [{name:"Z serwera", time:"10:00"}]` → lista w karcie autobusu (`#autobus .garden-card__list li`) i opcje formularza pokazują „Z serwera”, nie przystanki z configu; `stops: null` → przystanki z configu.
- [ ] **Step 3: Uruchom** `npx vitest run src/rsvp/form.test.ts src/app.test.ts` — Expected: FAIL.
- [ ] **Step 4: Zaimplementuj**: typy; `form.ts` przyjmuje `StopOption[]`, do `validate` przekazuje nazwy; `render.ts` — `stopsFor(inv) = inv.stops ?? cfg.bus.stops.map(name => ({ name, time: null }))`, w `setRsvp` dla `form` podmienia listę w karcie autobusu (zachowaj referencje do `ul` i podtytułu; pusta lista ukrywa oba) i przekazuje `stopsFor` do `mountRsvp`. `mock.ts`: zaproszenie z autobusem dostaje dwa przystanki z godzinami (14:00, 14:40).
- [ ] **Step 5: Uruchom** `npx vitest run src/rsvp src/app.test.ts` — Expected: PASS.
- [ ] **Step 6: Commit** `feat(transport): RSVP bierze przystanki z serwera`

### Task 3: Panel — dane, API, pomocnicze funkcje

**Files:**
- Create: `src/admin/transport.ts`, `src/lib/maps.ts`
- Modify: `src/admin/types.ts`, `src/admin/api.ts`, `src/admin/mock.ts`
- Test: `src/admin/transport.test.ts`, `src/lib/maps.test.ts`, `src/admin/api.test.ts`

**Interfaces:**
- Consumes: protokół z Task 1.
- Produces:
  - `types.ts`: `TransportStop { id, name, time: string|null, lat: number|null, lng: number|null }`, `TransportDoc { version: number; stops: TransportStop[] | null }`; `AdminApi.transportGet(token): Promise<{ doc: TransportDoc; driverKey: string | null }>`, `transportSave(token, doc: TransportDoc & {stops: TransportStop[]}): Promise<TransportDoc>` (conflict → `AdminError("conflict")`), `driverKeyNew(token): Promise<string>`.
  - `transport.ts`:
    - `parsePlace(text: string): { lat: number; lng: number } | null | "short-link" | "invalid"` — puste → null; „51.0989, 17.0364” / „51.0989,17.0364”; link z `@lat,lng` albo `q=lat,lng` / `query=lat,lng`; `maps.app.goo.gl` / `goo.gl/maps` → `"short-link"`; reszta lub poza zakresem → `"invalid"`.
    - `stopGroups(stops: TransportStop[] | null, invs: AdminInvitation[]): Group[]` z `Group = { kind: "stop"|"unknown"|"none"; stop: TransportStop | null; name: string | null; seats: number; who: { name: string; seats: number }[] }` — te same reguły co `driverManifest` (Task 1).
    - `starterStops(names: string[], newId: () => string): TransportStop[]`.
    - `driverLink(base: string, key: string): string` → `${base}/kierowca/?k=${encodeURIComponent(key)}`.
  - `src/lib/maps.ts`: `MAX_WAYPOINTS = 3`; `navUrl(p: { lat: number|null; lng: number|null; name: string }): string` (współrzędne albo nazwa jako `destination`); `routeUrl(points: {lat,lng,name}[]): string | null` — origin = pierwszy, destination = ostatni, waypoints = środek rozdzielone `|`; null gdy < 2 punkty albo waypoints > `MAX_WAYPOINTS`.

- [ ] **Step 1: Testy `maps.test.ts`**: `navUrl` ze współrzędnymi → `…&destination=51.1%2C17.03`; bez → zakodowana nazwa; `routeUrl` 2 punkty bez waypoints; 5 punktów (3 waypoints) → link; 6 punktów → null; 1 punkt → null.
- [ ] **Step 2: Testy `transport.test.ts`**: `parsePlace` — oba formaty współrzędnych, `https://www.google.com/maps/@51.1,17.03,15z`, `https://maps.google.com/?q=51.1,17.03`, `https://maps.app.goo.gl/abc` → "short-link", „Rynek” → "invalid", „95, 17” → "invalid", „ ” → null; `stopGroups` — ten sam przypadek co Task 1 Step 2 (wynik równoważny); `stops: null` → wszystkie nazwy jako `unknown`; `driverLink` koduje klucz.
- [ ] **Step 3: Test `api.test.ts`**: protokół `transportGet/transportSave/driverKeyNew` (op, token, doc), `conflict` → `AdminError("conflict")`; atrapa: zapis podbija wersję, stara wersja → conflict, `driverKeyNew` zmienia klucz.
- [ ] **Step 4: Uruchom** `npx vitest run src/lib/maps.test.ts src/admin/transport.test.ts src/admin/api.test.ts` — Expected: FAIL.
- [ ] **Step 5: Zaimplementuj** (atrapa startuje z `{version:0, stops:null}` i `driverKey: null`; `unavailableAdminApi` i `lazyMockAdminApi` dostają nowe metody).
- [ ] **Step 6: Uruchom** te same testy i `npm run typecheck` — Expected: PASS, 0 błędów.
- [ ] **Step 7: Commit** `feat(transport): API panelu, grupowanie przystanków, linki map`

### Task 4: Panel — zakładka „Transport”

**Files:**
- Create: `src/admin/views/transport.ts`
- Modify: `src/admin/main.ts`, `src/admin/copy.ts`, `src/admin/admin.css`
- Test: `src/admin/views/transport.test.ts`, `src/admin/main.test.ts`

**Interfaces:**
- Consumes: Task 3 (`stopGroups`, `parsePlace`, `starterStops`, `driverLink`, API).
- Produces: `createTransportView(o: { load(): Promise<{doc, driverKey}>; save(doc): Promise<TransportDoc>; newKey(): Promise<string>; starterNames: string[]; destination: string | null; base: string; notify(msg: string): void }): { el: HTMLElement; update(invs: AdminInvitation[]): void }` — ten sam szkielet co `createPlannerView` (busy, `commit`, `inline` z „Odśwież” przy conflict, `formModal` zostaje otwarty przy błędzie, id tworzone raz na formularz).

- [ ] **Step 1: Testy `transport.test.ts`** (atrapa API z `mock.ts`, wzór `planner.test.ts`):
  - pusty transport → przycisk „Zacznij od listy ze strony” wstawia `starterNames` w kolejności;
  - dodanie przystanku z miejscem „51.1, 17.03” i czasem „14:00” zapisuje `{lat:51.1, lng:17.03, time:"14:00"}`; miejsce `maps.app.goo.gl/x` → komunikat o współrzędnych, formularz otwarty, brak zapisu;
  - ↑/↓ zmienia kolejność w zapisanym dokumencie; usunięcie pyta o potwierdzenie;
  - liczba osób i nazwy z kopert przy przystanku (`data-stop`), grupa „spoza listy” (`data-unknown`) z ostrzeżeniem, „Bez przystanku: N os.”;
  - zmiana nazwy przystanku z przypisanymi osobami pokazuje ostrzeżenie w formularzu;
  - `conflict` przy zapisie → komunikat z „Odśwież”;
  - link kierowcy: brak klucza → „Utwórz link”; po kliknięciu pokazuje `…/kierowca/?k=KLUCZ`; „Nowy link” pyta o potwierdzenie i zmienia klucz.
- [ ] **Step 2: Test `main.test.ts`**: `#transport` pokazuje zakładkę „Transport” między „Plan sali” a „Planer”.
- [ ] **Step 3: Uruchom** `npx vitest run src/admin/views/transport.test.ts src/admin/main.test.ts` — Expected: FAIL.
- [ ] **Step 4: Zaimplementuj** widok, `View` `"transport"` w `main.ts` (`transportView ??= …`, reset przy wylogowaniu, `starterNames: config.bus.stops`, `destination: config.ceremony?.name ?? config.reception.name`, `base: currentSite().base`), teksty `t.nav.transport` i `t.transport` w `copy.ts`, style w `admin.css` (wzór `.adm-planner`).
- [ ] **Step 5: Uruchom** `npm test` i `npm run typecheck` — Expected: wszystko PASS, 0 błędów.
- [ ] **Step 6: Commit** `feat(transport): zakładka Transport w panelu`

### Task 5: Strona kierowcy `/kierowca/`

**Files:**
- Create: `kierowca/index.html`, `src/driver/api.ts`, `src/driver/mock.ts`, `src/driver/view.ts`, `src/driver/main.ts`, `src/driver/driver.css`
- Modify: `vite.config.ts` (input `driver: "kierowca/index.html"`, tytuł „Kierowca — …”, tylko ikony w head jak DJ)
- Test: `src/driver/view.test.ts`

**Interfaces:**
- Consumes: `POST {action:"driver", key}` (Task 1), `navUrl`/`routeUrl` (Task 3), `config.ceremony`, `config.reception`, `config.bus.info`, `config.date`.
- Produces: `createDriverApi(apiUrl, fetchImpl?)` z `list(key): Promise<DriverEntry[]>` i `DriverError("forbidden"|"network"|"server")` (wzór `src/dj/api.ts`, atrapa leniwie w DEV); `mountDriver(root, api, search, cfg)`; `renderRoute(el, entries, cfg)`.

- [ ] **Step 1: Testy `view.test.ts`**:
  - brak `?k=` → „Brak klucza kierowcy”; `forbidden` → „Nieprawidłowy link kierowcy”, żadnych nazwisk w DOM;
  - przystanki po kolei z czasem, liczbą osób i „Kowalscy — 2”; pozycja `unknown` z ostrzeżeniem „Stary przystanek”; „Bez przystanku: 3 os.”;
  - „Nawiguj” przy przystanku ze współrzędnymi → `navUrl`; ostatnie punkty: kościół i „Po ceremonii: kościół → sala”; bez `ceremony` → tylko sala, bez wiersza „Po ceremonii”; tekst `bus.info` jako „Powroty”;
  - „Cała trasa” obecna przy 2 przystankach (cel = kościół), nieobecna przy 5;
  - „Odśwież” wczytuje dane ponownie; błąd sieci zostawia poprzednią listę z komunikatem „brak połączenia”.
- [ ] **Step 2: Uruchom** `npx vitest run src/driver` — Expected: FAIL.
- [ ] **Step 3: Zaimplementuj** pliki (wejście jak w `src/dj/main.ts`: bez auto-odświeżania, `config.apiUrl === null` poza DEV → „Strona nie jest jeszcze podłączona.”), `kierowca/index.html` kopią `dj/index.html` (`noindex, nofollow`, `#driver`), wpis w `vite.config.ts`.
- [ ] **Step 4: Uruchom** `npm test`, `npm run typecheck` i `npm run build` — Expected: PASS, 0 błędów, w `dist/kierowca/index.html` jest `noindex`.
- [ ] **Step 5: Sprawdź w Chrome** (serwer dev): panel `#transport` i `/kierowca/?k=TEST` (atrapa kierowcy przyjmuje każdy niepusty klucz) na ~384 px i na komputerze — brak poziomego przewijania, przyciski nawigacji czytelne.
- [ ] **Step 6: Commit** `feat(transport): strona kierowcy`
