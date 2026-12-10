# Planer: budżet i zadania w panelu — projekt

Status: szkic do akceptacji Piotra (2026-12-10). Uzupełnia `2026-12-06-panel-administratora-design.md`.

## Po co

Piotr i Natalia chcą prowadzić przygotowania do wesela w panelu `/admin/`, a nie w osobnym arkuszu czy aplikacji:
ile planują wydać, ile już zapłacili, co i kiedy trzeba jeszcze zapłacić, oraz co jest do zrobienia. Panel zna
odpowiedzi RSVP, więc koszty liczone „za osobę” (talerzyk, poprawiny) mogą się przeliczać same — tego nie da
arkusz ani gotowa aplikacja (Bridebook, WeddingWire, Zola).

Research (2026-12-10): trackery budżetu weselnego mają te same pola — kategoria, usługodawca, kwota planowana
i rzeczywista, zaliczka, pozostało do zapłaty, termin płatności, status — oraz osobną listę płatności po terminie
i rezerwę 5–10%. Checklisty (The Knot, Zola, Joy) układają zadania miesiącami przed ślubem. Talerzyk to w Polsce
ok. 50–60% kosztu wesela.

## Cele

1. Nowa zakładka **„Planer”** (`#planer`) w panelu, za „Plan sali”, przed „Ustawienia”.
2. **Podsumowanie** u góry: budżet (kwota, którą chcą wydać — opcjonalna), zaplanowane (suma kosztów pozycji),
   zapłacone, do zapłaty, zostaje (budżet − zaplanowane; ujemne = przekroczenie, na czerwono), liczba gości
   użyta do wyliczeń.
3. **Najbliższe terminy**: niezapłacone płatności z terminem + nieodhaczone zadania z terminem, razem, po dacie;
   po terminie na czerwono.
4. **Budżet**: lista pozycji (wydatków), każda z kategorią, nazwą, opcjonalnie usługodawcą i notatką, sposobem
   liczenia kosztu i listą płatności (np. zaliczka + reszta), każda płatność z kwotą, terminem i znacznikiem
   „zapłacone”.
5. **Sposób liczenia kosztu pozycji**: kwota stała, **za osobę na weselu** albo **za osobę na poprawinach**
   (cena × liczba osób z RSVP, przeliczane przy każdym wczytaniu).
6. **Zadania**: tytuł, termin (opcjonalny), kto (krótki tekst, opcjonalny), zrobione/niezrobione.
7. **Lista startowa**: przy pustym planerze przycisk „Zacznij od gotowej listy” wstawia typowe kategorie
   i zadania (niżej); obok „Zacznij od zera”.
8. **Eksport CSV**: „Pobierz budżet (CSV)” i „Pobierz zadania (CSV)” — czytelna kopia, bo w arkuszu dane leżą
   jako jeden blok JSON.

## Nie-cele

- Przypomnienia e-mailem/powiadomienia o terminach.
- Pokazywanie planera lub kwot gdziekolwiek poza zalogowanym panelem (strona gości, DJ).
- Edycja planera w Google Sheets, wiele walut, podział kosztów między rodziny, załączniki (umowy, faktury).
- Zmiany w zakładce „Podsumowanie”.

## Anty-cele (porażka, nawet jeśli działa)

- Ciche nadpisanie zmian drugiej osoby przy równoczesnej edycji.
- Utrata wpisanych danych (np. po błędzie zapisu formularz znika razem z treścią).
- Kwoty widoczne bez logowania.
- Sumy z błędami zaokrągleń (0,1 + 0,2).

## Ograniczenia

- Zaplecze: Apps Script + arkusz, jak reszta panelu; ta sama autoryzacja tokenem (`handleAdmin_`).
- Jedna komórka arkusza ≤ 50 000 znaków (`MAX_CELL_CHARS`).
- Panel ma działać na telefonie (S26 Ultra ~384 px) i komputerze; nawigacja zakładek już się zawija.
- Bez nowych zależności.

## Podejścia

