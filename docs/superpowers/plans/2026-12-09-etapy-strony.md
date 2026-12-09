# Etapy strony — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** strona przełącza się wg daty (przed / wesele / poprawiny / po), z miejscami przy stołach i planem sali,
prośbami o piosenki dla DJ-a, poprawinami z linkiem do Spotify Jam i podziękowaniami.

**Architecture:** czysta logika (etap, sekcje, położenie krzeseł) w `src/page/`, nowe dane w arkuszu przez
Apps Script (jak RSVP i zdjęcia), panel z zakładkami „Plan sali” i „Ustawienia”, osobne wejście Vite `dj/`.
Task 0 (kontrakt) idzie pierwszy na gałęzi `wyglad-szalwia`; Taski 1–5 równolegle, każdy w osobnym worktree,
potem scalenie i przegląd całości.

**Tech Stack:** Vite 8 + TypeScript 7 (bez frameworka), Vitest 5 + jsdom, Google Apps Script (ES5, `Logic.js`
testowany w `vm`).

**Spec:** `docs/superpowers/specs/2026-12-09-etapy-strony-design.md`

## Global Constraints

- Bez nowych zależności npm. Teksty po polsku; teksty gościa w `src/copy.ts` lub module kopii obok (wzór:
  `src/gallery/copy.ts`), panelu w `src/admin/copy.ts`.
- Wygląd „Zaczarowany ogród” (zmienne CSS z `src/styles/base.css`), zakaz fontów Marcellus i DM Sans; telefon
  ~384 px i komputer.
- Daty: dzień w Europe/Warsaw (`warsawDay` w `src/lib/warsaw.ts`, `warsawDateGas_` w Code.js).
- Apps Script: nowe kolumny tylko **na końcu** nagłówków (Odpowiedzi: za „JSON”; Zaproszenia: przez `ensureColumn_`);
  teksty gości przez `safeCell`.
- `src/config/wedding.json` zostaje z `"przykladoweDane": true`; nowe pola dostają przykładowe treści.
- `package.json` ma niezatwierdzoną linię `dev:lan` Piotra — **nigdy jej nie commitować** (`git add` tylko
  wymienionych plików).
- Commity kończą się linią `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Weryfikacja każdego taska: `npx tsc --noEmit` i `npx vitest run` bez błędów.

## Review Focus

1. Gość z linkiem osobistym otwiera stronę 18.08 przed północą i po północy (granica dnia w Warsaw, nie UTC) —
   etap ma się zmienić dokładnie o 00:00 czasu polskiego. Test w Tasku 0 (`stageFor`).
2. API nie odpowiada w dniu wesela — sekcje z configu (ceremonia, przyjęcie, plan dnia) widoczne, sekcja miejsca
   pokazuje „Nie możemy teraz wczytać…” z ponowieniem. Test w Tasku 2.
3. Wyszukiwarka: „lukasz” znajduje „Łukasz”, „KOWAL” znajduje „Kowalska”. Test w Tasku 3 (`matchGuests`).
4. Para zapisuje plan sali równocześnie z dwóch telefonów — druga zapis dostaje `conflict`, nic nie ginie.
   Test w Tasku 1 (`hallVersionOk`) i Tasku 4 (komunikat).
5. Osoba odmówiła po posadzeniu — nie pojawia się gościom (`mine`/`directory`), panel oznacza krzesło.
   Test w Tasku 1 (`buildDay`) i Tasku 4 (`seatablePeople`).

---

### Task 0: Kontrakt (typy, config, etap, krzesła) — sekwencyjnie, przed resztą

**Files:**
- Modify: `src/api/types.ts`, `src/api/client.ts`, `src/api/mock.ts`, `src/admin/types.ts`, `src/admin/api.ts`,
  `src/admin/mock.ts`, `src/config/types.ts`, `src/config/load.ts`, `src/config/wedding.json`,
  `src/dev/wedding.sample.json`
- Create: `src/page/stage.ts`, `src/page/stage.test.ts`, `src/page/hall.ts`, `src/page/hall.test.ts`

**Interfaces — Produces:**
```ts
// src/api/types.ts
interface Invitation { …; afterParty?: boolean }
interface RsvpResponse { …; afterParty?: { wanted: boolean; persons: number } | null }
interface Table { id: string; label: string; shape: "round" | "rect"; x: number; y: number; size: number; rotated: boolean; seats: number }
interface Hall { imageId: string | null; aspect: number; tables: Table[] }   // aspect = szer./wys.; x,y ∈ [0,1]; size = ułamek szerokości
interface SeatRef { table: string; seat: number }                            // seat od 0; gościom pokazujemy seat+1
interface Seat { name: string; table: string; tableLabel: string; seat: number }
interface DayInfo { hall: Hall | null; mine: Seat[]; directory: Seat[] | null; jamUrl: string | null }
interface Api { …; getDay(code: string): Promise<DayInfo>; requestSong(code: string, s: { song: string; from: string }): Promise<void> }
// src/admin/types.ts
AdminInvitationInput.afterParty?: boolean
interface HallDoc { hall: Hall; assignments: Record<string, SeatRef>; version: number }  // klucz `${kod}:${p1…p8 | "+1"}`
interface AdminSettings { jamUrl: string | null; djKey: string; weddingDateSet: boolean }
AdminErrorKind += "conflict"
AdminApi += hallGet(token): Promise<HallDoc>; hallSave(token, doc: HallDoc): Promise<HallDoc>;
            hallImage(token, base64: string): Promise<{ imageId: string }>;
            settingsGet(token): Promise<AdminSettings>; settingsSave(token, s: { jamUrl: string | null }): Promise<AdminSettings>
