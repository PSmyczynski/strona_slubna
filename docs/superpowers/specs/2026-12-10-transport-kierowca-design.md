# Transport w panelu i strona kierowcy — projekt

Data: 2026-12-10 · Status: do akceptacji

## Po co

Przystanki autobusu są dziś wpisane na sztywno w `src/config/wedding.json` (`bus.stops`, same nazwy).
Każda zmiana to edycja pliku i nowe wdrożenie strony. Kierowca nie ma żadnego widoku — para musiałaby mu
ręcznie przepisywać, kto i gdzie wsiada. Para chce zarządzać całym transportem z panelu i dać kierowcy
osobną stronę na linku, tak jak DJ-owi.

## Cele

- Zakładka **„Transport”** w `/admin/`: przystanki (dodaj, popraw, usuń, kolejność), godzina i miejsce
  na mapie każdego, kto wsiada gdzie (nazwiska i liczba osób), link dla kierowcy.
- Strona **`/kierowca/`** na linku z kluczem (jak `/dj/`): przystanki po kolei z godzinami, liczbą osób
  i nazwiskami, przycisk „Nawiguj” przy każdym punkcie, dojazd do kościoła i sali.
- Gość wybiera przystanek z listy prowadzonej w panelu — nowy przystanek widać bez wdrażania strony.

## Poza zakresem

- Pozostałe pola `wedding.json` (harmonogram, nocleg, prezenty, opis autobusu) zostają w pliku.
- Gość nie dopisuje własnego przystanku (może poprosić w „Uwagach”).
- RSVP nie pyta, kto wraca o której — powroty zostają tekstem z `bus.info`.
- Kilka autobusów / kilku kierowców, śledzenie na żywo, SMS-y.
- Klikana mapa w panelu (nowa biblioteka i kafelki map) — miejsce wkleja się jako link lub współrzędne.

## Antycele (porażka, nawet jeśli „działa”)

- Gość, który zapisał się na autobus, znika z listy kierowcy (np. po zmianie nazwy lub usunięciu przystanku).
- Nazwiska gości dostępne bez klucza albo na stronie indeksowanej przez wyszukiwarki.
- Strona gości przestaje działać lub pokazuje pustą listę przystanków, bo transportu jeszcze nikt nie zapisał.

## Podejścia

- **A. Przystanki w arkuszu jako dokument z wersją (wybrane).** Karta „Transport”, jeden JSON z wersją
  i błędem `conflict`, jak planer i plan sali (`saveVersionedDoc_`). Serwer wysyła listę razem z zaproszeniem.
  Klucz kierowcy tworzy i zmienia panel.
- B. Przystanki zostają w `wedding.json`, panel tylko pokazuje i udostępnia — każda zmiana nadal wymaga wdrożenia.
- C. Przystanki jako wiersze w arkuszu, edytowalne w Sheets — więcej kodu; arkusz ma być tylko magazynem.

Para wybrała A: tylko ono daje zarządzanie przystankami z panelu.

## Model danych

Karta arkusza **„Transport”**, komórka A1, JSON:

```
TransportDoc = { version: number, stops: Stop[] }
Stop = { id: string, name: string, time: string | null, lat: number | null, lng: number | null }
```

- Kolejność w `stops` = kolejność trasy.
- `id`: `/^[A-Za-z0-9_-]{1,20}$/`, unikalne. `name`: 1–100 znaków po przycięciu, **unikalne bez względu
  na wielkość liter** (odpowiedzi gości wiążą się z przystankiem po nazwie). `time`: `HH:MM` (00:00–23:59)
  albo null. `lat` ∈ [-90, 90], `lng` ∈ [-180, 180], oba liczbami albo oba null.
- Najwyżej **20 przystanków**. Rozmiar dokumentu jak przy planerze (komunikat „Transport jest za duży”).
- Brak karty = `{ version: 0, stops: null }` — „transport jeszcze nie zapisany”.
- Pusta lista (`stops: []`) to świadoma decyzja „bez przystanków”: formularz nie pyta o przystanek, a serwer przyjmuje tylko `stop: null`.

**Odpowiedzi gości bez zmian:** nadal trzymają nazwę przystanku (`bus.stop`, kolumna „Przystanek”). Dzięki temu
arkusz zostaje czytelny, CSV i Podsumowanie działają jak dziś, a stare odpowiedzi nie wymagają migracji.

