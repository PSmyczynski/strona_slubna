# Instrukcja dla Natalii i Piotra

Ta instrukcja tłumaczy krok po kroku, jak uzupełnić stronę, uruchomić zaplecze (Arkusz Google) i korzystać z panelu
administratora. Nie trzeba umieć programować — wystarczy edytować jeden plik tekstowy i klikać w Arkuszu Google.

Spis: 1. Jak to działa · 2. Plik `wedding.json` · 3. Zaplecze (Apps Script) · 4. Panel `/admin` · 5. Linki, QR, raport i eksport ·
6. Zdjęcia i galeria · 7. Własna domena · 8. Lista kontrolna przed wysłaniem zaproszeń

---

## 1. Jak to działa

- **Strona** (to, co widzą goście) jest publikowana w internecie na GitHub Pages. Wszystkie jej teksty są w pliku
  `src/config/wedding.json`.
- **Arkusz Google** przechowuje listę zaproszeń i odpowiedzi gości. Przypisany do niego skrypt (Apps Script) odpowiada stronie.
- **Panel** (`https://Wasza-strona/admin/`) to wygodna nakładka na ten arkusz: lista gości, odpowiedzi, podsumowanie, linki i QR.
- Każde zaproszenie ma własny **kod** i **osobisty link** (`…/?z=KOD`). Kartki ze stołów mają wspólny kod wydarzenia (`…/?g=KOD`).
- Zmiany w `wedding.json` pojawiają się na stronie po wypchnięciu na gałąź `main` (publikacja trwa ok. 1–2 minuty).
  Zmiany w Arkuszu i w panelu działają od razu.

---

## 2. Plik `wedding.json` — co wpisać

Plik: `src/config/wedding.json`. To zwykły tekst; wartości tekstowe są w cudzysłowach `"…"`, brak wartości to `null` (bez cudzysłowów).
Uwaga na przecinki między polami i na cudzysłowy — jeden brakujący przecinek wyłącza stronę (przy budowie pojawi się czytelny błąd
z nazwą pola). Pole ustawione na `null` lub puste ukrywa daną sekcję na stronie.

| Pole | Co to | Przykład |
|---|---|---|
| `couple.bride`, `couple.groom` | imiona i nazwiska | `"Natalia Paluch"`, `"Piotr Smyczyński"` |
| `couple.initials` | inicjały na pieczęci i w nagłówkach | `"N & P"` |
| `date` | data ślubu, format `RRRR-MM-DD` | `"2028-08-18"` |
| `rsvpDeadline` | do kiedy goście mogą odpowiadać (włącznie), `RRRR-MM-DD`; **ta sama data co `RSVP_DEADLINE` w Apps Script** | `"2028-06-30"` albo `null` (brak terminu) |
| `ceremony` | ceremonia (sekcja ukryta, gdy `null`): `name`, `address`, `time`, `lat`, `lng` | patrz niżej |
| `reception` | wesele (wymagane), te same pola co ceremonia | patrz niżej |
| `schedule` | plan dnia: lista `{ "time": "…", "label": "…" }`; pusta lista `[]` ukrywa sekcję | `{ "time": "15:00", "label": "Ceremonia" }` |
| `bus.info` | tekst o autobusie (`null` = brak sekcji) | `"Podstawimy autobus z Wrocławia na salę i z powrotem."` |
| `bus.stops` | lista przystanków (te same nazwy widzą goście w RSVP) | `["Wrocław, pl. Dominikański", "Oleśnica, rynek"]` |
| `lodging.info` | tekst o noclegach (`null` = brak sekcji) | `"Pokoje w Sarah — zgłoście nam, że potrzebujecie noclegu."` |
| `gifts.text` | tekst o prezentach (`null` = brak sekcji) | `"Najbardziej ucieszy nas wkład w nasz wspólny początek."` |
| `gallery.visibleFrom` | od kiedy w zaproszeniach osobistych widać galerię, `RRRR-MM-DD`; `null` = zawsze | `"2028-08-18"` |
| `contact` | osoby do kontaktu: lista `{ "name": "…", "phone": "…" }` | `{ "name": "Natalia", "phone": "+48 600 000 000" }` |
| `apiUrl` | adres wdrożenia Apps Script (kończy się na `/exec`), patrz punkt 3 | `"https://script.google.com/macros/s/…/exec"` |
| `siteUrl` | publiczny adres strony, **bez ukośnika na końcu; ten sam co `SITE_URL` w Apps Script**. Panel buduje z niego linki i kody QR | `"https://nataliaipiotrek.pl"` |

