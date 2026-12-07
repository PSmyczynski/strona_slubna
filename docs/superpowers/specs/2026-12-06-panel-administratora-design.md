# Panel administratora — projekt

Status: zaakceptowany przez parę (2026-12-06) — hasło jako solony skrót w Script Properties (nie w kodzie strony, nie w komórkach arkusza). Uzupełnia spec `2026-12-06-strona-slubna-design.md`.

## Po co

Piotr i Natalia mają zarządzać gośćmi i śledzić odpowiedzi w wygodnym panelu na stronie, także z telefonu,
zamiast ręcznie edytować arkusz Google. Panel **całkowicie zastępuje pracę w arkuszu**; arkusz zostaje tylko jako
magazyn danych i kopia zapasowa, do której nie trzeba zaglądać (decyzja pary). Podsumowanie ma się dać łatwo
wyeksportować jako **czytelny raport** (decyzja pary).

## Cele

1. Logowanie hasłem pod adresem `/admin` (dziś `http://localhost:5173/admin`, docelowo `<domena>/admin`).
   Na stronie dla gości nie ma żadnego linku ani odnośnika do panelu (decyzja pary).
2. Goście: lista zaproszeń z wyszukiwaniem i filtrami, dodawanie, edycja, usuwanie. Pola zaproszenia jak dziś
   w arkuszu: nazwa na kopercie, osoby (do 8), osoba towarzysząca TAK/NIE, autobus TAK/NIE, nocleg TAK/NIE, notatki.
   Kod nadawany automatycznie. Przy każdym zaproszeniu: kopiuj link, pobierz QR.
3. Podsumowanie: liczby (zaproszenia, zaproszone osoby, będą, nie będą, bez odpowiedzi, osoby towarzyszące,
   miejsca w autobusie razem i wg przystanków, osoby na nocleg) oraz listy (bez odpowiedzi, autobus wg przystanków,
   nocleg, uwagi gości).
4. Odpowiedzi: aktualna odpowiedź każdego zaproszenia ze szczegółami (kto będzie, osoba towarzysząca, autobus,
   przystanek, nocleg, uwagi, data odpowiedzi).
5. Raport: czytelny wydruk/PDF podsumowania + eksport do Excela.

## Poza zakresem (non-goals)

- Edycja treści strony i ustawień (godziny, kościół, przystanki, termin RSVP, opisy, widoczność galerii) — treści
  są stałe i zostają w `src/config/wedding.json` (decyzja pary).
- Logowanie kontem Google (para wybrała hasło), role/uprawnienia, więcej niż dwoje administratorów.
- Powiadomienia e-mail o nowych odpowiedziach, moderacja galerii z panelu (zdjęcia nadal usuwa się na Dysku).
- Własna baza danych poza arkuszem Google.

## Anty-cele (porażka, nawet jeśli „działa”)

- Ktokolwiek poza parą widzi listę gości lub odpowiedzi (wyciek przez API, cache, URL, wyszukiwarkę).
- Para traci dostęp na stałe (zapomniane hasło bez drogi odzyskania).
- Edycja zaproszenia „odpina” już złożoną odpowiedź albo zmienia kod/link, który goście już dostali.
- Utrata danych przy usuwaniu lub równoczesnej pracy dwóch osób.
- Kod panelu ładowany gościom (waga strony, ujawnienie API panelu).

## Ograniczenia

- Koszt zero; bez nowych kont i usług. Zaplecze = istniejący Apps Script Web App + arkusz (`apps-script/`).
- Protokół jak dotąd: `POST` z ciałem `text/plain` (JSON) — bez preflightu CORS. Token sesji nigdy w URL.
- Arkusz zostaje źródłem danych: zakładki `Zaproszenia`, `Odpowiedzi` (historia), `Podsumowanie` (formuły — zostają
  jako zapas). Strona gości działa bez zmian.
- Identyfikatory osób w zaproszeniu to numery kolumn `Osoba 1…8` (`p1…p8`), a odpowiedzi trzymają obecność po tych
  identyfikatorach — panel **nie może przesuwać osób między kolumnami** (usunięcie osoby czyści jej pole, kolejne nie
  „przeskakują”), inaczej odpowiedź przypisze się złej osobie.
