# Planer (budżet i zadania) — plan wdrożenia

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zakładka „Planer” w panelu `/admin/`: budżet z płatnościami i kosztami „za osobę” z RSVP, lista zadań, najbliższe terminy, lista startowa i eksport CSV.

**Architecture:** Jeden dokument JSON z numerem wersji w karcie arkusza „Planer” (wzór planu sali: `hallGet`/`hallSave`). Serwer waliduje i odrzuca zapis na nieaktualną wersję (`conflict`). Wyliczenia to czyste funkcje w `src/admin/planner.ts`, widok `src/admin/views/planner.ts` zapisuje cały dokument po każdej zmianie.

**Tech Stack:** TypeScript + Vite, vitest + jsdom, Google Apps Script (ES5 w `Logic.js`/`Code.js`).

**Spec:** `docs/superpowers/specs/2026-12-10-planer-budzet-design.md`

## Global Constraints

- Kwoty wszędzie jako **całkowite grosze**; wyświetlanie `Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" })`.
- Daty `"YYYY-MM-DD"` (dzisiejsza: `warsawDay(new Date())` z `src/lib/warsaw.ts`).
- Limity: ≤ 150 pozycji, ≤ 10 płatności na pozycję, ≤ 200 zadań, kwoty ≤ 1 000 000 000 gr (10 mln zł), JSON ≤ `MAX_CELL_CHARS` (50 000).
- Długości: `category` ≤ 40, `name` ≤ 80 (niepuste po trim), `vendor` ≤ 80, `note` ≤ 300, `title` ≤ 120 (niepuste), `who` ≤ 40, `id` `/^[A-Za-z0-9_-]{1,20}$/` unikalne w obrębie pozycji i w obrębie zadań.
- Bez nowych zależności. DOM tylko przez `h()` z `src/admin/dom.ts` (bez `innerHTML`). Teksty w `src/admin/copy.ts`.
- Bez `alert/confirm` przeglądarki — `confirmModal` z `src/admin/modal.ts`.
- Nie commitować `package.json` (niezatwierdzona linia `dev:lan` Piotra). Commity tylko z plikami danego zadania.
- Kod `apps-script/*.js` w ES5 (`var`, `function`), jak reszta pliku.

## Review Focus

1. Kwota wpisana po polsku z odstępami, przecinkiem i „zł” („1 500,50 zł”, „1500.5”, „1 500”) → poprawne grosze; ujemna, pusta w polu wymaganym lub tekst → komunikat w formularzu, bez zapisu. (Task 3: `parseZl`.)
2. Błąd sieci lub wygasłe logowanie w trakcie zapisu z formularza → formularz zostaje otwarty z treścią i komunikatem. (Task 4: test „błąd zapisu nie zamyka formularza”.)
3. Szybkie dwa kliknięcia checkboxów w trakcie trwającego zapisu → drugi zapis nie wychodzi ze starą wersją (kontrolki zablokowane do końca zapisu). (Task 4: test „zapis w toku blokuje kolejne”.)
4. Zmiana odpowiedzi RSVP lub usunięcie gościa przy otwartej zakładce → koszty „za osobę” przeliczają się po `update(inv)` bez ponownego wczytania dokumentu. (Task 4: test „update przelicza”.)
5. Nazwa pozycji zaczynająca się od `=`/`+`/`@` w eksporcie CSV → zneutralizowana apostrofem (wstrzyknięcie formuł w Excelu). (Task 3: test CSV.)

---

### Task 1: Serwer — walidacja i operacje `plannerGet` / `plannerSave`

**Files:**
- Modify: `apps-script/Logic.js` (nowa `validatePlannerDoc` obok `validateHallDoc` ~l. 510; eksport w `module.exports` ~l. 627)
- Modify: `apps-script/Code.js` (`handleAdmin_` ~l. 528; nowe `SHEET_PLANNER`, odczyt/zapis obok `readHallDoc_`/`adminHallSave_` ~l. 789–932; komentarz protokołu l. 503)
- Modify: `apps-script/README.md` (punkt 6: wzmianka, że planer wymaga nowej wersji wdrożenia — jedna linia)
- Test: `apps-script/Logic.test.ts`, `apps-script/Code.test.ts`