**Wpiszcie `siteUrl` przed drukiem kodów QR.** Musi to być pełny adres zaczynający się od `http://` lub `https://`, bez ukośnika na końcu i bez znaku `?`
(np. `https://nataliaipiotrek.pl` albo `https://uzytkownik.github.io/nazwa-repo`) i musi być **identyczny** z właściwością `SITE_URL` w Apps Script.
Błędny zapis zatrzymuje budowę strony z komunikatem wskazującym pole „siteUrl”. Gdy pole jest `null`, panel używa adresu, pod którym go otworzyliście.

Przykład miejsca (`ceremony` i `reception` mają taki sam układ):

```json
"ceremony": {
  "name": "Kościół św. Jana",
  "address": "ul. Kościelna 1, 55-000 Miasto",
  "time": "15:00",
  "lat": 51.1,
  "lng": 17.03
}
```

`lat` i `lng` to współrzędne (liczby z kropką, bez cudzysłowów) — w Mapach Google kliknijcie prawym przyciskiem miejsce i skopiujcie
dwie liczby z pierwszej pozycji menu. `time` może być `null`.

**Co jest dziś ustawione:** prawdziwe są imiona, data 18.08.2028 i sala Sarah (Kuklice). Pozostałe pola (kościół, godziny, plan dnia,
autobus, nocleg, prezenty, telefony, termin odpowiedzi) to **przykładowe dane** do obejrzenia całej strony — plik ma na górze pole
`"przykladoweDane": true`. Dopóki ono jest, lokalne budowanie pokazuje ostrzeżenie, a **publikacja na GitHubie się zatrzymuje**, żeby
zmyślone godziny i telefony nie trafiły do gości. Zastąpcie przykłady prawdziwymi danymi (albo `null` / `[]`) i usuńcie tę linijkę.

**Tytuł karty i podgląd linku** (to, co widać po wklejeniu adresu w Messengerze, WhatsAppie czy SMS-ie) powstają same z imion, daty
i miejsca wesela. Obraz podglądu (`public/og.jpg`) i ikony strony (`public/favicon-48.png`, `public/apple-touch-icon.png`) to zrzuty
koperty — po zmianie jej wyglądu wygenerujcie je od nowa poleceniem `npm run make:share` (potrzebny Chrome lub Edge). Facebook
wymaga do podglądu pełnego adresu obrazu, więc ustawcie `siteUrl`.
Po zmianie pliku: zatwierdźcie i wypchnijcie zmianę na `main` (albo poproście o to osobę, która prowadzi repozytorium); po 1–2 minutach strona jest
zaktualizowana.

---

## 3. Zaplecze: Arkusz Google i Apps Script

Pełna, szczegółowa procedura (z wklejaniem plików skryptu) jest w [apps-script/README.md](../apps-script/README.md). Poniżej skrót
tego, co trzeba ustawić i na co uważać.

### 3.1. Właściwości skryptu

W edytorze skryptu: **Ustawienia projektu (zębatka) → Właściwości skryptu → Dodaj właściwość skryptu**.

