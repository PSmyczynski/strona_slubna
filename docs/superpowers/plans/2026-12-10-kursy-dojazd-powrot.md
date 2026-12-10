# Kursy autobusu: dojazd i powrót — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transport jako lista kursów (dojazd/powrót) z własnymi przystankami, miejscem, limitem miejsc; gość wybiera dojazd i powrót; panel przenosi gości; kierowca widzi każdy kurs.

**Architecture:** Dokument „Transport” zmienia kształt z `{stops}` na `{courses}` (stary czytany przez `normalizeTransportDoc`). Logika czysta w `apps-script/Logic.js` (ES5) z lustrem TS w `src/lib/courses.ts`, z którego korzystają formularz gościa i panel. Odpowiedź gościa wskazuje kurs/przystanek po id, serwer dopisuje czytelną etykietę.

**Tech Stack:** TypeScript strict + Vite, vitest + jsdom, Google Apps Script (ES5, `module.exports` w Logic.js).

**Spec:** `docs/superpowers/specs/2026-12-10-kursy-dojazd-powrot-design.md`

## Global Constraints

- Apps Script w ES5 (`var`, `function`, bez strzałek / template literali) — jak reszta `apps-script/`.
- Pliki w większości CRLF — edycje zachowują istniejący EOL.
- DOM tylko przez `h()` (textContent), bez innerHTML.
- Nie commitować linii `dev:lan` w `package.json`.
- Limity: 8 kursów, 20 przystanków na kurs, `seats` całkowite 1–100 albo null, `place.name` 1–100 znaków, id `/^[A-Za-z0-9_-]{1,20}$/` unikalne w całym dokumencie.
- Komunikaty serwera: „Wybierz przystanek z listy” (zmieniony kurs/przystanek), „Brak wolnych miejsc w tym kursie — wybierz inny”.
- Nowe kolumny arkusza „Odpowiedzi” na końcu: „Powrót”, „Miejsca powrót”, „Kurs powrotny” (za „Osoby poprawiny”).
- Teksty po polsku, w `src/copy.ts` (gość) i `src/admin/copy.ts` (panel).

## Review Focus

1. Stara odpowiedź (`bus.stop` = nazwa, bez `course`) przy zapisanym nowym dokumencie — liczy się w zajętości i u kierowcy, a gość może ją otworzyć i wysłać bez błędu (formularz mapuje nazwę na id).
2. Gość już na kursie przepełnionym przez panel zmienia tylko uwagi — zapis przechodzi (limit sprawdzany tylko dla przyrostu miejsc na kursie).
3. Zmiana kursu powrotu w formularzu czyści przystanek spoza nowego kursu; wysyłka nie niesie przystanku innego kursu.
4. Transport niezapisany (`doc` null) — formularz i karta „Autobus” działają jak dziś (lista z `wedding.json`), bez pytania o powrót.
5. `busMove` gościa bez odpowiedzi / bez autobusu / na kurs złego kierunku — czytelny błąd, nic nie zapisane.

---

### Task 1: Logika kursów (Logic.js + lustro TS)

**Files:**
- Modify: `apps-script/Logic.js` (sekcja transportu od `TRANSPORT_MAX_STOPS`, `validateResponse`, `normalizeResponse`, `responseToRow`, `module.exports`)
- Create: `src/lib/courses.ts`, `src/lib/courses.test.ts`
- Test: `apps-script/Logic.test.ts`