**Interfaces:**
- Produces (protokół): `POST {action:"admin", op:"plannerGet", token}` → `{ ok:true, doc }`, brak karty → `{ budget:null, items:[], tasks:[], version:0 }`. `POST {action:"admin", op:"plannerSave", token, doc}` → `{ ok:true, doc }` z `version+1` | `{ok:false,error:"conflict"}` | `{ok:false,error:"invalid",message}`.
- Produces: `validatePlannerDoc(doc): string | null` (komunikat po polsku albo null), w `module.exports`.

- [ ] **Step 1: Testy walidacji w `Logic.test.ts`** — `describe("validatePlannerDoc")`:
  ```ts
  const pdoc = (o = {}) => ({ version: 0, budget: 9200000, items: [
    { id: "i1", category: "Sala", name: "Sala Sarah", vendor: "", note: "", pricing: "perGuest", amount: 38000,
      payments: [{ amount: 500000, due: "2027-03-01", paid: true }, { amount: 100, due: null, paid: false }] }],
    tasks: [{ id: "t1", title: "Fotograf", due: "2027-05-18", who: "Piotr", done: false }], ...o });
  expect(L.validatePlannerDoc(pdoc())).toBeNull();
  expect(L.validatePlannerDoc(pdoc({ budget: null }))).toBeNull();
  expect(L.validatePlannerDoc(pdoc({ items: [], tasks: [] }))).toBeNull();
  // każde z poniższych → string (nie null):
  // budget: -1, 1.5, "100"; version: -1; items: niebędąca tablicą; 151 pozycji; 201 zadań;
  // pozycja: id "", id "a b", id powtórzony; name "  "; name 81 znaków; category 41; vendor 81; note 301;
  // pricing "x"; amount 1.5, -1, 1000000001; payments 11 szt.; payment.amount -1; due "2027-13-01", "1.03.2027"; paid "tak";
  // zadanie: title "", title 121; due "jutro"; who 41; done 1; powtórzone id zadania
  ```
  Format daty: `/^\d{4}-\d{2}-\d{2}$/` i poprawna data kalendarzowa (miesiąc 1–12, dzień ≤ dni miesiąca) — `"2027-02-30"` też odrzucona.
- [ ] **Step 2:** `npx vitest run apps-script/Logic.test.ts` → FAIL (`validatePlannerDoc is not a function`).
- [ ] **Step 3: `validatePlannerDoc(doc)` w `Logic.js`** — ES5, styl `validateHallDoc` (`isObj`, `isInt`); stałe `PLANNER_MAX_ITEMS = 150`, `PLANNER_MAX_PAYMENTS = 10`, `PLANNER_MAX_TASKS = 200`, `PLANNER_MAX_AMOUNT = 1000000000`. Komunikaty po polsku, np. „Najwyżej 150 pozycji budżetu”, „Nazwa pozycji: 1–80 znaków”. Dodać do `module.exports`.
- [ ] **Step 4:** `npx vitest run apps-script/Logic.test.ts` → PASS.
- [ ] **Step 5: Testy operacji w `Code.test.ts`** (w `describe("panel administratora")`, wzór testów `hallSave` l. 646–680):
  - `plannerGet`/`plannerSave` bez tokenu → `unauthorized` (dopisać oba do pętli z l. 646);
  - `plannerGet` na pustym arkuszu → `{ budget: null, items: [], tasks: [], version: 0 }`;
  - `plannerSave` z `version: 0` → `doc.version === 1`, kolejny `plannerGet` zwraca zapisane pozycje;
  - ponowny `plannerSave` z `version: 0` → `{ ok: false, error: "conflict" }`;
  - dokument niepoprawny (np. `name: ""`) → `error: "invalid"`, `message` niepusty;
  - dokument > 50 000 znaków JSON (np. 150 pozycji z `note` 300 znaków) → `error: "invalid"`, `message` „Planer jest za duży”.