| Nazwa | Wartość |
|---|---|
| `SITE_URL` | adres strony, np. `https://nataliaipiotrek.pl` — bez ukośnika na końcu; **taki sam jak `siteUrl` w `wedding.json`** (przy adresie github.io z nazwą repozytorium: `https://uzytkownik.github.io/nazwa-repo`) |
| `RSVP_DEADLINE` | ostatni dzień na odpowiedź, `RRRR-MM-DD`; **taka sama data jak `rsvpDeadline` w `wedding.json`** (strona pokazuje komunikat, a skrypt faktycznie blokuje odpowiedzi) |
| `PHOTOS_FOLDER_ID` | ID folderu na Dysku Google ze zdjęciami gości (końcówka adresu folderu `…/folders/TO_JEST_ID`) |
| `EVENT_CODE` | wspólny kod ze stołów, **8–20 znaków: tylko litery A–Z (bez polskich znaków) i cyfry** (losowe, np. `K7QW3NZP`); krótki lub słowny kod łatwo odgadnąć. Inny kod strona i panel odrzucą (panel pokaże ostrzeżenie przy „QR na stoły”) |

Właściwości `ADMIN_PASSWORD_SALT`, `ADMIN_PASSWORD_HASH` i `ADMIN_TOKEN_SECRET` **nie są wpisywane ręcznie** — ustawia je menu
**Wesele → Ustaw hasło panelu** (punkt 4.1). Własne menu **Wesele** działa tylko w Arkuszu Google otwartym w **przeglądarce na komputerze** — nie ma go w aplikacji Arkusze Google na telefonie.

### 3.2. Uprawnienia (zgody)

Przy pierwszym uruchomieniu funkcji Google poprosi o zgodę: Wasze konto → **Zaawansowane → Przejdź do… (niebezpieczne) → Zezwól**.
To normalne — to Wasz własny skrypt. Skrypt potrzebuje dostępu do Arkusza i do Dysku (zdjęcia). Jeśli zmieni się lista uprawnień w
`appsscript.json`, trzeba zgodę zatwierdzić ponownie (uruchomić dowolną funkcję w edytorze).

### 3.3. Wdrożenie i adres `apiUrl`

1. **Pierwszy raz:** **Wdróż → Nowe wdrożenie → zębatka → Aplikacja internetowa**. *Wykonuj jako:* **Ja**. *Kto ma dostęp:* **Każdy**. **Wdróż**.
2. Skopiujcie **adres URL aplikacji internetowej** (kończy się na `/exec`) i wklejcie go w `wedding.json` w polu `apiUrl`.
3. **Po każdej zmianie kodu skryptu** nie twórzcie nowego wdrożenia (zmieniłby się adres!). Zamiast tego: **Wdróż → Zarządzaj wdrożeniami →
   ołówek przy istniejącym wdrożeniu → Wersja: Nowa wersja → Wdróż**. Adres URL zostaje ten sam, więc `apiUrl` nie wymaga zmiany.
4. Zmiana samych właściwości skryptu (np. `RSVP_DEADLINE`) **nie wymaga** nowego wdrożenia.

### 3.4. Zakładki i kody

W Arkuszu: **Wesele → Utwórz arkusze** (jednorazowo; powstają zakładki Zaproszenia, Odpowiedzi, Podsumowanie i Zdjęcia — zakładkę Zdjęcia skrypt założy też sam przy pierwszym zdjęciu; ponowne uruchomienie nie rusza danych w istniejących zakładkach), a potem
**Wesele → Generuj brakujące kody** po każdym dopisaniu gości ręcznie w Arkuszu (goście dodani przez panel dostają kod automatycznie).

---

## 4. Panel administratora (`/admin/`)

Adres panelu: `https://Wasza-strona/admin/` (np. `https://nataliaipiotrek.pl/admin/`). Panel nie jest wyszukiwany przez Google i nie ma
do niego linku ze strony — dodajcie go do zakładek w przeglądarce.

### 4.1. Ustawienie hasła