// src/config/types.ts
interface AfterParty { time: string | null; place: Place | null; info: string | null }
WeddingConfig.afterParty?: AfterParty | null; WeddingConfig.thanks?: { text: string | null }
// src/page/stage.ts
type Stage = "przed" | "wesele" | "poprawiny" | "po"
function addDays(iso: string, n: number): string
function stageFor(weddingDate: string, now: Date): Stage
// src/page/hall.ts
const TABLE_DEPTH = 0.35, CHAIR_GAP = 0.018, CHAIR_R = 0.012   // ułamki szerokości
function seatPositions(t: Table, aspect: number): { x: number; y: number }[]   // ułamki szer./wys., kolejność = numeracja
function hallImageUrl(imageId: string): string   // https://drive.google.com/thumbnail?id=…&sz=w2000
```
Protokół serwera (dla `client.ts`): `GET ?action=day&code=X` → `{ok, day}`; `POST {action:"song", code, song, from}`
→ `{ok}`; panel: `op` = `hallGet` → `{doc}`, `hallSave {doc}` → `{doc}` | `error:"conflict"`, `hallImage {base64}`
→ `{imageId}`, `settingsGet`/`settingsSave {jamUrl}` → `{settings}`. Mocki zwracają przykładowy plan (2 stoły
okrągłe po 8, 1 prostokątny po 10), `mine` dla K7M2PQX, `directory` dla kodu wydarzenia.

- [ ] Testy `stage.test.ts`: `stageFor("2028-08-18", new Date("2028-08-17T21:59:59Z"))` → `"przed"`;
  `…"2028-08-17T22:00:00Z"` → `"wesele"` (północ w Warszawie, CEST); `"2028-08-18T22:00:00Z"` → `"poprawiny"`;
  `"2028-08-19T22:00:00Z"` → `"po"`; `addDays("2028-08-31", 1)` → `"2028-09-01"`.
- [ ] Testy `hall.test.ts`: okrągły 4 krzesła, size 0.2, aspect 1 → pierwsze krzesło dokładnie nad środkiem
  (x = x stołu, y < y stołu), drugie na prawo (zgodnie z ruchem wskazówek); prostokątny 5 krzeseł → 3 na górze
  (rosnące x), 2 na dole (malejące x); `rotated: true` → krzesła po lewej/prawej stronie; aspect 2 → odległość
  w osi y przeskalowana ×2.
- [ ] Implementacja; loader: `afterParty` (null, gdy brak), `thanks.text`; przykładowe dane w `wedding.json`
  i `wedding.sample.json`.
- [ ] `npx tsc --noEmit` + `npx vitest run` → zielone. Commit `feat(etapy): kontrakt — typy, etap, krzesła`.

### Task 1: Apps Script — dzień, piosenki, plan sali, ustawienia, poprawiny

**Files:** Modify `apps-script/Logic.js`, `apps-script/Logic.test.ts`, `apps-script/Code.js`, `apps-script/Code.test.ts`,
`apps-script/Setup.js`, `apps-script/README.md`.

**Interfaces — Consumes:** protokół z Taska 0. **Produces** (czyste funkcje w Logic.js, eksportowane):
`isWeddingDay(weddingDate, todayIso) → boolean`, `validJamUrl(s) → string|null|false` (null = puste, false = zły),
`validateSong({song, from}) → string|null` (song 1–200 znaków po `trim`, from ≤ 100), `validateHallDoc(doc) → string|null`
(≤ 100 stołów, seats 1–30, x/y ∈ [0,1], size ∈ [0.01, 0.5], unikalne id ≤ 40 zn., label ≤ 20, przypisania na
istniejące stoły i krzesła < seats, jedno krzesło = jedna osoba), `hallVersionOk(stored, incoming) → boolean`,
`seatablePeople(invitations, latestByCode) → {key, code, name, status: "yes"|"no"|"pending"}[]` (osoba
towarzysząca `+1` tylko z imieniem w aktualnej odpowiedzi), `buildDay(doc, people, {code, isEvent, weddingDay, jamUrl}) → DayInfo`.

- [ ] Testy Logic: `isWeddingDay` tylko dla równej daty; `validJamUrl("https://open.spotify.com/socialsession/x")` → ok,
  `"https://spotify.link/abc"` → ok, `"http://open.spotify.com/x"` → false, `"https://evil.com"` → false;
  `validateSong` odrzuca pusty i 201 znaków; `validateHallDoc` odrzuca dwa klucze na tym samym krześle i krzesło 8
  przy `seats: 8`; `hallVersionOk(3, 2)` → false; `buildDay`: osoba ze statusem `no` nie w `mine` ani `directory`;
  kod osobisty → `directory: null`; kod wydarzenia poza dniem wesela → `directory: null`; `directory` posortowane
  `localeCompare(…, "pl")`; `rowToInvitation` czyta „Poprawiny”; `validateResponse` odrzuca `afterParty.wanted`
  bez flagi zaproszenia i `persons` > liczby obecnych (+ towarzysząca); `responseToRow` dopisuje 2 kolumny **za** JSON.
- [ ] Code.js: `GET action=day` (kod osobisty lub `EVENT_CODE`, inaczej `forbidden`; cache 60 s dla kodu
  wydarzenia), `POST action=song` (tylko w dniu wesela, inaczej `forbidden`; rate limit 20/10 min kod osobisty,
  300 kod wydarzenia → `rate_limited`; zakładka „Piosenki”: Czas, Kod, Od kogo, Utwór, Zagrane, Id),
  `POST action=dj` (`op: list|mark`, `key` = Script Property `DJ_KEY`, inaczej `forbidden`; `list` → `{songs:
  [{id, song, from, createdAt, played}]}`), admin `hallGet/hallSave/hallImage/settingsGet/settingsSave`
  (dokument w zakładce „Plan sali” A1, `conflict` przy złej wersji, zapis pod `LockService`; obraz do podfolderu
  „Plan sali” w `PHOTOS_FOLDER_ID`, udostępniony jak zdjęcia; `DJ_KEY` 12 znaków z alfabetu kodów, tworzony przy
  pierwszym `settingsGet`; `JAM_URL` w Script Properties; `weddingDateSet` = jest `WEDDING_DATE`), flaga
  „Poprawiny” w `adminCells`/`rowToAdminInvitation`, `Setup.js` nagłówki i walidacja TAK/NIE.
- [ ] README: nowe Script Properties (`WEDDING_DATE`, `JAM_URL`, `DJ_KEY`) i zakładki.
- [ ] Testy zielone. Commit `feat(apps-script): etapy — dzień, piosenki, plan sali, ustawienia, poprawiny`.

### Task 2: Strona gościa — etapy, sekcje, RSVP poprawin

**Files:** Modify `src/page/sections.ts`(+test), `src/page/render.ts`, `src/page/page.css`, `src/app.ts`(+`app.test.ts`),
`src/main.ts`, `src/copy.ts`, `src/rsvp/form.ts`, `src/rsvp/model.ts`(+test), `src/api/mock.ts`.

**Interfaces — Consumes:** Task 0; z Taska 3 (tylko sygnatury, pliki tworzy Task 3):
`mountSeat(el: HTMLElement, o: { api: Api; code: string; mode: "personal" | "event" }): void`,
`mountSongs(el: HTMLElement, o: { api: Api; code: string; defaultFrom: string }): void`,
`mountJam(el: HTMLElement, o: { api: Api; code: string }): void` — każda sama pobiera `getDay` i obsługuje błędy.
Do czasu scalenia: lokalne zaślepki o tych sygnaturach w `src/page/day.ts` (Task 3 nadpisze plik).

- [ ] `SectionContext` += `stage: Stage`; nowe `SectionId`: `timeline`, `afterParty`, `seat`, `songs`, `thanks`.
  Testy `visibleSections` — tabela ze specu (Cele 2–5): m.in. `przed`+public → zawiera `timeline`, bez `afterParty`;
  `przed`+personal z `afterParty: true` → `afterParty`; `wesele`+event → `["welcome","seat","schedule","songs","gallery"]`;
  `wesele`+public → bez `rsvp`, `gifts`, `seat`; `poprawiny`+personal bez flagi → jak `po`; `po`+public → `["welcome","thanks"]`.
- [ ] render.ts: sekcje `timeline` (linia poprawin tylko gdy osobisty z flagą — `setTimelineAfterParty(on)`),
  `afterParty` (godzina, miejsce = `place ?? reception`, mapa przez `mapLink`, opis, slot na Jam),
  `seat`, `songs` (sloty), `thanks` (tekst z configu lub domyślny z copy). Nowe metody `Page`: `showDay(o: { code; mode; stage; defaultFrom })`
  montuje seat/songs/Jam raz. Licznik i kalendarz tylko w `przed`.
- [ ] app.ts: etap z `stageFor(cfg.date, now())`; koperta tylko w `przed`; wejście event w `wesele`/`poprawiny`/`po`
  wg tabeli. main.ts: `?dzien=RRRR-MM-DD` tylko w DEV → `now` przesunięte na południe tego dnia w Warszawie.
- [ ] RSVP: pytanie o poprawiny jak nocleg (tak/nie + „Dla ilu osób?”), walidacja w `model.ts`, podsumowanie po
  wysłaniu. Test modelu: brak odpowiedzi przy fladze → błąd `afterParty.wanted`; `persons` > max → błąd.
- [ ] Test app: `getDay` odrzuca → sekcja `seat` widoczna z komunikatem błędu (przez zaślepkę/fake api), reszta stron jest.
- [ ] Zielone. Commit `feat(strona): etapy strony, poprawiny, podziękowania, oś zmian`.

### Task 3: Moduły dnia wesela — miejsce, plan, wyszukiwarka, piosenki, Jam

**Files:** Create `src/page/day.ts`, `src/page/day.test.ts`, `src/page/day-copy.ts`, `src/page/hall-view.ts`,
`src/page/day.css`.

**Interfaces — Consumes:** Task 0 (`seatPositions`, `hallImageUrl`, `DayInfo`, `Api`). **Produces:** `mountSeat`,
`mountSongs`, `mountJam` (sygnatury jak w Tasku 2), `matchGuests(dir: Seat[], q: string): Seat[]`,
`renderHall(hall: Hall, highlight: SeatRef[]): SVGSVGElement`, `dayCopy`.

- [ ] Testy: `matchGuests` bez znaków diakrytycznych i wielkości liter, od 2 znaków, max 8 wyników;
  `mountSeat` personal → „Stół 5 · krzesło 3” dla każdej osoby z `mine` + SVG z wyróżnionymi krzesłami;
  pusty `mine` → „Miejsca podamy na sali”; `getDay` odrzuca → komunikat i przycisk „Spróbuj ponownie”;
  event → pole wyszukiwania, wybór → plan z jednym wyróżnionym krzesłem; `mountSongs` pusty utwór → błąd bez
  wywołania API, sukces → „Przekazane DJ-owi” i czyste pole; `mountJam` bez `jamUrl` → „Link pojawi się tutaj”,
  z linkiem → `<a href target=_blank rel=noopener>`.
- [ ] Plan: `<img>` rzutu + SVG `viewBox="0 0 1000 {1000/aspect}"`, stoły (okrąg/prostokąt), krzesła z numerami,
  wyróżnione w kolorze akcentu; dotknięcie → pełny ekran z przewijaniem (`dialog`).
- [ ] Zielone. Commit `feat(strona): miejsce przy stole, plan sali, piosenki, Jam`.

### Task 4: Panel — poprawiny, plan sali, ustawienia

**Files:** Modify `src/admin/views/guest-form.ts`(+test), `src/admin/summary.ts`(+test), `src/admin/views/summary.ts`,
`src/admin/views/report.ts`, `src/admin/csv.ts`, `src/admin/main.ts`, `src/admin/copy.ts`, `src/admin/admin.css`,
`src/admin/api.ts`, `src/admin/mock.ts`. Create `src/admin/seating.ts`(+test), `src/admin/views/hall.ts`,
`src/admin/views/settings.ts`.

**Interfaces — Consumes:** Task 0 (`HallDoc`, `AdminSettings`, `seatPositions`, `hallImageUrl`), `resizeToJpeg`
z `src/gallery/resize.ts`. **Produces:** `seatablePeople(invs: AdminInvitation[]) → {key, name, envelopeName, status}[]`,
`unseatedCount(people, assignments) → number` (liczy `yes` + `pending`), widoki `#plan` i `#ustawienia`.

