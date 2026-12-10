# Strona ślubna Natalii Paluch i Piotra Smyczyńskiego — projekt

Data: 2026-12-06 · Status: zaakceptowany

## 1. Po co to jest

Elektroniczne zaproszenie na ślub i wesele, które jednocześnie zbiera od gości potwierdzenia obecności (RSVP) wraz z informacją o noclegu, autobusie i osobie towarzyszącej. Ma zastąpić zbieranie odpowiedzi telefonicznie i dać parze jedno, zawsze aktualne zestawienie, które można przekazać sali.

Odbiorcy: goście weselni w każdym wieku — głównie na telefonach, z linku przesłanego komunikatorem/SMS lub z kodu QR na papierowym zaproszeniu. Zarządzają tylko Piotr i Natalia.

## 2. Cele

- Pierwsze wrażenie: koperta, którą gość klika, z efektowną animacją otwarcia, po której pokazuje się strona z informacjami.
- Klimat wnętrza sali Sarah w Kuklicach (ceglane sklepienia, złote kolumny, kute żyrandole ze świecami).
- Personalizowane zaproszenia: każde zaproszenie (rodzina/para) ma własny link; koperta wita gości z imienia.
- Wersja ogólna pod adresem głównym, bez personalizacji i bez RSVP — same informacje.
- RSVP tylko z linku osobistego / QR: per osoba z zaproszenia + (opcjonalnie, per zaproszenie) osoba towarzysząca, autobus, nocleg.
- Para widzi odpowiedzi i podsumowania w arkuszu Google.

## 3. Nie-cele

- Panel administracyjny na stronie (zastępuje go arkusz Google).
- Rezerwacja konkretnych pokoi przez gości — goście zgłaszają chęć, parę przydziela pokoje sama.
- Płatności, lista prezentów z rezerwacją, czat — nie w tej wersji.
- Logowanie gości hasłem.

## 4. Anty-cele (porażka, nawet jeśli „działa”)

- Strona wygląda jak strona internetowa sali (sarah-kuklice.com) albo jak gotowy szablon ślubny. Inspiracją jest **wnętrze sali**, nie jej witryna.
- Ktoś obcy może przejrzeć listę gości albo odpowiedzieć za kogoś innego.
- Gość na starszym telefonie nie może przejść przez kopertę lub wysłać formularza.
- Animacja jest tak długa lub ciężka, że irytuje przy ponownym wejściu.

## 5. Ograniczenia

- Koszt: tylko domena (~50 zł/rok). Hosting i zaplecze darmowe.
- Szczegóły jeszcze nieznane i muszą dać się uzupełnić później bez zmian w kodzie: przystanki autobusu, pokoje (liczba, wielkości, ceny), data, godziny, kościół, termin odpowiedzi.
- Data ślubu: **18.08.2028**. Domena w stylu `nataliaipiotrek` (rozszerzenie i zakup później — bez pośpiechu).
- Język: polski.

## 6. Wybrane podejście

Rozważone:

| | Podejście | Za | Przeciw |
|---|---|---|---|
| **A (wybrane)** | Statyczna strona + Google Apps Script + arkusz Google jako zaplecze | zero kosztów, para edytuje listę jak zwykły arkusz, cały wysiłek w warstwę wizualną | wysyłka ~1–2 s (maskowana animacją), panel = arkusz |
| B | Strona + baza danych (np. Supabase) + własny panel z logowaniem | szybsze, ładniejsze zaplecze | dużo pracy w panel dla 2 osób, więcej elementów do utrzymania |
| C | Gotowa usługa ślubna z kreatorem | najszybciej | brak koperty/animacji, brak dopasowania do klimatu sali |

Wybór pary: **A**, bo zaplecze obsługują tylko Piotr i Natalia, a arkusz daje im to od ręki.

## 7. Jak to działa

### 7.1 Wejścia na stronę

