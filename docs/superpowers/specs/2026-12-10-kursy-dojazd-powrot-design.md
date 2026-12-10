# Kursy autobusu: dojazd i powrót — projekt

Data: 2026-12-10 · Status: zaakceptowany (z limitem miejsc i przenoszeniem) · Rozwija: `2026-12-10-transport-kierowca-design.md`

## Po co

Zakładka „Transport” ma dziś jedną listę przystanków (dojazd), a cel jest na sztywno kościołem z `wedding.json`.
Powrót to tylko tekst w `bus.info` („Kursy powrotne o 1:00 i o 4:00”). Para chce planować w panelu **dojazd
na wesele i powrót z wesela** jako osobne trasy z własnymi przystankami i miejscem docelowym, a kursy powrotne
mają być konfigurowalne. Gość ma sam wybrać, skąd jedzie i dokąd wraca.

## Cele

- **Kurs** = kierunek (dojazd / powrót), godzina wyjazdu, własna lista przystanków (kolejność = trasa) i miejsce:
  cel dojazdu albo start powrotu. Dowolna liczba kursów w obu kierunkach.
- Gość w RSVP osobno: **dojazd** (kurs, gdy jest więcej niż jeden; przystanek; liczba miejsc) i **powrót**
  (kurs, przystanek tego kursu, liczba miejsc albo „nie wracam autobusem”).
- Kierowca widzi każdy kurs osobno: przystanki z godzinami, kto wsiada (dojazd) lub wysiada (powrót), nawigacja.
- Odpowiedzi wiążą się z kursem i przystankiem **po identyfikatorze** — poprawka nazwy nikogo nie gubi.
- **Limit miejsc** na kurs: pełny kurs nie przyjmuje nowych zapisów, panel pokazuje zajętość.
- **Przenoszenie gościa** w panelu na inny kurs lub przystanek tego samego kierunku (także przypisanie powrotu
  gościom z „powrotem nieokreślonym”).

## Poza zakresem

- Różni kierowcy / osobne linki na kurs (jeden link kierowcy pokazuje wszystkie kursy).
- Zmiana `bus.info` — tekst zostaje jako dodatkowa informacja.

## Antycele

- Gość, który zapisał się na autobus, znika z listy kierowcy albo panelu.
- Stare odpowiedzi (sprzed zmiany) blokują gościowi poprawienie RSVP.
- Gość widzi przystanki kursu, którego nie wybrał, albo może wysłać przystanek spoza wybranego kursu.

## Podejścia

- **A. Jeden wzór „kursu” dla obu kierunków (wybrane).** Ten sam element w panelu, formularzu i u kierowcy;
  wiązanie po id.
- B. Dojazd jak dziś + osobne kursy powrotne — dwa mechanizmy, dojazd dalej po nazwie.
- C. Gość tylko „wracam autobusem”, para przydziela kurs i przystanek — odrzucone: para chce, by gość wybierał sam.

## Model danych

Karta „Transport”, A1, dokument z wersją (bez zmian w mechanizmie zapisu i `conflict`):

```
TransportDoc = { version, courses: Course[] | null }          // null = transport niezapisany
Course = { id, dir: "there" | "back", time: "HH:MM" | null, seats: number | null,   // limit; null = bez limitu
           place: { name, lat, lng } | null,                   // dojazd: cel; powrót: start. null = z configu
           stops: Stop[] }
Stop   = { id, name, time: "HH:MM" | null, lat: number | null, lng: number | null }
```

- id kursów i przystanków: `/^[A-Za-z0-9_-]{1,20}$/`, unikalne w całym dokumencie.
- `seats`: liczba całkowita 1–100 albo null.
- Najwyżej **8 kursów**, **20 przystanków na kurs**; nazwy przystanków unikalne (bez względu na wielkość liter)
  w obrębie kursu; `place.name` 1–100 znaków; reguły czasu i współrzędnych jak dotąd.
- `place: null` → dojazd: `cfg.ceremony ?? cfg.reception`; powrót: `cfg.reception`.
- **Migracja przy odczycie** (serwer i panel, jedna funkcja w `Logic.js` + lustrzana w TS): stary dokument
  `{ version, stops: [...] }` czytany jest jako `courses: [{ id: "dojazd", dir: "there", time: null, place: null,
  stops }]`. Pierwszy zapis z panelu zapisuje już nowy kształt.

**Odpowiedź gościa (RSVP):**

```
bus     = { wanted, seats, course: string | null, stop: string | null, label?: string }   // dojazd
busBack = { wanted, seats, course: string | null, stop: string | null, label?: string }   // powrót (nowe)
```

- `course` i `stop` to id. `label` dopisuje **serwer** przy zapisie („14:00 · Wrocław, Dworzec”) — po usunięciu
  kursu/przystanku panel i kierowca nadal mają czytelną nazwę.