- [ ] **Step 6:** `npx vitest run apps-script/Code.test.ts` → FAIL (`Nieznana operacja`).
- [ ] **Step 7: Implementacja w `Code.js`.** `var SHEET_PLANNER = "Planer";`. Wyciągnąć z `readHallDoc_` ogólne `readJsonDoc_(sheetName)` (readHallDoc_ = `readJsonDoc_(SHEET_HALL)`), a z `adminHallSave_` ogólne `saveVersionedDoc_(sheetName, saved, incomingVersion, tooBigMessage)` (lock 15 s, `hallVersionOk`, `MAX_CELL_CHARS`, `insertSheet`, `flush`; zwraca `null` albo odpowiedź błędu). `adminHallSave_` korzysta z niego bez zmiany zachowania (istniejące testy planu sali muszą przejść). `adminPlannerSave_(doc)`: `validatePlannerDoc` → `saved = { budget, items, tasks, version: doc.version + 1 }` → `saveVersionedDoc_(SHEET_PLANNER, saved, doc.version, "Planer jest za duży")`. Dopisać `case "plannerGet"` / `case "plannerSave"` w `handleAdmin_` i oba w komentarzu protokołu.
- [ ] **Step 8:** `npx vitest run apps-script` → PASS (w tym stare testy planu sali).
- [ ] **Step 9: README** — w punkcie 6 dopisać, że po wdrożeniu planera trzeba zrobić nową wersję wdrożenia (karta „Planer” tworzy się sama przy pierwszym zapisie).
- [ ] **Step 10: Commit**
  ```bash
  git add apps-script/Logic.js apps-script/Code.js apps-script/Logic.test.ts apps-script/Code.test.ts apps-script/README.md
  git commit -m "feat(planer): zapis budżetu i zadań w Apps Script"
  ```

### Task 2: Typy, API panelu i atrapa

**Files:**
- Modify: `src/admin/types.ts`, `src/admin/api.ts`, `src/admin/mock.ts`
- Test: `src/admin/api.test.ts`

**Interfaces:**
- Consumes: protokół z Task 1.
- Produces (w `types.ts`, reeksport typów z `api.ts` jak dotąd):
  ```ts
  export type PlannerPricing = "fixed" | "perGuest" | "perAfterParty";
  export interface PlannerPayment { amount: number; due: string | null; paid: boolean }
  export interface PlannerItem { id: string; category: string; name: string; vendor: string; note: string;
    pricing: PlannerPricing; amount: number; payments: PlannerPayment[] }
  export interface PlannerTask { id: string; title: string; due: string | null; who: string; done: boolean }
  export interface PlannerDoc { budget: number | null; items: PlannerItem[]; tasks: PlannerTask[]; version: number }
  // w AdminApi:
  plannerGet(token: string): Promise<PlannerDoc>;
  /** inna wersja na serwerze → AdminError("conflict") */
  plannerSave(token: string, doc: PlannerDoc): Promise<PlannerDoc>;
  ```

- [ ] **Step 1: Test w `api.test.ts`** (wzór istniejących testów `hallSave`): `plannerSave` wysyła `{action:"admin", op:"plannerSave", token, doc}` i zwraca `r.doc`; odpowiedź `{ok:false,error:"conflict"}` → `AdminError` z `kind === "conflict"`.
- [ ] **Step 2:** `npx vitest run src/admin/api.test.ts` → FAIL.
- [ ] **Step 3:** Typy w `types.ts`; metody w `createAdminApi`, `unavailableAdminApi`, `lazyMockAdminApi`; w `mock.ts` dokument w pamięci (startowo pusty, `version: 0`) z `conflict` przy złej wersji, jak `hallSave` w atrapie.
- [ ] **Step 4:** `npx vitest run src/admin && npm run typecheck` → PASS.
- [ ] **Step 5: Commit** — `git add src/admin/types.ts src/admin/api.ts src/admin/mock.ts src/admin/api.test.ts` + `git commit -m "feat(planer): API panelu i atrapa"`.

