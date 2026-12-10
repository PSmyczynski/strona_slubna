# Backend strony ślubnej (Google Apps Script + Arkusz Google)

Ten folder to „zaplecze” strony: zaproszenia gości i ich odpowiedzi (RSVP) trafiają do Waszego Arkusza Google.
Wszystko robicie na **własnym koncie Google** — logujecie się Wy, nikt inny nie potrzebuje dostępu.

## 1. Utwórzcie arkusz

1. Wejdźcie na <https://sheets.google.com> i utwórzcie pusty arkusz, np. „Wesele — goście”.
2. W menu: **Rozszerzenia → Apps Script**. Otworzy się edytor skryptu.

## 2. Wklejcie skrypt

W edytorze skryptu (domyślnie jest plik `Kod.gs`):

1. Zmieńcie nazwę/zawartość tak, aby były trzy pliki:
   - `Logic` — wklejcie całą zawartość pliku `Logic.js`,
   - `Code` — zawartość `Code.js`,
   - `Setup` — zawartość `Setup.js`.
   (Plusem **+** przy „Pliki” dodajecie nowy plik typu „Skrypt”. Domyślny pusty `Kod.gs` można usunąć.)
2. Ustawienia projektu (ikona zębatki) → zaznaczcie **„Pokaż plik manifestu appsscript.json w edytorze”**.
   Otwórzcie `appsscript.json` i wklejcie zawartość pliku `appsscript.json` z tego folderu. Zapiszcie (Ctrl+S).

*Dla zaawansowanych:* zamiast wklejać można użyć `clasp push` (`npm i -g @google/clasp`, `clasp login`, `clasp clone <ID skryptu>`, skopiować pliki, `clasp push`).

## 3. Ustawcie właściwości skryptu

Ustawienia projektu → **Właściwości skryptu → Dodaj właściwość skryptu**:

| Nazwa | Wartość | Po co |
|---|---|---|
| `SITE_URL` | adres strony, np. `https://nasze-wesele.pl` (bez ukośnika na końcu) | tworzenie osobistych linków dla gości |
| `RSVP_DEADLINE` | data `RRRR-MM-DD`, np. `2028-06-30` | do tej daty (włącznie, do 23:59 czasu polskiego) goście mogą odpowiadać |
| `EVENT_CODE` | wspólny kod z kartek z QR na stołach (link `https://…/?g=KOD`); **8–20 znaków, tylko litery A–Z i cyfry** (zalecane losowe, np. z alfabetu kodów `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`) — krótki lub słowny kod da się odgadnąć, a odmowy `forbidden` nie są limitowane; wielkość liter i spacje na brzegach nie mają znaczenia | galeria zdjęć: kod wydarzenia pozwala oglądać i dodawać zdjęcia |
| `PHOTOS_FOLDER_ID` | ID folderu na Dysku Google na zdjęcia | galeria zdjęć: tu trafiają zdjęcia gości |
| `WEDDING_DATE` | data wesela `RRRR-MM-DD`, np. `2028-08-18` (ta sama co `date` w `wedding.json`) | dzień wesela (czas polski): tylko wtedy kod wydarzenia dostaje listę gości z miejscami (wyszukiwarka) i tylko wtedy przyjmowane są prośby o piosenki. **Bez niej wyszukiwarka i piosenki nie działają** (panel → Ustawienia pokazuje ostrzeżenie) |
| `JAM_URL` | **nie wpisujecie ręcznie** — ustawia panel → Ustawienia (tylko `https://open.spotify.com/…` lub `https://spotify.link/…`) | przycisk „Dołącz do muzyki w Spotify” na poprawinach |
| `DJ_KEY` | **nie wpisujecie ręcznie** — skrypt tworzy go przy pierwszym otwarciu panel → Ustawienia (12 znaków) | klucz strony DJ-a `/dj/?k=…`; zmiana lub skasowanie unieważnia stary link (nowy pojawi się w panelu) |
| `ADMIN_PASSWORD_SALT`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOKEN_SECRET` | **nie wpisujecie ich ręcznie** — ustawia je menu **Wesele → Ustaw hasło panelu** | panel administratora: sól i skrót hasła (samo hasło nie jest nigdzie zapisane) oraz sekret podpisujący sesje |

Format `RSVP_DEADLINE` musi być dokładnie `RRRR-MM-DD` (np. `2028-06-30`); niepoprawna wartość jest ignorowana (brak terminu) i odnotowana w logach.

**Ważne:** termin `RSVP_DEADLINE` trzeba ustawić także w pliku strony `src/config/wedding.json` (pole `rsvpDeadline`). Obie daty muszą być **takie same** — strona pokazuje komunikat, a skrypt faktycznie blokuje odpowiedzi.

### Folder na zdjęcia (galeria)

1. Na <https://drive.google.com> utwórzcie pusty folder, np. „Zdjęcia z wesela”.
2. Otwórzcie go — ID to końcówka adresu: `https://drive.google.com/drive/folders/**TO_JEST_ID**`.
3. Wpiszcie to ID we właściwości `PHOTOS_FOLDER_ID`, a wymyślony kod (np. `WESELE28`) w `EVENT_CODE`.