**Klucz kierowcy:** Script Property `DRIVER_KEY` (jak `DJ_KEY`), losowy, porównywany `safeEqual` po
`normalizeCode_`. Tworzy go i zmienia wyłącznie panel.

## Serwer (Apps Script)

`Logic.js` (czyste, testowane):
- `validateTransportDoc(doc)` → komunikat po polsku albo null (reguły z modelu danych).
- `driverManifest(stops, invitations)` → lista punktów trasy dla kierowcy. Dla każdego przystanku z `stops`:
  `{ id, name, time, lat, lng, seats, who: [{ name: envelopeName, seats }] }`. Odpowiedzi z nazwą spoza listy
  trafiają do osobnych pozycji `{ name, unknown: true, ... }` (po jednej na nazwę), a bez przystanku — do jednej
  pozycji „bez przystanku”. Liczą się tylko aktualne odpowiedzi z `bus.wanted`. Ta sama reguła co
  `summary.ts` (`byStop`), żeby panel i kierowca pokazywali te same liczby.

`Code.js`:
- `SHEET_TRANSPORT = "Transport"`; odczyt przez `readJsonDoc_`, zapis przez `saveVersionedDoc_`.
- Admin (z tokenem): `transportGet` → `{ doc, driverKey | null }`; `transportSave(doc)` → nowa wersja albo
  `conflict`; `driverKeyNew` → nowy klucz (stary przestaje działać od razu).
- Kierowca: `POST {action:"driver", key}` → `forbidden` przy złym/braku klucza; inaczej
  `{ ok, stops: driverManifest(...) }`.
- Zaproszenie gościa: odpowiedź `invitation` dostaje pole `stops` — `[{ name, time }]` z dokumentu albo `null`,
  gdy transport nie jest zapisany. Bez współrzędnych i bez nazwisk.
- RSVP: gdy dokument istnieje, `bus.stop` musi być jedną z jego nazw (inaczej „Wybierz przystanek z listy”).
  Gdy nie istnieje — jak dziś (tylko długość).

## Strona gości

- Lista przystanków: `stops` z odpowiedzi zaproszenia; przy `null` albo bez kodu — `cfg.bus.stops` z pliku
  (zapas na czas, zanim para zapisze transport, i dla strony bez kodu).
- Karta „Autobus” pokazuje listę z pliku, a po wczytaniu zaproszenia podmienia ją na listę z serwera.
- W formularzu opcja ma etykietę „14:00 — Wrocław, Dworzec Główny”, gdy jest godzina; wartością zostaje nazwa.
- Jeśli wcześniej wybrany przystanek nie istnieje już na liście, formularz czyści wybór i prosi o wybranie
  przystanku ponownie (zamiast wysyłać nazwę, którą serwer odrzuci).

## Panel → Transport

Zakładka między „Plan sali” a „Planer”. Od góry:

1. **Przystanki** — kolejno: godzina, nazwa, liczba osób, przyciski ✎ / ↑ / ↓ / usuń. Pod listą „→ Kościół”
   (z `cfg.ceremony`). Rozwijana lista „kto” przy każdym przystanku (jak w Podsumowaniu).
   - Pozycje „spoza listy” (stara nazwa po zmianie lub usunięciu) są wyróżnione z dopiskiem
     „przystanek zmieniony lub usunięty — te osoby trzeba przenieść ręcznie”. Nikt nie znika.
   - „Bez przystanku: N os.” na końcu.
   - Formularz przystanku: nazwa, godzina, miejsce (pole tekstowe). Miejsce przyjmuje współrzędne
     „51.0989, 17.0364” albo link Google Maps z `@lat,lng` lub `q=lat,lng`. Krótkie linki
     `maps.app.goo.gl` nie da się odczytać bez sieci → komunikat „Wklej współrzędne (w Mapach Google: prawy
     klik na miejscu)”. Pole może zostać puste.
   - Zmiana nazwy przystanku, który ktoś wybrał, pokazuje ostrzeżenie: te osoby zostaną pod starą nazwą
     jako „spoza listy”.
   - Pusty transport: przycisk „Zacznij od listy ze strony” wstawia przystanki z `cfg.bus.stops`
     (bez godzin i współrzędnych).
2. **Link dla kierowcy** — adres `${siteUrl}/kierowca/?k=KLUCZ`, „Kopiuj”, „Nowy link” (z potwierdzeniem:
   stary przestanie działać). Bez klucza: „Utwórz link”.