### Task 3: Wyliczenia, lista startowa i CSV

**Files:**
- Create: `src/admin/planner.ts`
- Modify: `src/admin/csv.ts` (wyeksportować ogólne `csvTable`, `toCsv` z niego korzysta)
- Test: `src/admin/planner.test.ts`, `src/admin/csv.test.ts` (istniejące testy bez zmian muszą przejść)

**Interfaces:**
- Consumes: typy z Task 2; `summarize` z `src/admin/summary.ts`.
- Produces (`src/admin/planner.ts`):
  ```ts
  export const EMPTY_PLANNER: PlannerDoc;                      // { budget: null, items: [], tasks: [], version: 0 }
  export interface Headcount { wedding: number; confirmed: number; pending: number; afterParty: number }
  export function headcount(invs: AdminInvitation[]): Headcount;  // confirmed = totalAttending, pending = pendingPersons, wedding = suma, afterParty = afterParty.total
  export function itemCost(item: PlannerItem, hc: Headcount): number;
  export function itemPaid(item: PlannerItem): number;
  export interface PlannerTotals { budget: number | null; planned: number; paid: number; due: number; left: number | null }
  export function totals(doc: PlannerDoc, hc: Headcount): PlannerTotals;
  export interface Deadline { date: string; kind: "payment" | "task"; label: string; amount: number | null; overdue: boolean; refId: string }
  export function deadlines(doc: PlannerDoc, today: string): Deadline[];   // niezapłacone płatności z due + nieodhaczone zadania z due, rosnąco po dacie; overdue = date < today
  export function starterDoc(weddingDate: string, today: string, newId: () => string): Pick<PlannerDoc, "items" | "tasks">;
  export function parseZl(s: string): number | null;           // grosze albo null (błędne / ujemne)
  export function fmtZl(gr: number): string;
  export function budgetCsv(doc: PlannerDoc, hc: Headcount): string;
  export function tasksCsv(doc: PlannerDoc): string;
  // src/admin/csv.ts:
  export function csvTable(header: string[], rows: (string | number)[][]): string;  // BOM + ; + CRLF + neutralizacja formuł (obecne field())
  ```

- [ ] **Step 1: Testy w `planner.test.ts`:**
  - `headcount`: zaproszenie z 2 osobami potwierdzonymi + zaproszenie bez odpowiedzi z 3 osobami + odpowiedź z `afterParty: { wanted: true, persons: 2 }` → `{ confirmed: 2, pending: 3, wedding: 5, afterParty: 2 }`.
  - `itemCost`: `fixed` 650000 → 650000; `perGuest` 38000 przy `wedding: 86` → 3268000; `perAfterParty` 15000 przy `afterParty: 0` → 0.
  - `totals`: budżet 9200000, pozycje: fixed 650000 z płatnością 150000 zapłaconą i 500000 niezapłaconą; perGuest 38000 × 86 z zapłaconą 500000 → `{ planned: 3918000, paid: 650000, due: 3268000, left: 5282000 }`; nadpłata (zapłacone > koszt) nie zmniejsza `due` innych pozycji (`due` = Σ max(0, koszt − zapłacone)); `budget: null` → `left: null`.
  - `deadlines(doc, "2027-03-01")`: zapłacona płatność i zadanie `done` pominięte, bez `due` pominięte; kolejność po dacie; `due === "2027-03-01"` → `overdue: false`, `"2027-02-28"` → `overdue: true`.
  - `parseZl`: `"1 500,50 zł"` → 150050; `"1500.5"` → 150050; `"1 500"` → 150000; `"0"` → 0; `" 12,3 "` → 1230; `"-5"`, `"abc"`, `""`, `"1,234"` → null (więcej niż 2 cyfry po przecinku = błąd). Spacja nierozdzielająca (` `, wynik `fmtZl`) też akceptowana.
  - `fmtZl(150050)` zawiera `"1500,50"` po usunięciu odstępów i `"zł"`.
  - `starterDoc("2028-08-18", "2026-12-10", idGen)`: 17 pozycji z kwotą 0 (pierwsza „Sala i catering” `perGuest`, „Poprawiny” `perAfterParty`, reszta `fixed`); zadanie „Zarezerwować salę” z `done: true` i `due: null`; zadanie fotografa z `due: "2027-05-18"` (−15 mies.); przy `today = "2028-06-01"` zadania z terminem < today pominięte; wszystkie id unikalne.
  - `budgetCsv`: nagłówek `Kategoria;Nazwa;Usługodawca;Sposób;Cena/kwota;Koszt;Zapłacone;Do zapłaty;Najbliższy termin;Notatka`; pozycja o nazwie `=SUMA(A1)` → pole `'=SUMA(A1)`. `tasksCsv` nagłówek `Zadanie;Termin;Kto;Zrobione`, „Tak”/„Nie”.