Skrypt zapisuje tam zdjęcia jako `RRRRMMDD-GGMMSS_Podpis.jpg` (czas UTC), w opisie pliku jest podpis, a każde zdjęcie dostaje udostępnienie „każdy z linkiem — przeglądający” (potrzebne, by miniatury wyświetlały się na stronie; same linki są nieodgadnialne). Każde wgrane zdjęcie skrypt dopisuje też do zakładki **Zdjęcia** (Czas, ID, Autor, Kod, Usunięte) — galeria czyta listę stąd, a nie z Dysku, więc działa szybko także przy tysiącach zdjęć. Lista jest buforowana na 30 s (w częściach po 90 KB, bo CacheService przyjmuje do 100 KB na wartość) i odświeżana od razu po wysłaniu lub usunięciu zdjęcia.

- **Ukrycie zdjęcia:** wpiszcie cokolwiek w kolumnie **Usunięte** — zniknie z galerii (plik na Dysku zostaje).
- **Gość usuwa własne zdjęcie:** przy wysyłce dostaje token (HMAC z właściwości `PHOTO_TOKEN_SECRET`, którą skrypt tworzy sam przy pierwszym zdjęciu), zapisany tylko na jego telefonie. Usunięcie wpisuje „usunięte przez gościa …” w kolumnie Usunięte i przenosi plik do kosza na Dysku. Zmiana lub skasowanie `PHOTO_TOKEN_SECRET` unieważnia wszystkie tokeny (goście nie usuną już swoich zdjęć).
- **Zmiany robione na Dysku** (plik przeniesiony do kosza, własne JPEG-i wrzucone do folderu, zdjęcia sprzed tej wersji skryptu): **Wesele → Uzgodnij zdjęcia z Dyskiem** — pliki z kosza lub skasowane dostają „kosz na Dysku” w kolumnie Usunięte, nowe pliki są dopisywane.
- **Ponowiona wysyłka** (słaby zasięg): strona wysyła losowy `uploadId`; ta sama wysyłka w ciągu godziny zwraca to samo zdjęcie zamiast tworzyć duplikat.

**Uprawnienia:** galeria wymaga dostępu do Dysku (zakres `https://www.googleapis.com/auth/drive` w `appsscript.json`). Jeśli skrypt był już wdrożony wcześniej, po wklejeniu nowego `appsscript.json` trzeba **ponownie zatwierdzić uprawnienia** (uruchomcie dowolną funkcję w edytorze, np. „Uruchom” przy `doGet`, i zezwólcie) oraz zrobić **nową wersję wdrożenia** (Wdróż → Zarządzaj wdrożeniami → ołówek → Nowa wersja). Sama zmiana właściwości skryptu nowego wdrożenia nie wymaga.

**Działanie przy braku ustawień:** zły/nieznany kod → `forbidden`; brak `EVENT_CODE` → galeria działa tylko z linków osobistych (kod wydarzenia nie wpuszcza nikogo); brak `PHOTOS_FOLDER_ID` albo błędne ID folderu → `server` (strona pokaże komunikat o chwilowym problemie). Zdjęcie większe niż 4 MB (po zakodowaniu) lub niebędące JPEG-iem → `server`.

## 4. Utwórzcie zakładki

1. Wróćcie do arkusza i odświeżcie stronę (F5). Pojawi się menu **Wesele**.
2. Wybierzcie **Wesele → Utwórz arkusze**. Za pierwszym razem Google poprosi o zgodę (Wasze konto → „Zaawansowane” → „Przejdź do…” → Zezwól). To normalne — to Wasz własny skrypt.
3. Powstaną zakładki: **Zaproszenia**, **Odpowiedzi**, **Podsumowanie**, **Zdjęcia** (ponowne uruchomienie dopisuje brakujące i nie rusza danych; zakładkę Zdjęcia skrypt założy też sam przy pierwszym zdjęciu).

## 5. Dodawanie gości i kody

W zakładce **Zaproszenia** każdy wiersz to jedna koperta/zaproszenie:

- **Na kopercie** — np. „Rodzina Kowalskich”,
- **Osoba 1…8** — imię i nazwisko każdej zaproszonej osoby (puste pola pomijamy),
- **+1** — wpiszcie `TAK`, jeśli gość może zabrać osobę towarzyszącą,
- **Autobus**, **Nocleg** — `TAK`, jeśli ta koperta ma widzieć pytania o autobus/nocleg,
- **Notatki** — Wasze prywatne uwagi (strona ich nigdy nie pokazuje).

Potem wybierzcie **Wesele → Generuj brakujące kody**. Skrypt wpisze 7-znakowy kod w kolumnie **Kod** i gotowy link w kolumnie **Link** (np. `https://…/?z=ABC2345`). Ten link wysyłacie/drukujecie danej kopercie. Istniejących kodów skrypt nie zmienia, więc można dopisywać gości w dowolnym momencie i uruchamiać ponownie.

## 6. Wdrożenie jako aplikacja internetowa

1. W edytorze: **Wdróż → Nowe wdrożenie → ikona zębatki → Aplikacja internetowa**.
2. **Wykonuj jako:** *Ja* (Wasze konto). **Kto ma dostęp:** **Każdy**.
3. **Wdróż**, zezwólcie na uprawnienia i skopiujcie **adres URL aplikacji internetowej** (kończy się na `/exec`).
4. Wklejcie go do `src/config/wedding.json` w polu `"apiUrl"` (w cudzysłowie), a następnie zbudujcie i opublikujcie stronę.

**Po każdej zmianie skryptu** trzeba wdrożyć ponownie: **Wdróż → Zarządzaj wdrożeniami → ołówek → Wersja: Nowa wersja → Wdróż**. Adres URL pozostaje ten sam. Zmiana właściwości skryptu nie wymaga nowego wdrożenia.

Zakładka **Planer** w panelu (budżet i zadania) też wymaga nowej wersji wdrożenia po wklejeniu nowego `Code.js` i `Logic.js`. Karta „Planer” w arkuszu tworzy się sama przy pierwszym zapisie (jeden blok JSON w A1 — czytelną kopię daje „Pobierz CSV” w panelu).

Zakładka **Transport** (przystanki autobusu) i strona kierowcy `/kierowca/` też wymagają nowej wersji wdrożenia. Karta „Transport” tworzy się sama przy pierwszym zapisie w panelu — do tego czasu formularz gości bierze przystanki z `wedding.json`. Link dla kierowcy tworzy się w panelu (zakładka Transport); „Nowy link” od razu unieważnia poprzedni.

**Kursy dojazdu i powrotu** (zmiana z grudnia 2026): wklej nowe `Code.js`, `Logic.js` i `Setup.js`, uruchom raz `createSheets` (dopisze nagłówki „Powrót”, „Miejsca powrót”, „Kurs powrotny” — kolumny są **za** „Osoby poprawiny”, stare się nie przesuwają) i zrób nową wersję wdrożenia razem ze stroną. Zapisany wcześniej transport (same przystanki) czyta się sam jako jeden kurs dojazdu. Limit miejsc kursu sprawdza serwer przy zapisie odpowiedzi; przeniesienie gościa w panelu dopisuje nową odpowiedź z dopiskiem „zmiana w panelu”.

## 7. Co jest w arkuszu

- **Odpowiedzi** — każde wysłanie formularza dodaje wiersz. Gdy gość zmieni zdanie, poprzedni wiersz dostaje `Aktualna = NIE`, a nowy `TAK`. Nie edytujcie ręcznie kolumn `Kod`, `Aktualna` i `JSON`.
- **Podsumowanie** — liczy wyłącznie wiersze `Aktualna = TAK`: zaproszenia, osoby, potwierdzeni (z osobami towarzyszącymi), odmowy, brak odpowiedzi (lista kopert), miejsca w autobusie łącznie i na przystankach, osoby na nocleg i na poprawiny.
- **Zaproszenia → Poprawiny** — `TAK`, jeśli koperta jest zaproszona na poprawiny (ustawia panel). W **Odpowiedziach** kolumny „Poprawiny” i „Osoby poprawiny” są **za** kolumną JSON (stare kolumny się nie przesuwają).
- **Piosenki** — prośby gości dla DJ-a (Czas, Kod, Od kogo, Utwór, Zagrane, Id); przyjmowane tylko w dniu `WEDDING_DATE` z linku osobistego lub kodu wydarzenia (limit 20 na kod osobisty i 300 na kod wydarzenia w 10 min). „Zagrane” ustawia DJ na swojej stronie.
- **Plan sali** — komórka A1 to dokument planu (stoły i rozsadzenie) zapisywany przez panel. **Nie edytujcie jej ręcznie.** Dwa równoczesne zapisy z dwóch telefonów: drugi dostaje „Ktoś zmienił plan — odśwież” i nic nie ginie. Rzut sali (obraz) trafia do podfolderu **Plan sali** w folderze zdjęć (nie pojawia się w galerii).
- Goście dostają z planu tylko: z linku osobistego — miejsca osób ze swojego zaproszenia (także przed weselem); z kodu wydarzenia — pełną listę posadzonych tylko w dniu wesela. Osoby, które odmówiły, nie są pokazywane, ale ich krzesła nie zwalniają się same (panel je oznacza).