1. Otwórzcie Arkusz Google **w przeglądarce na komputerze** (menu „Wesele” nie ma w aplikacji mobilnej) → menu **Wesele → Ustaw hasło panelu**.
2. Wpiszcie hasło (**co najmniej 12 znaków**) i potwierdźcie. Wymyślcie coś długiego i niepowtarzalnego (np. kilka słów); spacje na początku i
   końcu są częścią hasła.
3. Hasło **nie jest nigdzie zapisywane** — w Arkuszu zostaje tylko jego losowo „posolony” skrót (w Właściwościach skryptu), z którego nie da się
   odtworzyć hasła. Zapiszcie je sobie w menedżerze haseł.

Ustawienie hasła wylogowuje wszystkie urządzenia.

### 4.2. Logowanie

Wejdźcie na `/admin/`, wpiszcie hasło i kliknijcie **Zaloguj**. Sesja trwa 14 dni na danym urządzeniu. Po 5 błędnych próbach w 15 minut
logowanie jest blokowane na kwadrans (komunikat „Za dużo prób — spróbuj za kwadrans”) — dotyczy to też poprawnego hasła, trzeba
poczekać. U góry są zakładki: **Podsumowanie**, **Goście**, **Odpowiedzi**, **Raport** oraz przycisk **Wyloguj**.

### 4.3. Goście: dodawanie, edycja, usuwanie

W zakładce **Goście** jest lista zaproszeń z wyszukiwarką („Szukaj”) i filtrami: **Wszyscy / Bez odpowiedzi / Będą / Nie będą**.

- **+ Dodaj** — nowe zaproszenie. Pola:
  - **Nazwa na kopercie** — to, co widzi gość na kopercie, np. „Kochani Anna i Tomek”;
  - **Osoby** — do **8 osób** (przycisk **+ Dodaj osobę**, usuwanie przyciskiem **Usuń** przy osobie); każda osoba będzie osobno w formularzu RSVP;
  - **Osoba towarzysząca (+1)** — zaznaczcie, jeśli gość może zabrać osobę, której nie znamy z imienia;
  - **Autobus dla tego zaproszenia** i **Nocleg dla tego zaproszenia** — odblokowują te pytania w RSVP i sekcje na stronie osobistej;
  - **Notatki (tylko dla nas)** — prywatne uwagi; strona nigdy ich nie pokazuje gościom.
  
  **Zapisz** tworzy zaproszenie i nadaje mu kod oraz link.
- **Edytuj** — zmiana danych istniejącego zaproszenia. Jeśli zaproszenie ma już odpowiedź, panel ostrzeże: odpowiedź zostaje zachowana, ale po
  zmianie osób sprawdźcie, czy deklaracja jest nadal właściwa (a nowa osoba na miejscu starej powinna odpowiedzieć ponownie).
- **Historia** — wszystkie odpowiedzi tego zaproszenia (gość mógł zmienić zdanie; aktualna jest oznaczona).
- **Usuń** — po potwierdzeniu zaproszenie znika z listy, a jego link przestaje działać. Usuwanie jest „miękkie”: wiersz zostaje w Arkuszu,
  w kolumnie **Usunięte** pojawia się data (kod nie zostanie użyty ponownie). Aby przywrócić, wyczyśćcie tę komórkę w Arkuszu.

### 4.4. Odpowiedzi i podsumowanie

- **Odpowiedzi** — najnowsze na górze: kto będzie, osoba towarzysząca, autobus (miejsca i przystanek), nocleg i uwagi gości.
- **Podsumowanie** — kafelki: zaproszenia, zaproszone osoby, będą (z osobami towarzyszącymi), nie będą, bez odpowiedzi, miejsca w autobusie,
  osoby na nocleg; poniżej lista „Bez odpowiedzi”, autobus wg przystanków, nocleg i uwagi gości. Przycisk **Odśwież** pobiera świeże dane.