- [ ] **Step 2:** `npx vitest run src/admin/planner.test.ts` → FAIL.
- [ ] **Step 3: Implementacja.** `csvTable` z obecnego `field()` w `csv.ts` (BOM, `;`, CRLF), `toCsv` przepisany na `csvTable` bez zmiany wyjścia. Lista startowa — dokładnie kategorie i zadania ze spec, sekcja „Lista startowa” (terminy: miesiące przed `weddingDate`, ten sam dzień miesiąca; −1 tydz. = −7 dni, −2 tyg. = −14 dni). W CSV kwoty jako liczba z przecinkiem bez „zł” (`"1500,50"`), żeby Excel liczył; „Sposób”: „kwota stała” / „za osobę (wesele)” / „za osobę (poprawiny)”.
- [ ] **Step 4:** `npx vitest run src/admin` → PASS.
- [ ] **Step 5: Commit** — `git add src/admin/planner.ts src/admin/planner.test.ts src/admin/csv.ts src/admin/csv.test.ts` + `git commit -m "feat(planer): wyliczenia budżetu, lista startowa i CSV"`.

### Task 4: Widok „Planer” i podpięcie w panelu

**Files:**
- Create: `src/admin/views/planner.ts`
- Modify: `src/admin/main.ts` (typ `View`, `VIEWS` — „Planer” między `plan` a `ustawienia`, `plannerView ??=`, reset przy wylogowaniu jak `hallView = null` l. 70), `src/admin/copy.ts` (`t.nav.planner = "Planer"`, `t.planner…`), `src/admin/admin.css`
- Test: `src/admin/views/planner.test.ts`

**Interfaces:**
- Consumes: Task 2 (typy, `AdminError("conflict")`), Task 3 (wszystkie eksporty `planner.ts`), `openModal`, `confirmModal`, `downloadBlob`, `warsawDay`.
- Produces:
  ```ts
  export interface PlannerViewOptions {
    load(): Promise<PlannerDoc>;
    save(doc: PlannerDoc): Promise<PlannerDoc>;   // conflict → AdminError("conflict")
    weddingDate: string;                           // config.date
    today(): string;                               // w panelu: () => warsawDay(new Date())
    notify(msg: string): void;
  }
  export function createPlannerView(o: PlannerViewOptions): { el: HTMLElement; update(invs: AdminInvitation[]): void };
  ```
  `main.ts` przekazuje `weddingDate` z `config.date` (config jest już ładowany dynamicznie w l. 359 — przekazać datę dalej do miejsca tworzenia widoku).