| | Na czym polega | Za | Przeciw |
|---|---|---|---|
| **A — wybrane** | Jeden dokument JSON z wersją w karcie arkusza „Planer”, jak plan sali | najmniej kodu (powtórzenie wzoru `hallGet`/`hallSave`), ochrona przed nadpisaniem, RSVP od ręki | w arkuszu nieczytelny blok — stąd eksport CSV |
| B | Karty „Budżet” i „Zadania” wiersz po wierszu | edycja także w Sheets | dużo więcej kodu (id wierszy, scalanie, ręcznie przestawione kolumny); arkusz ma być tylko magazynem |
| C | Podlinkowany szablon Google Sheets | prawie zero kodu | brak powiązania z RSVP, logowanie Google, dwa miejsca do pilnowania |

Piotr wybrał A (2026-12-10).

## Projekt

### Dane

```ts
interface PlannerDoc {
  budget: number | null;          // grosze; kwota, którą chcą wydać
  items: PlannerItem[];
  tasks: PlannerTask[];
  version: number;
}
interface PlannerItem {
  id: string;                     // losowe, [A-Za-z0-9_-]{1,20}
  category: string;               // ≤ 40 znaków
  name: string;                   // ≤ 80, niepuste
  vendor: string;                 // ≤ 80
  note: string;                   // ≤ 300
  pricing: "fixed" | "perGuest" | "perAfterParty";
  amount: number;                 // grosze: kwota stała albo cena za osobę; całkowita ≥ 0
  payments: { amount: number; due: string | null; paid: boolean }[];  // grosze; due "YYYY-MM-DD"
}
interface PlannerTask {
  id: string;
  title: string;                  // ≤ 120, niepuste
  due: string | null;             // "YYYY-MM-DD"
  who: string;                    // ≤ 40
  done: boolean;
}
```

Kwoty jako **całkowite grosze** (anty-cel: błędy zaokrągleń); w formularzach i widoku złote z przecinkiem
(`1 500,00 zł`, formatowanie `Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" })`).

Limity (decyzja projektanta, mieszczą się w 50 000 znaków z zapasem): ≤ 150 pozycji, ≤ 10 płatności na
pozycję, ≤ 200 zadań, kwoty ≤ 10 mln zł.

### Wyliczenia (czysta funkcja w `src/admin/planner.ts`, z testami)

- **Goście wesela** = potwierdzone osoby + osoby bez odpowiedzi (`summarize(inv).totalAttending +
  pendingPersons`) — przed RSVP to górne oszacowanie, potem zbliża się do rzeczywistości (osoby towarzyszące bez
  odpowiedzi nie są liczone, bo nie wiadomo, czy przyjdą). Podsumowanie pokazuje
  rozbicie („86 = 70 potwierdzonych + 16 bez odpowiedzi”). *Decyzja projektanta.*
- **Goście poprawin** = `summarize(inv).afterParty.total`.
- Koszt pozycji: `fixed` → `amount`; `perGuest` → `amount × goście wesela`; `perAfterParty` → `amount × goście
  poprawin`.
- Zapłacone pozycji = suma płatności `paid`. Do zapłaty pozycji = koszt − zapłacone (może być ujemne, gdy
  zapłacono więcej — wtedy pokazujemy „nadpłata”).
- Podsumowanie: zaplanowane = Σ kosztów, zapłacone = Σ zapłaconych, do zapłaty = Σ max(0, do zapłaty),
  zostaje = budżet − zaplanowane (tylko gdy budżet ustawiony).
- Pozycja bez żadnej płatności z terminem nie trafia do „Najbliższych terminów”. Płatności nie muszą sumować
  się do kosztu (np. reszta jeszcze bez terminu) — „do zapłaty” liczymy od kosztu, nie od płatności.

### Serwer (Apps Script)

- Karta arkusza **„Planer”**, JSON w A1 — kopia wzoru `readHallDoc_`/`adminHallSave_`.
- Operacje w `handleAdmin_`: `plannerGet` → `{ ok, doc }` (brak = `{ budget: null, items: [], tasks: [],
  version: 0 }`), `plannerSave` → walidacja `validatePlannerDoc` (Logic.js, z testami w Logic.test.ts),
  sprawdzenie wersji (`hallVersionOk` — ta sama reguła), zapis z `version + 1`, lock, limit 50 000 znaków.
  Błędy: `invalid` (+komunikat po polsku), `conflict`, `server`.
- Walidacja na serwerze jest granicą zaufania: typy, długości, limity, format daty, kwoty całkowite ≥ 0, unikalne id.

### Panel

- `AdminApi`: `plannerGet(token)`, `plannerSave(token, doc)`; w `api.ts`, `unavailableAdminApi`,
  `lazyMockAdminApi`, `mock.ts` (atrapa trzyma dokument w pamięci i zwraca `conflict` przy złej wersji).