### 4.5. Wylogowanie, zgubiony telefon, odzyskanie dostępu

- **Wyloguj** (w panelu) kończy sesję na tym urządzeniu.
- **Wesele → Wyloguj wszystkie urządzenia** (menu w Arkuszu, tylko w przeglądarce na komputerze — nie w aplikacji mobilnej) unieważnia wszystkie sesje — użyjcie, gdy zgubicie telefon albo podejrzewacie, że ktoś zna hasło.
- **Zapomniane hasło:** kto ma dostęp do Arkusza, ustawia nowe — **Wesele → Ustaw hasło panelu** (punkt 4.1). Pamiętajcie: menu „Wesele” jest tylko w Arkuszu otwartym na komputerze, więc ustawienie nowego hasła z samego telefonu (aplikacja Arkusze) nie jest możliwe — otwórzcie Arkusz w przeglądarce na komputerze. Osoba bez dostępu do Arkusza nie odzyska panelu.

### 4.6. Ręczna edycja Arkusza — tylko awaryjnie

Arkusz jest magazynem danych i kopią zapasową; normalnie nic w nim nie edytujecie. Gdy jednak trzeba: nie zmieniajcie nazw nagłówków
w zakładce Zaproszenia (panel odnajduje kolumny po nazwach), nie ruszajcie kolumn **Kod**, **Aktualna** i **JSON** w zakładce Odpowiedzi.
Wiersz dopisany ręcznie bez kodu jest niewidoczny w panelu, dopóki nie uruchomicie **Wesele → Generuj brakujące kody**.

---

## 5. Linki, kody QR, raport i eksport

Każde zaproszenie ma osobisty link `https://Wasza-strona/?z=KOD`. Wszystkie poniższe przyciski są w zakładce **Goście** (a raport w zakładce **Raport**).

### 5.1. Adres strony (`siteUrl`) — najpierw to

Linki i kody QR panel buduje z `siteUrl` z `wedding.json` (punkt 2). Jeśli adres wskazuje na Wasz komputer lub sieć domową (`localhost`,
`192.168…`, `*.local`), panel to wykrywa:

- **Kopiuj link** kopiuje link, ale wyświetla ostrzeżenie „Link skopiowany — działa tylko na tym komputerze. Ustaw adres strony (siteUrl).”;
- w oknie QR i przy „Pobierz wszystkie QR (ZIP)” pobieranie jest **zablokowane** z komunikatem „Ustaw adres strony (siteUrl), zanim wydrukujesz kody” —
  kod z takim adresem nie zadziałałby u gości;
- w eksporcie CSV kolumna **Link** jest pusta.

Ustawcie `siteUrl` (zgodny z `SITE_URL`), opublikujcie stronę i odświeżcie panel — przyciski się odblokują.

### 5.2. Link osobisty i kod QR zaproszenia

- **Kopiuj link** — kopiuje do schowka osobisty link zaproszenia (do wysłania wiadomością). Jeśli schowek nie działa, panel pokaże link do ręcznego skopiowania.
- **QR** — otwiera okno z podglądem kodu QR tego zaproszenia i jego adresem. Dwa przyciski:
  - **Pobierz SVG (do druku)** — plik wektorowy, ostry w każdym rozmiarze; **to ten wysyłacie do drukarni** albo wstawiacie do projektu zaproszenia;
  - **Pobierz PNG** — zwykły obrazek (1024 px), wygodny do wysłania komunikatorem lub wstawienia do dokumentu.
- **Pobierz wszystkie QR (ZIP)** — jeden plik `kody-qr.zip` z kodem SVG dla każdego zaproszenia. Pliki nazywają się `KOD_nazwa.svg`
  (np. `K7M2PQX_kochani-anna-i-marek.svg`), więc łatwo przypiszecie je do kopert.

### 5.3. QR na stoły (galeria zdjęć)