- [ ] **Step 1: Testy w `views/planner.test.ts`** (wzór `views/hall.test.ts`: `flush()`, `vi.fn()`):
  - pusty dokument → widoczne przyciski „Zacznij od gotowej listy” i „Zacznij od zera”; klik w pierwszy → `save` wywołane z 17 pozycjami i `version: 0`;
  - dokument z pozycją `perGuest` 38000 i `update(invs)` z 2 potwierdzonymi → w podsumowaniu „760” (zł); kolejne `update` z 3 → „1140” bez ponownego `load` (Review Focus 4);
  - odhaczenie zadania → `save` z `done: true` i wersją z ostatniego wczytania/zapisu; po zapisie następny zapis używa zwróconej wersji;
  - zapis w toku: drugie kliknięcie checkboxa przed rozstrzygnięciem pierwszego `save` nie wywołuje drugiego `save` (Review Focus 3);
  - `save` odrzuca `AdminError("conflict")` z formularza pozycji → formularz nadal w DOM z wpisaną nazwą, komunikat konfliktu i przycisk „Odśwież” wołający `load` (anty-cel: utrata danych);
  - `save` odrzuca `AdminError("server")` z formularza → formularz zostaje, komunikat `adminErrorText` (Review Focus 2);
  - kwota „-5” w formularzu → komunikat walidacji, `save` nie wywołane (Review Focus 1);
  - „Najbliższe terminy”: płatność z `due` < today ma klasę/oznaczenie przeterminowania;
  - usunięcie pozycji idzie przez `confirmModal` — anulowanie nie wywołuje `save`.
- [ ] **Step 2:** `npx vitest run src/admin/views/planner.test.ts` → FAIL.
- [ ] **Step 3: Implementacja widoku.** Układ wg spec, sekcja „Panel”: karty `adm-card` — Podsumowanie (z rozbiciem gości „86 = 70 potwierdzonych + 16 bez odpowiedzi”, pole budżetu z zapisem), Najbliższe terminy, Budżet (grupy po kategorii z sumą, „+ Dodaj wydatek”, „Pobierz budżet (CSV)”), Zadania (otwarte po terminie, bez terminu na końcu, `<details>` „Zrobione (n)”, „+ Dodaj zadanie”, „Pobierz zadania (CSV)”). Formularze w `openModal(..., { dismissible: false })` jak formularz gościa; płatności jako powtarzalne wiersze w formularzu pozycji. Jedna funkcja `commit(next: PlannerDoc)` robi zapis, blokadę kontrolek (`busy`), aktualizację wersji i obsługę błędów — wszystkie akcje przez nią. Id: `crypto.randomUUID().slice(0, 8)`. Na wąskim ekranie (< 640 px) wiersze jako karty; style tylko z istniejących zmiennych/klas plus minimum nowych w `admin.css`.
- [ ] **Step 4: Podpięcie w `main.ts`** jak `hallView` (l. 170–178): `plannerView ??= createPlannerView({ load: () => guard((tok) => api.plannerGet(tok)), save: (d) => guard((tok) => api.plannerSave(tok, d)), weddingDate, today: () => warsawDay(new Date()), notify: toast })`, `plannerView.update(inv)`, `main.replaceChildren(plannerView.el)`.
- [ ] **Step 5:** `npm test && npm run typecheck` → PASS (cały zestaw).
- [ ] **Step 6: Sprawdzenie w Chrome** (`npm run dev`, atrapa, `/admin/#planer`): na 384×832 i 1280×800 — lista startowa, dodanie wydatku z zaliczką, odhaczenie zadania, pobranie obu CSV i otwarcie w Excelu/Arkuszach (polskie znaki, kwoty jako liczby), brak poziomego przewijania na telefonie.
- [ ] **Step 7: Commit** — `git add src/admin/views/planner.ts src/admin/views/planner.test.ts src/admin/main.ts src/admin/copy.ts src/admin/admin.css` + `git commit -m "feat(planer): zakładka Planer w panelu"`.