- Kod zaproszenia po nadaniu jest niezmienny (link i QR mogły już trafić do gości).
- Panel ma działać dobrze na telefonie (Samsung S26 Ultra ~384×832) i na komputerze.
- Polski interfejs; teksty w jednym module (jak `src/copy.ts` dla gości — osobny dla panelu).
- Stan zastany (z kodu): Web App wdrażany jako `executeAs: USER_DEPLOYING`, `access: ANYONE_ANONYMOUS`
  (`apps-script/appsscript.json`) — publiczny punkt bez logowania Google, więc ochrona panelu to wyłącznie hasło
  i token. Skrypt jest przypięty do arkusza; menu **Wesele** działa jako osoba, która otworzyła arkusz.
  Kolumny `Zaproszenia` (`Setup.js` `INVITATION_HEADERS`): Kod, Na kopercie, Osoba 1–8, +1, Autobus, Nocleg, Link,
  Notatki; odczyt w `Code.js` jest **po nazwach nagłówków**, nie po pozycji. Strona nie jest jeszcze wdrożona i nie ma
  danych gości — migracja to tylko dopisanie kolumny `Usunięte` przez `createSheets`.
- Hosting: GitHub Pages (Task 11). `/admin/index.html` z builda Vite (wiele wejść, `build.rollupOptions.input`)
  jest serwowany pod `/admin/`, a `/admin` przekierowuje sam GitHub Pages; strona gości nie ma routera, więc
  ścieżki się nie gryzą. Dev: `localhost:5173/admin/` (Vite serwuje katalog).

## Podejścia (rozważone)

| | Opis | Za | Przeciw |
|---|---|---|---|
| **A. Hasło + Apps Script (WYBRANE przez parę)** | Strona `/admin` w tym samym projekcie Vite (osobny bundle). Hasło sprawdza Apps Script (w Script Properties tylko solony skrót), wydaje podpisany token sesji. | Najprostsze, zero dodatkowej konfiguracji poza ustawieniem hasła. | Bezpieczeństwo zależy od siły hasła — wymagamy min. 12 znaków i limitujemy próby. |
| B. Logowanie kontem Google | Google Identity Services + weryfikacja ID tokenu i lista dwóch adresów. | Bez hasła, 2FA Google. | Jednorazowa konfiguracja OAuth Client ID w Google Cloud. Para odrzuciła. |
| C. Panel w samym Apps Script (HtmlService) | Panel pod adresem script.google.com dostępny po zalogowaniu Google. | Logowanie „za darmo”. | Nie pod `/admin`, baner Google dla Natalii — sprzeczne z prośbą pary. Odrzucone. |

Odrzucona też osobna baza (Firebase itp.) — arkusz zostaje (decyzja pary).

## Projekt

### Dostęp i logowanie

- `/admin` to osobna strona wejściowa Vite (np. `admin/index.html` → `/admin/`), z własnym bundlem; strona gości go
  nie importuje. `<meta name="robots" content="noindex, nofollow">`. Bez wpisu w `robots.txt` (nie reklamujemy ścieżki).
- Hasło ustawia para z menu arkusza **Wesele → Ustaw hasło panelu** (okno z polem, min. 12 znaków, powtórzenie).
  W Script Properties zapisywane są: losowa sól + skrót (SHA-256 iterowany przez `Utilities.computeDigest`) oraz
  losowy sekret do podpisywania tokenów. Jedno wspólne hasło dla obojga. *(moja decyzja: jedno hasło — dwoje osób,
  prościej; da się dodać drugie później)*
- **Odzyskanie dostępu:** to samo menu ustawia nowe hasło (kto ma dostęp do arkusza, ten odzyska panel). Pozycja
  **Wesele → Wyloguj wszystkie urządzenia** zmienia sekret (unieważnia wszystkie tokeny).
- Logowanie: `op: "login"` z hasłem → token `<wygaśnięcie>.<HMAC-SHA256(sekret, wygaśnięcie)>`. Ważny **14 dni**,
  przechowywany w `localStorage` panelu, przycisk „Wyloguj”. *(moja decyzja: na telefonie nie chcecie logować się
  codziennie; 14 dni to kompromis — do korekty)*
- Limit prób: po 5 nieudanych logowaniach w 15 minut — blokada logowania na 15 minut (CacheService, globalnie),
  komunikat „Za dużo prób — spróbuj za kwadrans”. Porównanie skrótów w stałym czasie.
- Każda operacja panelu poza `login` wymaga ważnego tokenu; inaczej błąd `unauthorized` → panel wraca do logowania.
- Hasło nie jest nigdzie logowane ani zapisywane w przeglądarce.

### API panelu (Apps Script)

Jeden punkt: `POST {action: "admin", op, token, ...}` w `Code.js`, czysta logika w `Logic.js` (testowana jak dotąd).