## 8. Panel administratora — hasło, sesje, odzyskanie dostępu

Panel (strona `/admin/`) loguje się hasłem sprawdzanym przez ten skrypt. Hasło ustawiacie w arkuszu:

- **Wesele → Ustaw hasło panelu** — wpisujecie hasło (min. 12 znaków) dwa razy. Zapisywane są wyłącznie losowa sól, skrót hasła i sekret sesji (w Właściwościach skryptu); samo hasło nie jest nigdzie przechowywane.
- **Odzyskanie dostępu (zapomniane hasło):** otwórzcie arkusz i ponownie wybierzcie **Ustaw hasło panelu** — kto ma dostęp do arkusza, ten ustawia nowe hasło. Ustawienie hasła wylogowuje wszystkie urządzenia.
- Menu **Wesele** (także „Ustaw hasło panelu” i „Wyloguj wszystkie urządzenia”) działa tylko w Arkuszu Google otwartym w przeglądarce na komputerze — nie ma go w aplikacji mobilnej Arkusze, więc odzyskanie dostępu wymaga komputera.
- **Wesele → Wyloguj wszystkie urządzenia** — zmienia sekret sesji; każdy zapisany token (np. na zgubionym telefonie) przestaje działać.
- Sesja trwa 14 dni. Po 5 nieudanych logowaniach w 15 minut logowanie jest blokowane na kwadrans (dla wszystkich, także z poprawnym hasłem).
- Zakładka **Zaproszenia** ma dodatkową ostatnią kolumnę **Usunięte**: panel nie kasuje wierszy, tylko wpisuje tam datę. Zaproszenie z datą jest dla gości nieistniejące (strona, RSVP, zdjęcia), a jego kod nie zostanie nadany ponownie. Aby je przywrócić, wyczyśćcie tę komórkę. Po aktualizacji skryptu uruchomcie **Wesele → Utwórz arkusze**, by kolumna się pojawiła (istniejące dane zostają) — panel i tak dopisze nagłówek sam.
- Arkusz jest teraz tylko magazynem danych i kopią zapasową; ręczna edycja kolumn Zaproszeń to tryb awaryjny (panel adresuje kolumny po nagłówkach — nie zmieniajcie ich nazw).

- Wiersz wpisany ręcznie w arkuszu **bez kodu** jest niewidoczny w panelu, dopóki nie uruchomicie **Wesele → Generuj brakujące kody**.
- Zakładka **Podsumowanie** (zapas) nie liczy usuniętych zaproszeń w sumach opartych o zakładkę Zaproszenia (liczba kopert, osoby zaproszone, lista „bez odpowiedzi”); sumy z zakładki Odpowiedzi nadal obejmują wszystkie odpowiedzi — źródłem prawdy jest panel.
- Hasło nie jest przycinane z białych znaków (spacje na początku/końcu są częścią hasła); długość 12–200 znaków, same spacje są odrzucane — te same reguły przy ustawianiu i logowaniu.

Po aktualizacji skryptu zróbcie nową wersję wdrożenia (patrz punkt 6).

## Bezpieczeństwo w skrócie

Dla gości skrypt zwraca tylko jedno zaproszenie dla podanego kodu i nigdy kolumny „Notatki”. **Wyjątek:** zalogowany administrator (poprawny token panelu) dostaje operacją `list` wszystkie nieusunięte zaproszenia razem z notatkami — dlatego hasło panelu musi być silne. Ogranicza liczbę zapytań (RSVP: 20 na kod na 10 minut; zdjęcia: osobne limity zdjęć w stałych oknach 10-minutowych: kod osobisty 60 wysyłek i 60 odczytów listy; wspólny kod wydarzenia ze stołów 300 wysyłek i 2000 odczytów listy — lista jest buforowana, więc cała sala nie wyczerpuje limitu; nie blokuje to RSVP), a limit działa osobno dla każdego kodu, więc ktoś, kto masowo odpytuje dany kod, może go zablokować na 10 minut (świadomy kompromis). Teksty gości zaczynające się od `=`, `+`, `-`, `@` są zabezpieczane przed wstrzyknięciem formuł do arkusza.