- Widok `src/admin/views/planner.ts`, tworzony raz jak `hallView` (`plannerView ??= …`), z `update(inv)` przy
  odświeżeniu listy gości (przeliczenie „za osobę” bez ponownego wczytania dokumentu).
- **Zapis od razu po każdej zmianie** (zapis w formularzu, odhaczenie zadania/płatności, usunięcie, zmiana
  budżetu) — całego dokumentu z wersją. Nie ma stanu „niezapisane”. W trakcie zapisu kontrolki zablokowane.
  *Decyzja projektanta: prostsze niż przycisk „Zapisz” planu sali, a zmiany są małe.*
- **Konflikt** (ktoś zapisał w międzyczasie): komunikat „Ktoś inny właśnie zapisał zmiany — odśwież” +
  przycisk „Odśwież”; otwarty formularz zostaje z treścią, żeby niczego nie przepisywać od nowa.
  Inny błąd zapisu: komunikat w formularzu, formularz zostaje (anty-cel: utrata danych).
- Dodawanie/edycja pozycji i zadania w oknie `openModal` (jak formularz gościa). Płatności edytowane w formularzu
  pozycji: wiersze „kwota / termin / zapłacone” z „+ Dodaj płatność” i „Usuń”. Odhaczanie zadania i płatności
  bezpośrednio na liście (checkbox). Usuwanie z potwierdzeniem w oknie panelu (nie `confirm()`).
- Lista budżetu pogrupowana po kategorii z sumą kategorii; zadania: nieodhaczone po terminie (bez terminu na
  końcu), zrobione zwinięte pod „Zrobione (n)”.
- Teksty w `src/admin/copy.ts` (`t.planner…`, `t.nav.planner`). Style w `admin.css` istniejącymi klasami
  (`adm-card`, `adm-btn`, `adm-input`…); na wąskim ekranie wiersze jako karty, nie szeroka tabela.
- CSV przez istniejące `csv.ts` + `download.ts`. Budżet: kategoria, nazwa, usługodawca, sposób, cena/kwota,
  koszt, zapłacone, do zapłaty, najbliższy termin, notatka. Zadania: tytuł, termin, kto, zrobione.

### Lista startowa

Kategorie (pozycje z kwotą 0, do uzupełnienia): Sala i catering (za osobę), Alkohol i napoje, Tort i słodki stół,
Muzyka (zespół/DJ), Fotograf, Kamerzysta, Kwiaty i dekoracje, Strój panny młodej, Strój pana młodego, Obrączki,
Ślub — kościół/USC, Zaproszenia i papeteria, Transport gości (autobus), Noclegi, Poprawiny (za osobę poprawin),
Podziękowania dla gości, Rezerwa.

Zadania z terminami liczonymi od `config.date` (wesele 18.08.2028), pominięte, jeśli termin już minął przy
wczytaniu listy (decyzja projektanta): ustalić budżet i listę gości (−18 mies.), zarezerwować salę (wstawione jako zrobione),
fotograf i kamerzysta (−15), muzyka (−15), ksiądz/USC — termin
(−12), strój panny młodej (−9), zaproszenia — wysłać linki/QR (−4), obrączki (−3), autobus — przystanki (−3),
ostateczna liczba gości do sali (−1), plan stołów (−1), rozliczenie z salą (−1 tydz.), podziękowania (−2 tyg.).
Daty i treść do poprawienia przez parę po wczytaniu.

### Testy

- `Logic.test.ts`: `validatePlannerDoc` (poprawny dokument, każdy rodzaj błędu, limity), reguła wersji.
- `planner.test.ts`: wyliczenia (fixed/perGuest/perAfterParty, nadpłata, budżet null, terminy po dacie, grosze).
- `views/planner.test.ts` (jsdom): dodanie pozycji → zapis z wersją; konflikt → komunikat i formularz zostaje;
  lista startowa; odhaczenie zadania.
- Sprawdzenie w Chrome na ~384 px i na komputerze (atrapa z `npm run dev`).

## Zostaje budowniczemu

Układ i wygląd wierszy w ramach istniejących stylów panelu, nazwy plików pomocniczych, dokładne teksty
komunikatów, generowanie id, kolejność kategorii w liście startowej.