Przycisk **QR na stoły** pokazuje kod QR z linkiem `https://Wasza-strona/?g=KOD_WYDARZENIA`. Po zeskanowaniu gość trafia od razu do galerii
(powitanie i zdjęcia, bez koperty). Kod wydarzenia to właściwość `EVENT_CODE` w Apps Script (punkt 3.1); gdy jej nie ma, przycisk jest nieaktywny.
Pobieranie SVG/PNG działa tak samo jak w punkcie 5.2.

### 5.4. Raport i eksport do Excela

Zakładka **Raport** zawiera zestawienie: kto będzie, kto nie, kto nie odpowiedział, autobus wg przystanków, nocleg i uwagi gości.

- **Drukuj / Zapisz jako PDF** — otwiera okno drukowania przeglądarki. Aby dostać plik PDF, w polu „Drukarka” wybierzcie **Zapisz jako PDF**
  (w Chrome; w Safari: menu PDF → Zapisz jako PDF).
- **Pobierz Excel (CSV)** — pobiera plik `goscie-RRRR-MM-DD.csv` (z dzisiejszą datą). Otwiera się wprost w Excelu, polskie litery są poprawne
  (kolumny rozdzielone średnikami). Każde zaproszenie to jeden wiersz: kod, nazwa na kopercie, osoby, status, kto będzie / nie będzie, osoba
  towarzysząca, autobus, nocleg, uwagi, data odpowiedzi i link osobisty.
- Jeśli w jakiejś komórce zobaczycie apostrof na początku (np. `'=SUMA…`), to **zamierzone zabezpieczenie**: wpisy gości zaczynające się od `=`, `@`, tabulatora lub znaku powrotu karetki,
  a także od `+` lub `-`, po których nie następuje liczba (numery telefonów i zwykłe liczby zostają bez zmian), są oznaczane apostrofem, żeby Excel nie wykonał ich jak formuły.

### 5.5. Wskazówki do druku kodów QR

- Drukujcie kod w rozmiarze **co najmniej ok. 3 cm × 3 cm**, ciemny na jasnym tle, z zachowaniem białej ramki wokół kodu.
- **Najpierw wydrukujcie jeden kod i zeskanujcie go telefonem** (a najlepiej dwoma różnymi), dopiero potem drukujcie całość.
- Drukujcie **dopiero po ustaleniu ostatecznej domeny** i wpisaniu jej w `siteUrl` / `SITE_URL`: zmiana adresu strony po wydruku sprawia, że wszystkie wydrukowane kody przestają działać.
- Dodając gościa po wydruku, pobierzcie kod tylko dla nowego zaproszenia (**QR** przy jego wierszu).

---

## 6. Zdjęcia i galeria

- **Gdzie są zdjęcia gości:** w folderze na Dysku Google, którego ID jest we właściwości `PHOTOS_FOLDER_ID`. Nazwy plików mają postać
  `RRRRMMDD-GGMMSS_Podpis.jpg`.
- **Lista zdjęć galerii** jest w Arkuszu, w zakładce **Zdjęcia** (czas, ID pliku, podpis, kod zaproszenia, kolumna **Usunięte**).
  Skrypt dopisuje tam każde wgrane zdjęcie; dzięki temu galeria działa szybko także przy kilku tysiącach zdjęć.
- **Usunięcie zdjęcia przez Was:** w zakładce **Zdjęcia** wpiszcie cokolwiek (np. `tak`) w kolumnie **Usunięte** przy danym wierszu —
  zdjęcie zniknie z galerii po odświeżeniu (do ok. 30 sekund — lista jest krótko buforowana). Plik na Dysku zostaje; możecie go też
  sami przenieść do kosza.
- **Pliki ruszane bezpośrednio na Dysku:** jeśli przeniesiecie zdjęcie do kosza na Dysku albo wrzucicie tam własne pliki JPEG,
  wybierzcie w Arkuszu **Wesele → Uzgodnij zdjęcia z Dyskiem**: zdjęcia z kosza zostaną ukryte („kosz na Dysku” w kolumnie
  **Usunięte**), a nowe pliki z folderu dopisane do galerii.