**Interfaces:**
- Produces (Logic.js, eksportowane):
  - `normalizeTransportDoc(doc) -> {version, courses: Course[]|null} | null` — `{stops:[...]}` → `courses:[{id:"dojazd", dir:"there", time:null, seats:null, place:null, stops}]`; `stops:null`/brak → `courses:null`; null → null.
  - `validateTransportDoc(doc) -> string|null` — nowy kształt, limity z Global Constraints.
  - `resolveBus(b, doc, dir) -> {course: Course, stop: Stop|null} | null` — `dir` "there"/"back"; `b.course` → po id; bez `course` i `dir==="there"` → pierwszy kurs dojazdu z przystankiem o nazwie `b.stop`; brak dopasowania → null.
  - `busLabel(course, stop) -> string` — `"14:00 · Wrocław, Dworzec"`; bez godziny przystanku sama nazwa; bez przystanku `"Kurs 1:00"`/`"Dojazd"`.
  - `courseLoad(doc, invitations, exceptCode) -> {[courseId]: seats}` — bieżące odpowiedzi (`inv.response`), oba kierunki, przez `resolveBus`.
  - `seatProblem(doc, invitations, code, r) -> string|null` — dla `r.bus` i `r.busBack`: odrzuca, gdy `seats > ownPrev` na tym kursie i `load(bez code) + seats > course.seats`.
  - `validateResponse(r, inv, doc)` — trzeci argument (znormalizowany dokument albo null) zastępuje `inv.stops`.
  - `normalizeResponse(r, inv, doc)` — dopisuje `label` do `bus`/`busBack`; `busBack` null, gdy nikt nie jest obecny albo `!inv.bus`.
  - `applyBusMove(resp, doc, dir, courseId, stopId) -> {response} | {error}`.
  - `driverManifest(doc, invitations) -> [{course: {id, dir, time, seats, place}, entries: Entry[]}]` + na końcu `{course: null, entries}` dla odpowiedzi spoza dokumentu (`unknown` z `label ?? stop`) — tylko gdy niepuste.
- Produces (TS `src/lib/courses.ts`): typy `Course`, `CourseStop`, `TransportDocV2`, `BusChoice = {wanted, seats, course?: string|null, stop: string|null, label?: string}`; funkcje `normalizeTransportDoc`, `resolveBus`, `busLabel`, `courseLoad` o tej samej semantyce (lustro, komentarz wskazuje Logic.js).

- [ ] **Step 1: Testy Logic (RED)** w `apps-script/Logic.test.ts`, nowe `describe`:
  - `normalizeTransportDoc`: stary `{version:3, stops:[s]}` → `{version:3, courses:[{id:"dojazd", dir:"there", time:null, seats:null, place:null, stops:[s]}]}`; `{version:0, stops:null}` → `courses:null`; nowy kształt bez zmian.
  - `validateTransportDoc`: 9 kursów → błąd; zduplikowane id przystanku w dwóch kursach → błąd; `seats: 0` i `101` → błąd; `dir:"x"` → błąd; poprawny dokument z kursem powrotu `place:{name:"Sala", lat:null, lng:null}` → null.
  - `validateResponse(r, inv, doc)`: kurs dojazdu wymagany przy `bus.wanted` (gdy są kursy dojazdu); `bus.stop` z kursu powrotu → „Wybierz przystanek z listy”; `busBack` przy `doc === null` → błąd; `busBack.course` kursu dojazdu → „Wybierz przystanek z listy”; `busBack.seats` > obecnych → „Nieprawidłowa liczba miejsc”; stara odpowiedź (`stop` nazwa, bez `course`) przy `doc` → „Wybierz przystanek z listy”; `doc === null` i nazwa z configu → null (jak dziś).
  - `seatProblem`: kurs `seats:4`, inny gość 3 miejsca, nowa odpowiedź 2 → „Brak wolnych miejsc w tym kursie — wybierz inny”; ten sam gość, poprzednio 2 na przepełnionym kursie, teraz 2 → null; stara odpowiedź innego gościa po nazwie liczy się do zajętości.
  - `normalizeResponse`: `bus.label === "14:00 · Wrocław, Dworzec"`, `busBack.label === "Kurs 01:00 · Kąty"` (format z `busLabel`).
  - `applyBusMove`: przeniesienie dojazdu na inny kurs → nowe `course/stop/label`, `seats` bez zmian, `movedBy:"panel"`; `dir:"back"` bez `busBack` przy `bus.wanted` → `busBack.seats === bus.seats`; kurs złego kierunku → `{error}`; brak `bus.wanted` → `{error}`.
  - `driverManifest`: dwa kursy powrotu → dwie sekcje w kolejności dokumentu; stara odpowiedź po nazwie trafia do kursu dojazdu; odpowiedź z usuniętym przystankiem → `unknown` z etykietą w tym kursie.
  - `responseToRow`: ostatnie 3 komórki `["TAK", 2, "Kurs 01:00 · Kąty"]`; kolumna „Przystanek” = etykieta dojazdu.