| op | Wejście | Wynik |
|---|---|---|
| `login` | `password` | `{ok, token, expiresAt}` |
| `list` | — | `{ok, invitations: AdminInvitation[], stops, generatedAt}` — wszystkie nieusunięte zaproszenia + aktualna odpowiedź każdego (z czasem odpowiedzi) |
| `save` | `invitation` (bez kodu = nowe) | `{ok, invitation}` — nowe dostaje unikalny kod; walidacja: nazwa na kopercie niepusta, ≥ 1 osoba, ≤ 8, długości jak w `validateResponse` |
| `delete` | `code` | `{ok}` — **miękkie usunięcie** (kolumna `Usunięte` = data); link gościa przestaje działać (komunikat „Nie znaleźliśmy zaproszenia…”), odpowiedzi zostają w historii |
| `history` | `code` | `{ok, responses[]}` — wszystkie odpowiedzi danego zaproszenia (najnowsze pierwsze) |

- Zapis pod `LockService` (jak RSVP). Dwie osoby edytujące to samo zaproszenie: wygrywa ostatni zapis — akceptowalne
  przy dwojgu administratorach *(moja decyzja)*. `save` nadpisuje **tylko kolumny należące do panelu** (Na kopercie,
  Osoba 1–8, +1, Autobus, Nocleg, Notatki, Link), adresując je po nagłówkach; inne kolumny zostają nietknięte.
  Ręczna edycja arkusza to już tylko tryb awaryjny (instrukcja to powie) *(moja decyzja)*.
- Kody nigdy nie są używane ponownie: unikalność sprawdzana także wobec usuniętych zaproszeń *(moja decyzja)*.
- `list` zwraca też `eventCode` (Script Property `EVENT_CODE` z galerii, Task 9) — panel buduje z niego QR „stołowy”
  `/?g=<EVENT_CODE>` bez ręcznego wpisywania; gdy brak — przycisk wyłączony z wyjaśnieniem *(moja decyzja)*.
- Wartości z panelu przechodzą przez `safeCell` (formuły w arkuszu).
- Arkusz `Zaproszenia` dostaje kolumnę `Usunięte` (na końcu; `createSheets` dopisuje, istniejące dane nienaruszone).
  Strona gości i RSVP traktują usunięte zaproszenie jak nieistniejące. Kolumna `Link` wypełniana przez panel tak jak
  przez `generateMissingCodes`.
- Odpowiedzi `list` nigdy nie są cache'owane (nagłówki/`no-store` w kliencie).

### Podsumowanie

Liczone w przeglądarce z wyniku `list`, w czystym, testowanym module TS *(moja decyzja: serwer zwraca surowe dane,
mniej kodu w Apps Script)*:

- zaproszenia; zaproszone osoby (z imienia) + ile zaproszeń ma prawo do osoby towarzyszącej;
- będą (osoby z listy) + osoby towarzyszące = **razem na sali**; nie będą; bez odpowiedzi (zaproszenia i osoby);
- autobus: miejsca razem i wg przystanków („bez przystanku”, gdy brak);
- nocleg: osoby razem + lista (kto, ile osób, uwagi);
- uwagi gości (zaproszenie + treść);
- data ostatniej odpowiedzi.

### Widoki panelu

```
┌ Natalia & Piotr · panel ─────────────── [Raport] [Wyloguj] ┐
│ [Podsumowanie] [Goście] [Odpowiedzi]                        │
├─────────────────────────────────────────────────────────────┤
│ PODSUMOWANIE: kafle z liczbami + listy (bez odpowiedzi,     │
│ autobus wg przystanków, nocleg, uwagi)                      │
│ GOŚCIE: [Szukaj…] [Wszyscy|Bez odp.|Będą|Nie będą] [+ Dodaj]│
│   Kochani Anna i Tomek · 2 os. · +1 · BUS · NOC · BĘDĄ      │
│     ↳ Edytuj · Kopiuj link · QR · Historia · Usuń           │
│   [Pobierz wszystkie QR (ZIP)]                              │
│ ODPOWIEDZI: najnowsze na górze, szczegóły odpowiedzi        │
└─────────────────────────────────────────────────────────────┘
```

- Formularz zaproszenia (okno/panel): nazwa na kopercie, osoby 1–8 (stałe pola/sloty, „Dodaj osobę” wypełnia
  pierwszy pusty slot, usunięcie czyści slot), przełączniki +1/Autobus/Nocleg, notatki. Ostrzeżenie przy edycji
  zaproszenia, które ma już odpowiedź („odpowiedź zostanie, sprawdź obecność osób”).