- **Goście mogą usunąć własne zdjęcie** (przycisk **Usuń** w powiększeniu) — tylko na tym telefonie, z którego je wgrali. Plik trafia
  do kosza na Dysku (30 dni na przywrócenie), a w kolumnie **Usunięte** pojawia się „usunięte przez gościa”.
- **iPhone i HEIC:** strona przyjmuje zdjęcia JPEG, PNG i WebP (wybrane z galerii iPhone’a są zwykle zamieniane na JPEG automatycznie).
  Pliku HEIC przeglądarka nie potrafi otworzyć — gość zobaczy prośbę, by wybrać zdjęcie z galerii albo zrobić zrzut ekranu.
- **Ukrycie / pokazanie galerii:** galeria jest widoczna w zaproszeniach osobistych od daty `gallery.visibleFrom` w `wedding.json`
  (np. `"2028-08-18"` — od dnia wesela). `null` = zawsze widoczna, data w przyszłości = ukryta do tego dnia. Zmiana wymaga publikacji strony (punkt 1).
  Kod ze stołów (`?g=`) pokazuje galerię zawsze, niezależnie od tej daty.
- **Po weselu:** zmieńcie lub usuńcie właściwość `EVENT_CODE` w Apps Script — publiczny kod ze stołów przestanie przyjmować zdjęcia (i pokazywać galerię). Jeśli chcecie, ustawcie też `gallery.visibleFrom` w przyszłości albo usuńcie galerię ze strony, gdy nie chcecie jej już pokazywać gościom.
- **Wyłączenie wgrywania zdjęć awaryjnie:** zmieńcie (lub usuńcie) właściwość `EVENT_CODE` w Apps Script — stare kartki ze stołów przestaną działać
  (zdjęcia z linków osobistych nadal tak).

---

## 7. Własna domena (np. `nataliaipiotrek.pl`) i GitHub Pages

Zalecane jest użycie własnej domeny — strona jest wtedy pod `/`, a adresy są krótkie i ładne na zaproszeniach.

1. Kupcie domenę (np. `nataliaipiotrek.pl`) u dowolnego rejestratora.
2. W repozytorium na GitHubie: **Settings → Pages → Build and deployment → Source: GitHub Actions** (raz).
3. **Settings → Pages → Custom domain** → wpiszcie domenę i **Save**. (GitHub sprawdzi DNS; poczekajcie na zielony znaczek.)
4. W panelu DNS rejestratora dodajcie rekordy:
   - domena główna (`nataliaipiotrek.pl`): cztery rekordy **A** — `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
     (opcjonalnie cztery rekordy **AAAA**: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`);
   - `www.nataliaipiotrek.pl`: rekord **CNAME** wskazujący na `NAZWA-UZYTKOWNIKA.github.io`.
   Propagacja DNS trwa od kilku minut do doby.
5. Gdy GitHub zakończy sprawdzanie, zaznaczcie **Enforce HTTPS** (certyfikat powstaje automatycznie, może to potrwać do godziny).
6. Ustawcie adres strony w dwóch miejscach: `siteUrl` w `wedding.json` i właściwość `SITE_URL` w Apps Script (np. `https://nataliaipiotrek.pl`).
7. Zmiennej `BASE_PATH` w repozytorium nie ustawiajcie — może być pusta albo w ogóle nie istnieć (efekt jest ten sam: strona pod `/`). Jeśli ją kiedyś dodaliście, usuńcie ją lub wyczyśćcie.