- **Stare odpowiedzi** (`bus.stop` = nazwa, brak `course`): przy grupowaniu i przy otwarciu formularza
  dopasowanie po nazwie do przystanków kursów dojazdu; bez dopasowania → „spoza listy” z nazwą. Ich `busBack`
  nie istnieje → „powrót nieokreślony”.
- Arkusz „Odpowiedzi”: kolumna „Przystanek” dostaje etykietę dojazdu; nowe kolumny **na końcu** (za
  „Osoby poprawiny”, jak przy poprawinach): „Powrót” (TAK/NIE), „Miejsca powrót”, „Kurs powrotny”.

## Serwer (Apps Script)

`Logic.js`:
- `normalizeTransportDoc(doc)` — migracja starego kształtu; `validateTransportDoc(doc)` dla nowego kształtu.
- `validateResponse`: gdy dokument istnieje — `bus.wanted` wymaga `course` będącego kursem dojazdu (gdy jest
  dokładnie jeden, klient i tak go wysyła), `stop` null albo id przystanku **tego** kursu; analogicznie `busBack`
  z kursem powrotu. Bez dokumentu: `bus` jak dziś (nazwa z configu), `busBack` niedozwolone. Miejsca 1..liczba
  obecnych. Komunikat przy zmienionym kursie/przystanku: „Wybierz przystanek z listy” (klient już na to reaguje).
- `normalizeResponse` dopisuje `label` z dokumentu.
- `driverManifest(doc, invitations)` → `[{ course, entries: Entry[] }]` per kurs, w kolejności dokumentu;
  `Entry` jak dziś (`stop` / `unknown` / `none`). Stare odpowiedzi dopasowane po nazwie do kursu dojazdu
  (gdy kursów dojazdu jest kilka — do pierwszego, w którym nazwa występuje).

`Code.js`: zaproszenie dostaje `transport: { courses: [{ id, dir, time, placeName, stops: [{ id, name, time }] }] } | null`
zamiast `stops` (bez współrzędnych i nazwisk). Każdy kurs ma też `free: number | null` — wolne miejsca liczone
bez bieżącej odpowiedzi tego zaproszenia (null = bez limitu). `transportGet/Save`, `driverKeyNew`, `driver` — bez zmian w protokole poza kształtem.

## Limit miejsc

- Zajętość kursu = suma `seats` z bieżących odpowiedzi (Aktualna = TAK), które wskazują ten kurs.
- **RSVP:** pod tą samą blokadą co zapis (`LockService`) serwer liczy zajętość bez starej odpowiedzi tego
  zaproszenia; gdy nowe miejsca się nie mieszczą → błąd „Brak wolnych miejsc w tym kursie — wybierz inny”.
  Formularz pokazuje wtedy ten komunikat z prośbą o odświeżenie (jak przy zmienionej liście przystanków).
- **Formularz:** kurs bez wolnych miejsc jest w liście wyłączony z dopiskiem „brak miejsc” (chyba że gość już
  na nim jest); przy kursie z limitem pole miejsc ma maksimum = min(obecni, wolne) i dopisek „zostało N miejsc”.
- **Panel:** w nagłówku kursu „32 / 50 miejsc”, na czerwono przy przepełnieniu. Limit można ustawić poniżej
  zajętości (panel ostrzega, nikogo nie wyrzuca). Kierowca widzi tylko liczbę osób, bez limitu.

## Przenoszenie gościa (panel)

- Przy każdej osobie w kursie (także w grupach „spoza listy” i „bez przystanku”) przycisk „Przenieś”: okno
  z wyborem kursu tego samego kierunku i jego przystanku. Przy „Powrót nieokreślony” ten sam przycisk
  przypisuje powrót (miejsca = miejsca z dojazdu).
- Nowa operacja panelu `busMove { code, dir, course, stop }`: serwer pod blokadą bierze bieżącą odpowiedź,
  podmienia `bus` lub `busBack` (z nową etykietą), dopisuje ją jako nowy wiersz (stary dostaje Aktualna = NIE)
  z `movedBy: "panel"` w JSON. Sprawdza kierunek kursu i przystanek; **limitu nie egzekwuje** — przy
  przepełnieniu panel pyta „Kurs będzie przepełniony (52 / 50). Przenieść mimo to?”.
- Gość bez odpowiedzi albo bez autobusu nie ma czego przenosić — przycisku nie ma.
- Historia odpowiedzi pokazuje taki wpis z dopiskiem „zmiana w panelu”. Gość, otwierając formularz, widzi
  przeniesiony wybór i może go zmienić.

## Strona gości

- Karta „Autobus”: „Dojazd” — przystanki z godzinami (z kursu/kursów dojazdu) i cel; „Powrót” — kursy
  z godzinami i przystankami. Przy transporcie niezapisanym — jak dziś (lista z `wedding.json`).