- **Link osobisty:** `https://<domena>/?z=<KOD>` (KOD: 6–8 losowych znaków, trudnych do odgadnięcia, generowany w arkuszu). Koperta: „Kochani Anna i Tomek”. W RSVP rodzina jest już wpisana.
- **Wejście ogólne:** `https://<domena>/`. Koperta ogólna („Natalia & Piotr zapraszają”). **Tylko informacje — bez formularza RSVP i bez wyszukiwania gości** (decyzja pary). W miejscu RSVP komunikat: „Potwierdź obecność, skanując kod QR z zaproszenia lub otwierając link, który od nas dostałeś”.
- **Kod QR na papierowych zaproszeniach = link osobisty** — to podstawowa droga do potwierdzenia. Ten sam link może być wysłany komunikatorem.
- Nieznany/błędny kod → strona ogólna z komunikatem „Nie znaleźliśmy zaproszenia — sprawdź link lub skontaktuj się z nami”.

### 7.2 Przepływ gościa

1. Ekran z kopertą (zamknięta, pieczęć woskowa z inicjałami N & P, imiona adresatów).
2. Kliknięcie → animacja: pęka/odchyla się pieczęć, otwiera się klapka, wysuwa się karta zaproszenia, przejście na stronę z informacjami.
3. Strona z informacjami (przewijana, sekcje poniżej).
4. RSVP → wysłanie → ekran podziękowania z podsumowaniem odpowiedzi.

Przy ponownym wejściu z tego samego urządzenia — opcja „pomiń” / skrócona animacja. Przy włączonym w systemie „ograniczeniu ruchu” — prosta animacja przenikania.

### 7.3 Sekcje strony z informacjami (propozycja — do potwierdzenia przez parę)

1. Powitanie: imiona pary, data, odliczanie do dnia ślubu.
2. Ceremonia: kościół, godzina, mapa/dojazd.
3. Przyjęcie: sala Sarah, Kuklice (50.9559, 16.9460), mapa/dojazd.
4. Plan dnia (oś czasu).
5. Autobus: trasa dom → kościół → sala → powrót; przystanki, gdy będą znane.
6. Nocleg: opis pokoi w sali, gdy będzie znany.
7. RSVP (z terminem odpowiedzi).
8. Prezenty — sama informacja tekstowa (np. „zamiast kwiatów…”, „zbieramy na…”), bez mechanizmu rezerwacji. Treść z pliku konfiguracyjnego.
9. Galeria zdjęć (tylko z linku osobistego lub QR ze stołu — patrz 7.7).
10. Kontakt do pary.

Treści wszystkich sekcji pochodzą z pliku konfiguracyjnego w repo (np. JSON) — decyzja Claude'a, zaakceptowana przez parę: szybsze ładowanie i strona działa, nawet gdy Apps Script nie odpowiada; edycja pliku to uzupełnianie treści, nie zmiana kodu. Sekcja bez treści się nie wyświetla. Sekcje Autobus/Nocleg na stronie ogólnej pokazują informacje ogólne; na stronie osobistej tylko, gdy dane zaproszenie ma daną opcję.

### 7.4 Formularz RSVP

Dla każdej osoby z zaproszenia:
- obecność: będę / nie będę.

Dla zaproszenia:
- **Osoba towarzysząca** — pole widoczne tylko, gdy w arkuszu zaproszenie ma „+1 = TAK”. Jeśli gość zaznaczy, że przychodzi z kimś: imię i nazwisko tej osoby.
- **Autobus** — tylko gdy zaproszenie ma w arkuszu „Autobus = TAK”: tak/nie + liczba osób. Jeśli w ustawieniach są zdefiniowane przystanki — wybór przystanku. Bez przystanków pola nie ma.
- **Nocleg** — tylko gdy zaproszenie ma w arkuszu „Nocleg = TAK”: tak/nie + liczba osób + uwagi.

Nie zbieramy: dzieci (wesele bez dzieci), diet ani alergii (jedno menu) — decyzja pary.
- Uwagi dla pary (pole tekstowe, opcjonalne).

Ponowna wysyłka nadpisuje poprzednią odpowiedź (do terminu RSVP); historia zostaje w arkuszu. Po terminie formularz pokazuje komunikat z prośbą o kontakt telefoniczny.

### 7.5 Arkusz Google (zaplecze)