- [ ] **Step 2:** `npx vitest run apps-script/Logic.test.ts` — Expected: FAIL (funkcje niezdefiniowane / stare zachowanie).
- [ ] **Step 3:** Zaimplementuj w `Logic.js`; usuń stary `driverManifest(stops, …)` i sprawdzanie `inv.stops`. Etykieta w `responseToRow`: `safeCell(bus.label || bus.stop)`.
- [ ] **Step 4:** `npx vitest run apps-script/Logic.test.ts` — Expected: PASS.
- [ ] **Step 5: Lustro TS** — `src/lib/courses.test.ts` z tymi samymi przypadkami dla `normalizeTransportDoc`, `resolveBus`, `busLabel`, `courseLoad` (RED → implementacja → GREEN).
- [ ] **Step 6:** Commit `feat(transport): kursy dojazdu i powrotu — logika`.

### Task 2: Serwer (Code.js, Setup.js)

**Files:**
- Modify: `apps-script/Code.js` (`findInvitation_`, obsługa RSVP ~l.170–210, `handleAdmin_` przypadki transportu, `transportStops_`, `adminTransportSave_`, `handleDriver_`, komentarz protokołu)
- Modify: `apps-script/Setup.js` (`RESPONSE_HEADERS`), `apps-script/README.md`
- Test: `apps-script/Code.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces (protokół):
  - zaproszenie: `transport: {courses: [{id, dir, time, seats, free, placeName, stops:[{id,name,time}]}]} | null` (zamiast `stops`); `free` = `seats - load(bez tego kodu)`, min 0, null bez limitu; `placeName` = `place.name` albo nazwa z configu nie jest znana serwerowi → `null` (klient podstawia).
  - RSVP: `validateResponse(r, inv, doc)`; pod blokadą `seatProblem(doc, adminInvitations_(), code, r)` → `fail_("server", msg)`; `normalizeResponse(r, inv, doc)`.
  - admin `transportGet` → `{doc: normalizeTransportDoc(...) || {version:0, courses:null}, driverKey}`; `transportSave {doc}` zapisuje `{version+1, courses}`; nowy `busMove {code, dir, course, stop}` → `{ok:true}`, pod blokadą: bieżąca odpowiedź → `applyBusMove` → stary wiersz Aktualna=NIE + `appendRow(responseToRow(...))`; błędy `fail_("invalid", msg)`; brak odpowiedzi → `fail_("invalid", "Ten gość nie ma odpowiedzi")`.
  - `driver` → `{ok:true, courses: driverManifest(doc, adminInvitations_())}`.
- [ ] **Step 1: Testy (RED)** w `Code.test.ts`: zaproszenie ma `transport.courses[0].free === 1` przy limicie 4 i 3 zajętych przez inny kod; RSVP na pełny kurs → `ok:false` z komunikatem limitu, arkusz bez nowego wiersza; ta sama odpowiedź gościa na przepełnionym kursie → `ok:true`; RSVP z `busBack` → ostatnie 3 komórki wiersza; `busMove` → nowy wiersz Aktualna=TAK, stary NIE, JSON z `movedBy:"panel"`; `busMove` kursu złego kierunku → `ok:false`, bez zapisu; `transportGet` przy starym dokumencie zwraca `courses`; `driver` zwraca `courses`.
- [ ] **Step 2:** `npx vitest run apps-script` — Expected: FAIL.
- [ ] **Step 3:** Zaimplementuj; `RESPONSE_HEADERS` += `"Powrót", "Miejsca powrót", "Kurs powrotny"`. Sprawdź, czy `ensureSheet_` dopisuje brakujące nagłówki istniejącego arkusza — jeśli nie, README: „uruchom setup” jak przy poprawinach.
- [ ] **Step 4:** `npx vitest run apps-script` — Expected: PASS.
- [ ] **Step 5:** Commit `feat(transport): serwer — kursy, limit miejsc, przenoszenie`.

### Task 3: Strona gości (formularz + karta „Autobus”)

**Files:**
- Modify: `src/api/types.ts` (`Invitation.transport`, `RsvpResponse.bus/busBack` jako `BusChoice`), `src/api/mock.ts`, `src/rsvp/model.ts`, `src/rsvp/form.ts`, `src/page/render.ts` (karta „Autobus”, `case "form"`), `src/copy.ts`
- Test: `src/rsvp/form.test.ts`, `src/rsvp/model.test.ts`, `src/app.test.ts`

**Interfaces:**
- Consumes: `GuestCourse = {id, dir, time, seats, free, placeName, stops}` z Task 2; `resolveBus`, `busLabel` z `src/lib/courses.ts`.
- Produces: `RsvpOptions.transport: {courses: GuestCourse[]} | null` w miejsce `stops` przy zapisanym transporcie; `stops: StopOption[]` zostaje dla `transport === null`.
- [ ] **Step 1: Testy (RED)**:
  - jeden kurs dojazdu → brak selecta `#bus-course`, jest `#bus-stop` z przystankami kursu; dwa kursy → `#bus-course`.
  - kursy powrotu → pytanie `[name="busBack"]`; zmiana `#back-course` zmienia opcje `#back-stop` i czyści wybór spoza kursu.
  - kurs z `free:0` → opcja `disabled`, tekst zawiera „brak miejsc”; gdy gość już na nim jest — nie wyłączona.
  - `#bus-seats` ma maksimum `min(obecni, max(free, ownPrev))`, dopisek „zostało N miejsc”.
  - stara odpowiedź (`stop:"Wrocław, Dworzec"`, bez `course`) → przy otwarciu wybrany kurs i przystanek po id; wysłanie niesie `course`.
  - błąd serwera „Brak wolnych miejsc…” → komunikat `copy.rsvp.seatsGone` z prośbą o odświeżenie.
  - `transport === null` → formularz jak dziś (test istniejący zostaje zielony).
  - karta „Autobus”: sekcje „Dojazd” i „Powrót” z godzinami; bez transportu — lista z configu.
  - podsumowanie po wysłaniu: `"Dojazd: 2 miejsca, Wrocław"`, `"Powrót: kurs 01:00, Kąty, 2 miejsca"` (przez `copy.rsvp.busSummary` / nowe `busBackSummary`).