- [ ] Testy: `seatablePeople` — `+1` tylko z imieniem w odpowiedzi; status `no` dla odmowy; `unseatedCount` pomija `no`;
  formularz zapisuje `afterParty`; podsumowanie liczy osoby na poprawinach i listę.
- [ ] Widok planu: wgranie rzutu (`resizeToJpeg(file, 2000)` → `hallImage`, aspect z obrazu), „Dodaj stół”
  (okrągły/prostokątny), przeciąganie Pointer Events (mysz i dotyk), panel stołu (nazwa, krzesła, rozmiar, obrót,
  usuń — usuwa też przypisania), klik krzesła → lista osób z wyszukiwaniem, oznaczenia „nie będzie”/„brak osoby”,
  licznik „Bez miejsca: N”, „Zapisz plan” (`conflict` → komunikat „Ktoś zmienił plan — odśwież”).
- [ ] Ustawienia: pole linku Jam (walidacja jak serwer), link `/dj/?k=…` kopiuj + QR (istniejący `renderQrPanel`),
  ostrzeżenie, gdy `weddingDateSet` false.
- [ ] Zielone. Commit `feat(panel): poprawiny, plan sali, ustawienia`.

### Task 5: Strona DJ-a

**Files:** Create `dj/index.html`, `src/dj/main.ts`, `src/dj/api.ts`, `src/dj/view.ts`, `src/dj/view.test.ts`, `src/dj/dj.css`.
Modify `vite.config.ts` (wejście `dj`, tytuł „DJ — …”, jak panel bez znaczników udostępniania).