- Formularz (tylko zaproszenia z flagą „Autobus”):
  - „Pojedziecie autobusem na ślub?” tak/nie → kurs (select, tylko gdy > 1 kurs dojazdu), przystanek, miejsca.
  - „Wracacie autobusem?” tak/nie (tylko gdy jest ≥ 1 kurs powrotu) → kurs (select „1:00”, „4:00”),
    przystanek **wybranego** kursu (lista zmienia się po zmianie kursu; wybór spoza kursu jest czyszczony), miejsca.
  - Podsumowanie po wysłaniu: „Dojazd: 2 miejsca, Wrocław” · „Powrót: kurs 1:00, Kąty, 2 miejsca”.

## Panel → Transport

- Karty kursów, najpierw dojazd, potem powrót. Nagłówek kursu: kierunek, godzina, cel/start („→ Kościół …” /
  „Start: Sala Sarah”), liczba osób; przyciski: edytuj kurs, usuń kurs (z potwierdzeniem i liczbą osób).
- W kursie: przystanki jak dziś (dodaj, edytuj, ↑↓, usuń, kto wsiada/wysiada), grupa „spoza listy” (odpowiedzi
  z usuniętym kursem/przystankiem — pokazane z `label`), „bez przystanku”.
- „Powrót nieokreślony: N os.” — goście z dojazdem, ale bez odpowiedzi o powrocie (stare odpowiedzi), z listą,
  żeby wiedzieć, kogo dopytać.
- Przyciski „+ Kurs dojazdu”, „+ Kurs powrotu”. Formularz kursu: godzina, miejsce (nazwa + współrzędne/link;
  puste = z configu).
- Pusty transport: „Zacznij od listy ze strony” tworzy jeden kurs dojazdu z przystankami z configu.
- Link kierowcy bez zmian.
- Podsumowanie: kafelek „Autobus” = suma miejsc dojazdu; dodatkowy kafelek „Powrót autobusem”. Lista
  „Autobus” wg przystanków pokazuje etykiety (dojazd). CSV gości: nowe kolumny powrotu.

## Strona kierowcy

Sekcja na każdy kurs: „Dojazd · 14:00 → Kościół …” / „Powrót · 1:00 z Sali Sarah”. Wiersze jak dziś
(„wsiada” / „wysiada”), „Nawiguj” przy każdym punkcie, „Cała trasa” per kurs (≤ 3 punkty pośrednie; dojazd:
przystanki → cel; powrót: start → przystanki). Na końcu `bus.info`.

## Testy

- `Logic.test.ts`: migracja starego dokumentu; walidacja (kursy, limity, duplikaty id, przystanek z innego kursu);
  `validateResponse` (kurs dojazdu wymagany, przystanek spoza kursu, `busBack` bez dokumentu, miejsca);
  `normalizeResponse` dopisuje `label`; `driverManifest` (dwa kursy powrotu, stara odpowiedź po nazwie, usunięty przystanek);
  zajętość kursu (bez własnej odpowiedzi), odrzucenie przepełnienia.
- `Code.test.ts`: RSVP odrzucone przy pełnym kursie, zmiana odpowiedzi na tym samym kursie przechodzi;
  `busMove` (podmiana, nowy wiersz, zły kierunek, brak odpowiedzi, przypisanie powrotu).
- `Code.test.ts`: zaproszenie z `transport`, RSVP z powrotem → nowe kolumny w arkuszu, kierowca per kurs.
- Panel: zajętość i przepełnienie, „Przenieś” (z ostrzeżeniem o limicie), kursy (dodaj/edytuj/usuń), przystanki w kursie, „powrót nieokreślony”, stara odpowiedź po nazwie.
- Formularz: kurs bez miejsc wyłączony, maksimum miejsc, komunikat „brak miejsc”; pytanie o powrót tylko przy kursach powrotu, zmiana kursu czyści przystanek, wysyłka obu kierunków,
  otwarcie starej odpowiedzi (nazwa → id).
- Kierowca: sekcje kursów, linki tras.
- Chrome: panel, formularz i kierowca na ~384 px i komputerze.

## Wdrożenie

Nowe `Code.js`, `Logic.js` i `Setup.js` (nagłówki) + nowa wersja wdrożenia; strona i Apps Script razem.
Zapisany już dokument transportu działa bez ręcznej migracji.

## Decyzje projektanta (do sprawdzenia przez parę)

1. Jeden link kierowcy dla wszystkich kursów.
2. Liczba miejsc osobno na dojazd i powrót.
3. Stare odpowiedzi: dojazd dopasowany po nazwie, powrót „nieokreślony” — panel pokazuje, kogo dopytać.
4. Limity: 8 kursów, 20 przystanków na kurs.
5. Przy jednym kursie dojazdu formularz nie pyta o kurs, tylko o przystanek.
6. Limit miejsc jest na kurs (nie na przystanek); przekroczyć go może tylko panel, z ostrzeżeniem.
7. Przenoszenie działa w obrębie kierunku i nie zmienia liczby miejsc gościa.