**Bez własnej domeny** strona jest pod `https://NAZWA-UZYTKOWNIKA.github.io/NAZWA-REPO/`. Wtedy w repozytorium dodajcie zmienną
**Settings → Secrets and variables → Actions → Variables → New repository variable**: nazwa `BASE_PATH`, wartość `/NAZWA-REPO/`, a `siteUrl`
i `SITE_URL` ustawcie na `https://NAZWA-UZYTKOWNIKA.github.io/NAZWA-REPO`. Panel jest wtedy pod `…/NAZWA-REPO/admin/`.

Po zmianie `BASE_PATH` lub innych ustawień repozytorium uruchomcie publikację ręcznie: zakładka **Actions → „Publikacja strony” → Run workflow** (inaczej zmiana wejdzie w życie dopiero przy następnej publikacji).

Jeśli zmieniacie adres strony po wydrukowaniu zaproszeń, stare kody QR przestaną działać — zdecydujcie o domenie, **zanim** wydrukujecie zaproszenia.

---

## 8. Lista kontrolna przed wysłaniem zaproszeń

- [ ] `wedding.json` uzupełniony (daty, miejsca, plan dnia, kontakt), `rsvpDeadline` = `RSVP_DEADLINE`, `siteUrl` = `SITE_URL`, `apiUrl` wklejony.
- [ ] Hasło panelu ustawione (min. 12 znaków) i zapisane w bezpiecznym miejscu; logowanie do `/admin/` działa.
- [ ] Strona otwiera się na **iPhonie w Safari** (koperta się animuje, tekst się nie ucina) oraz na telefonie z Androidem.
- [ ] **Prawdziwy link osobisty** (z panelu: Kopiuj link) otwiera właściwą kopertę z imionami gości.
- [ ] **Prawdziwe RSVP:** wyślijcie odpowiedź na testowym zaproszeniu — pojawia się w panelu (**Odpowiedzi**) i w Arkuszu; potem usuńcie
  testowe zaproszenie (**Usuń**) lub wyczyśćcie wiersz.
- [ ] **Zdjęcie:** wgrajcie zdjęcie z telefonu przez galerię — trafia do folderu na Dysku i widać je w galerii; usuńcie testowe z Dysku.
- [ ] **Wydrukujcie jeden kod QR** (z panelu) i zeskanujcie telefonem — otwiera się właściwa strona pod docelowym adresem (a nie `localhost`).
- [ ] **Kod QR ze stołu:** zeskanujcie wydrukowany kod telefonem, otwórzcie galerię i wgrajcie zdjęcie — pojawia się w galerii.
- [ ] **Usuwanie zdjęć:** usuńcie testowe zdjęcie przyciskiem **Usuń** w galerii (z telefonu, z którego je wgraliście) i sprawdźcie, że znika
  z galerii i trafia do kosza na Dysku; drugie ukryjcie wpisem w kolumnie **Usunięte** w zakładce **Zdjęcia**.
- [ ] **Przykładowe dane usunięte:** w `wedding.json` nie ma już pola `"przykladoweDane": true` (z nim publikacja na GitHubie się zatrzyma),
  a teksty, godziny, przystanki i telefony są prawdziwe.
- [ ] **Podgląd linku:** wklejcie adres strony w Messengerze lub WhatsAppie — widać kopertę, imiona i datę. Po zmianie wyglądu koperty
  wygenerujcie obraz od nowa (`npm run make:share`, punkt 2).
- [ ] **Test obciążenia:** ok. 50 zdjęć wgranych z kilku telefonów jednocześnie — galeria nie zgłasza błędów limitu.
- [ ] **iPhone (Safari):** galeria, wgrywanie zdjęcia i panel `/admin/` działają.
- [ ] **Pierwsze logowanie do panelu** działa — zanotujcie, ile trwa (pierwsze wejście po dłuższej przerwie może potrwać kilkanaście sekund).
- [ ] Domena działa z **HTTPS** (kłódka w przeglądarce).
- [ ] Termin odpowiedzi i autobus/nocleg zgadzają się z treścią drukowanych zaproszeń.