Zapis i konflikty dokładnie jak w planerze: każda zmiana zapisuje się od razu, kontrolki zablokowane w trakcie,
przy `conflict` komunikat z „Odśwież”, formularz zostaje otwarty z treścią przy błędzie.

## Strona kierowcy `/kierowca/`

Osobny wpis w `vite.config.ts` (jak `dj`), `noindex, nofollow`, bez wspólnego CSS strony gości (jak DJ).
Klucz z `?k=`. Zły klucz → „Nieprawidłowy link kierowcy”, bez danych.

```
Dojazd na ślub · 18.08.2028
14:00  Wrocław, Dworzec Główny   18 os.   [Nawiguj]
       Kowalscy — 2 · Nowak Anna — 1 · …
14:40  Kąty Wrocławskie, Rynek    9 os.   [Nawiguj]
⚠ Stary przystanek „Rynek Kąty” 2 os.
Bez przystanku: 3 os.
15:30  Kościół …                          [Nawiguj]
Po ceremonii: kościół → sala …            [Nawiguj]
Powroty: (tekst bus.info)
[Cała trasa w Google Maps]       [Odśwież]
```

- Kościół i sala z `wedding.json` (`ceremony`, `reception`; już publiczne). Bez `ceremony` trasa kończy się na sali, a wiersza „Po ceremonii” nie ma.
- „Nawiguj”: `https://www.google.com/maps/dir/?api=1&destination=<lat,lng albo nazwa>` — bez klucza API.
- „Cała trasa”: `origin` = pierwszy przystanek, `waypoints` = kolejne, `destination` = kościół. Google
  ogranicza liczbę punktów pośrednich w takim linku (do sprawdzenia w dokumentacji Google Maps URLs przy
  budowie); gdy przystanków jest więcej, przycisk nie pojawia się, zostają pojedyncze „Nawiguj”.
- Dane wczytywane przy otwarciu i przyciskiem „Odśwież” (bez automatycznego odświeżania — kierowca jedzie).

## Testy

- `Logic.test.ts`: `validateTransportDoc` (poprawny + odrzucenia: duplikat nazwy różniący się wielkością
  liter, zły czas, połowa współrzędnych, 21 przystanków, złe id), `driverManifest` (grupowanie, stara nazwa,
  bez przystanku, odpowiedź bez autobusu pominięta), RSVP z dokumentem: przystanek spoza listy odrzucony.
- `Code.test.ts`: `transportGet/Save` (pusty, wersja, conflict, za duży, bez tokena), `driverKeyNew`,
  `driver` (zły klucz → forbidden, brak klucza w ustawieniach → forbidden, dobry → manifest),
  `invitation` z `stops`.
- Panel: widok Transport (dodanie, kolejność, ostrzeżenie przy zmianie nazwy, „spoza listy”, link i nowy link,
  conflict); parser miejsca (współrzędne, oba formaty linków, krótki link → błąd).
- Strona gości: etykieta z godziną, lista z serwera zamiast pliku, czyszczenie nieistniejącego przystanku.
- Kierowca: zły klucz, lista z nazwiskami, linki nawigacji, brak „całej trasy” ponad limit.
- Ręcznie w Chrome: panel i strona kierowcy na telefonie (~384 px) i komputerze.

## Wdrożenie

Nowe `Code.js` i `Logic.js` do Apps Script + nowa wersja wdrożenia (dopisać w `apps-script/README.md`).
Karta „Transport” powstaje przy pierwszym zapisie. Do tego czasu strona działa na liście z pliku.

## Decyzje projektanta (do sprawdzenia przez parę)

1. Odpowiedzi wiążą się z przystankiem **po nazwie**, nie po id — zgodność ze starymi odpowiedziami i czytelny
   arkusz. Koszt: zmiana nazwy po zapisach zostawia te osoby pod starą nazwą, z ostrzeżeniem w panelu i u kierowcy.
2. Kierowca widzi **nazwę z koperty i liczbę miejsc** (np. „Kowalscy — 2”), bo RSVP nie pyta, kto konkretnie
   jedzie autobusem.
3. Godzina przystanku jest widoczna także dla gości (w formularzu).
4. Limit 20 przystanków.
5. Link kierowcy zmienia się tylko ręcznie („Nowy link”); nie wygasa sam.