- Usuwanie z potwierdzeniem („Usunąć zaproszenie „…”? Link przestanie działać”).
- Wygląd: spójny z marką (kość słoniowa, wino, Italiana/Cormorant), ale **czytelny i spokojny** — to narzędzie,
  nie zaproszenie: jasne tło, kontrast, duże pola dotykowe, bez animacji koperty *(moja decyzja)*.
- Linki i QR budowane z adresu strony `siteUrl` dodanego do `wedding.json` (dziś `null` — domena niekupiona).
  Gdy `siteUrl` jest `null`, panel używa bieżącego adresu strony. Jeśli ten adres jest lokalny (`localhost`,
  `127.0.0.1`, adres w sieci domowej) — kopiowanie linku działa z ostrzeżeniem, ale **pobieranie QR jest
  zablokowane** z wyjaśnieniem „Ustaw adres strony (siteUrl), zanim wydrukujesz kody” *(moja decyzja: wydruk złych QR
  to realne ryzyko, a podgląd QR na ekranie nadal działa)*.

### QR

- Generowane w przeglądarce (pakiet `qrcode`, tylko w bundlu panelu): pojedynczo SVG (do druku) i PNG,
  nazwa pliku `<KOD>_<na-kopercie-slug>.svg`; ciemny kolor z tokenów (`--color-ink`), margines 2.
- „Pobierz wszystkie QR (ZIP)” (mała biblioteka ZIP, np. `fflate`) + QR „stołowy” dla linku wydarzeniowego
  `/?g=<EVENT_CODE>` (kod z `list`, patrz API).
- **Zastępuje Task 10** z planu (generator QR z CSV w terminalu) — przy panelu jest zbędny.

### Raport i eksport

- Przycisk **Raport** otwiera widok do druku (A4, `@media print`), przycisk „Drukuj / Zapisz jako PDF”
  (`window.print()` — w przeglądarce telefonu i komputera da się zapisać PDF). Zawartość:
  nagłówek (Natalia & Piotr · 18.08.2028 · stan na <data, godzina>), liczby z podsumowania, a potem sekcje:
  **Będą** (alfabetycznie wg nazwy na kopercie, imiona + osoba towarzysząca), **Nie będą**, **Bez odpowiedzi**,
  **Autobus** (wg przystanków: kto, ile miejsc, suma), **Nocleg** (kto, ile osób, uwagi, suma), **Uwagi gości**.
  Każda sekcja zaczyna się od sumy; tabele z podziałem stron bez rozcinania wierszy.
- **Pobierz Excel (CSV)**: pełna lista zaproszeń z odpowiedziami (kolumny jak w arkuszu Odpowiedzi + nazwa na
  kopercie + status), UTF-8 z BOM i separator `;` (polski Excel otwiera poprawnie) *(moja propozycja — przydatne dla
  sali/przewoźnika; do skreślenia, jeśli zbędne)*.

### Testy

- `Logic.js`: weryfikacja hasła, tokeny (ważny/wygasły/podrobiony), walidacja zapisu zaproszenia, nadawanie
  unikalnego kodu, miękkie usuwanie (usunięte niewidoczne dla gości i RSVP), zachowanie slotów osób.
- `Code.js` (sandbox jak dotąd): `admin` bez tokenu → `unauthorized`; limit prób logowania; `list` zwraca tylko
  nieusunięte.
- Front: moduł podsumowania (liczby, przystanki, osoby towarzyszące), CSV (BOM, cudzysłowy, średniki, polskie znaki),
  formularz (sloty, walidacja), klient admin (wylogowanie przy `unauthorized`).
- Wizualnie w Chrome: 384×832, 390×844, 1366×768 — logowanie, każdy widok, formularz, raport (podgląd wydruku).

## Wpływ na plan

- Nowe zadania: zaplecze panelu (Apps Script: logowanie, `list/save/delete/history`, menu hasła), front panelu
  (logowanie, widoki, formularz, QR), raport i eksport.
- Task 10 (QR z terminala) — zastąpiony przez QR w panelu.
- Task 11 (instrukcja): dopisać ustawienie hasła, pracę w panelu, odzyskanie dostępu; instrukcja edycji arkusza
  przechodzi do roli „awaryjnie”.
- Strona gości (Task 6) bez zmian poza obsługą usuniętych zaproszeń po stronie serwera.

## Zostawione budowniczemu

Dokładny układ widoków (tabela vs karty), liczba iteracji skrótu hasła, format tokenu w szczegółach, wybór biblioteki
ZIP, nazwy modułów i podział plików, sposób odświeżania danych po zapisie (ponowne `list` lub lokalna aktualizacja).