- [ ] **Step 2:** `npx vitest run src/rsvp src/app.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Zaimplementuj (model: `state.busBack`, walidacja `busBack.*`, `toResponse` z `course`; form: selecty kursów i przystanków jak obecne `select()`; copy: `busBackQuestion`, `noBusBack` „Nie, wracamy sami”, `course`, `noSeats` „brak miejsc”, `seatsLeft(n)`, `seatsGone`).
- [ ] **Step 4:** `npx vitest run src` — Expected: PASS.
- [ ] **Step 5:** Commit `feat(transport): gość wybiera dojazd i powrót`.

### Task 4: Dane panelu (typy, API, grupy, podsumowanie, CSV, historia)

**Files:**
- Modify: `src/admin/types.ts` (`TransportDoc = {version, courses: Course[]|null}`, `AdminApi.busMove(token, {code, dir, course, stop}): Promise<void>`), `src/admin/api.ts`, `src/admin/mock.ts`, `src/admin/transport.ts` (`courseGroups` zamiast `stopGroups`, `starterCourses`), `src/admin/summary.ts`, `src/admin/views/summary.ts`, `src/admin/csv.ts`, `src/admin/views/responses.ts`, `src/admin/copy.ts`
- Test: `src/admin/transport.test.ts`, `src/admin/api.test.ts`, `src/admin/summary.test.ts`, `src/admin/csv.test.ts`, `src/admin/views/responses.test.ts`

**Interfaces:**
- Consumes: `src/lib/courses.ts`.
- Produces:
  - `courseGroups(doc: TransportDoc, invs) -> {course: Course|null, load: number, groups: Group[]}[]` — lustro `driverManifest` (Group dostaje `code` osób: `who: {code, name, seats}[]`).
  - `backUnknown(doc, invs) -> {code, name, seats}[]` — dojazd TAK, brak `busBack`, są kursy powrotu.
  - `starterCourses(names, newId) -> Course[]` — jeden kurs dojazdu.
  - `summary.bus = {total, back, byStop}` (`byStop` wg etykiety dojazdu); kafelek „Powrót autobusem”.
  - CSV: kolumna „Przystanek” = etykieta; nowe „Powrót”, „Miejsca powrót”, „Kurs powrotny”.
  - historia: dopisek „zmiana w panelu” przy `movedBy === "panel"`; powrót w opisie odpowiedzi.
- [ ] **Step 1: Testy (RED)** — przypadki jak w nazwach wyżej, w tym: stara odpowiedź po nazwie w grupie kursu dojazdu; `load` sumuje oba sposoby zapisu; `backUnknown` pomija gości bez autobusu; mock `busMove` zmienia odpowiedź.
- [ ] **Step 2:** `npx vitest run src/admin` — Expected: FAIL.
- [ ] **Step 3:** Zaimplementuj.
- [ ] **Step 4:** `npx vitest run src/admin` — Expected: PASS.
- [ ] **Step 5:** Commit `feat(transport): panel — dane kursów, podsumowanie, CSV`.

### Task 5: Zakładka Transport — kursy, limit, przenoszenie

**Files:**
- Modify: `src/admin/views/transport.ts`, `src/admin/main.ts` (opcje widoku: `move`, `reload`), `src/admin/admin.css`, `src/admin/copy.ts`
- Test: `src/admin/views/transport.test.ts`, `src/admin/main.test.ts`

**Interfaces:**
- Consumes: Task 4.
- Produces: `TransportViewOptions` += `move(m: {code, dir, course, stop}): Promise<void>`, `reload(): Promise<void>` (odświeża listę zaproszeń w panelu), `receptionName: string`; `save(doc: {version, courses})`.
- [ ] **Step 1: Testy (RED)**:
  - karty `[data-course]` w kolejności: dojazdy, potem powroty; nagłówek „32 / 50 miejsc”, klasa `is-over` przy przepełnieniu.
  - „+ Kurs dojazdu” / „+ Kurs powrotu” → formularz (`#cf-time`, `#cf-seats`, `#cf-place-name`, `#cf-place`) → `save` z nowym kursem; puste miejsce → `place: null`.
  - limit poniżej zajętości → zapis przechodzi, widoczne ostrzeżenie.
  - usunięcie kursu → `confirmModal` z liczbą osób.
  - przystanki w kursie: dodaj / ↑↓ / usuń działają w obrębie kursu (istniejące testy przeniesione na kurs).
  - „Przenieś” przy osobie → okno z kursami tego samego kierunku; wybór → `move({code, dir, course, stop})`, potem `reload`; przepełnienie → najpierw potwierdzenie „Kurs będzie przepełniony (5 / 4). Przenieść mimo to?”.
  - sekcja „Powrót nieokreślony: N os.” z „Przypisz powrót” (ten sam modal, `dir:"back"`).
  - konflikt wersji → komunikat + „Odśwież” (jak dziś).