**Interfaces — Consumes:** protokół `action:"dj"` z Taska 1; `createCall` z `src/api/transport.ts`; atrapa w DEV
gdy `apiUrl` null. **Produces:** `renderSongs(root, songs, onMark)`.

- [ ] Testy: lista od najnowszych, zagrane na dole z klasą `is-played`; klik „Zagrane” woła `onMark(id, true)`;
  brak `k` w adresie → komunikat „Brak klucza DJ-a”.
- [ ] Odświeżanie co 20 s (zatrzymane, gdy karta ukryta), ciemny motyw, duże litery, `noindex`.
- [ ] Zielone. Commit `feat(dj): strona z prośbami o piosenki`.

### Task 6: Scalenie i weryfikacja

- [ ] Scalenie gałęzi worktree do `wyglad-szalwia`, rozwiązanie konfliktów (`src/api/mock.ts`, `src/copy.ts`).
- [ ] `npx tsc --noEmit`, `npx vitest run`, `npm run build` (z tymczasowo usuniętym `przykladoweDane`? — **nie**:
  build w CI ma się zatrzymać; lokalnie `vite build` przechodzi).
- [ ] Chrome: `?dzien=` dla każdego etapu × wejście ogólne / `?z=K7M2PQX` / `?g=<kod>`; telefon 384 px i komputer;
  panel `#plan`, `#ustawienia`; `/dj/?k=…`.
- [ ] Przegląd całej gałęzi (jeden recenzent).