- **Zaproszenia:** ID, kod (auto), nazwa na kopercie („Kochani Anna i Tomek”), osoby (imię + nazwisko każdej), +1 (TAK/NIE), Autobus (TAK/NIE), Nocleg (TAK/NIE), link (formuła), notatki. Do każdego linku można wygenerować kod QR do druku.
- **Odpowiedzi:** znacznik czasu, kod, odpowiedzi per osoba, osoba towarzysząca, autobus, przystanek, nocleg, uwagi. Ostatnia odpowiedź per kod oznaczona jako aktualna.
- **Podsumowanie:** formuły — potwierdzeni, odmowy, brak odpowiedzi, miejsca w autobusie (per przystanek), osoby na nocleg, lista osób bez odpowiedzi.
- Przystanki autobusu (lista do wyboru w formularzu) trzymane w pliku konfiguracyjnym razem z treściami.

Apps Script wystawia endpoint: pobierz zaproszenie po kodzie, zapisz odpowiedź (tylko z poprawnym kodem). Endpoint zwraca wyłącznie dane jednego zaproszenia.

### 7.7 Galeria zdjęć od gości (zaakceptowane przez parę)

- Goście dodają zdjęcia z telefonu; pliki trafiają do folderu na Dysku Google pary przez ten sam Apps Script (darmowe, 15 GB).
- Przed wysłaniem zdjęcia są zmniejszane w przeglądarce (np. do ~2000 px dłuższego boku, JPEG), żeby wysyłka była szybka i zmieściły się tysiące zdjęć. Można wybrać kilka zdjęć naraz.
- Dostęp (oglądanie i dodawanie):
  - z linku osobistego / QR z zaproszenia — sekcja „Galeria” na stronie,
  - z **kartek z QR na stołach** w dniu wesela — osobny link „wydarzeniowy” (stały kod w konfiguracji), prowadzący prosto do „Dodaj zdjęcie” i galerii; nie daje dostępu do RSVP.
- Strona ogólna nie pokazuje galerii (zdjęcia gości są prywatne).
- Zdjęcia pojawiają się w galerii od razu, bez akceptacji. Para usuwa niechciane, kasując plik z folderu na Dysku.
- Przy zdjęciu zapisywane jest, od kogo pochodzi (nazwa zaproszenia lub opcjonalny podpis przy linku wydarzeniowym).
- Sekcja galerii może być ukryta do dnia wesela (przełącznik w konfiguracji) — przed weselem nie ma czego oglądać.

### 7.6 Wygląd — kierunek

Klimat wnętrza sali, nie jej strony:
- **Kolory:** ciepła cegła/terakota (przewodni), stare złoto (kolumny), głęboki brąz prawie czarny (kute żyrandole, posadzka), kremowy papier (tło, koperta).
- **Światło:** ciepły blask świec, delikatna poświata, ewentualnie subtelne migoczące światełka przy kopercie.
- **Motywy:** łuki sklepień jako ramki zdjęć/sekcji, cienkie złote ornamenty, pieczęć woskowa w kolorze cegły z inicjałami N & P.
- **Czcionki:** dobrane od nowa (nie Marcellus/DM Sans ze strony sali) — szeryf do nagłówków, czytelny bezszeryfowy do tekstu, jedna odręczna do imion. Para wybiera na podglądzie.
- Mobile-first.

Przed implementacją: makiety koperty i strony do akceptacji przez parę (2–3 warianty).

## 8. Zostawione builderowi

- Narzędzia front-endu (rekomendacja: Vite + TypeScript, animacje CSS/GSAP, bez ciężkiego frameworka).
- Hosting statyczny (Netlify / GitHub Pages / Cloudflare Pages) i podpięcie domeny.
- Format kodu zaproszenia, ograniczanie częstotliwości zapytań, sposób generowania QR.
- Wyświetlanie galerii (siatka, powiększanie, ładowanie miniatur z Dysku) i limity wysyłki.
- Szczegóły animacji w ramach kierunku z 7.2 i 7.6.

## 9. Do ustalenia przez parę (nie blokuje startu)

- Domena (kierunek: `nataliaipiotrek`).
- Godziny, kościół, termin RSVP.
- Przystanki autobusu, pokoje i ceny.
- Czy papierowe zaproszenia z kodem QR.