- [ ] **Step 2:** `npx vitest run src/admin/views/transport.test.ts src/admin/main.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Zaimplementuj (wzorce: `commit`, `formModal`, `confirmModal`, `guard`).
- [ ] **Step 4:** `npx vitest run src` — Expected: PASS; `npm run typecheck` — 0 błędów.
- [ ] **Step 5:** Commit `feat(transport): zakładka — kursy, limit miejsc, przenoszenie gości`.

### Task 6: Strona kierowcy + sprawdzenie w Chrome

**Files:**
- Modify: `src/driver/api.ts` (`courses`), `src/driver/mock.ts`, `src/driver/view.ts`, `src/driver/main.ts`, `src/driver/driver.css`
- Test: `src/driver/view.test.ts`

**Interfaces:**
- Consumes: odpowiedź `driver` z Task 2.
- [ ] **Step 1: Testy (RED)**: sekcja `[data-course]` na kurs z nagłówkiem „Dojazd · 14:00 → Kościół …” / „Powrót · 01:00 z Sali …”; wiersze „wsiada”/„wysiada”; „Cała trasa” per kurs: dojazd = przystanki → cel, powrót = start → przystanki, brak przy > 3 punktach pośrednich; sekcja „spoza listy” na końcu; `place: null` → miejsce z configu.
- [ ] **Step 2:** `npx vitest run src/driver` — Expected: FAIL.
- [ ] **Step 3:** Zaimplementuj.
- [ ] **Step 4:** `npm test` — Expected: wszystkie PASS; `npm run typecheck` — 0; `npm run build` — exit 0.
- [ ] **Step 5:** Chrome (serwer dev 5199): `/admin/#transport`, formularz gościa (kod z atrapy z autobusem), `/kierowca/?k=TEST` — komputer i ramka 384×832; bez poziomego przewijania; poprawki wyglądu z testem tam, gdzie zmieniają zachowanie.
- [ ] **Step 6:** Commit `feat(transport): kierowca widzi kursy`.
