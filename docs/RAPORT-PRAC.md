# Raport z budowy strony ślubnej

Stan na 7.12.2026. Gałąź `feat/strona-slubna`, 35 commitów od `main`. Nic nie zostało opublikowane ani wypchnięte do GitHuba.

## 1. Co jest gotowe

**Strona dla gości**

- **Elektroniczne zaproszenie z kopertą.** Na telefonie koperta jest kwadratowa, na komputerze pozioma (3:2). Na kopercie jest tylko powitanie gościa, pieczęć z kości słoniowej i „Otwórz zaproszenie”. Po kliknięciu klapka się otwiera, pieczęć pęka, a karta wysuwa się i płynnie zamienia w nagłówek strony. Z linku ogólnego koperta wita „Zapraszamy / na nasz ślub”, z linku osobistego wita imiennie („Kochani Anna i Marek”).
- **Strona informacyjna** w burgundowym stylu przy świecach (wg wybranej makiety):
  - sekcje: ceremonia, odliczanie (z sekundami), przyjęcie, plan dnia, dojazd z linkiem do map, autobus, noclegi, prezenty i kontakt;
  - sekcja bez danych w `wedding.json` po prostu się nie pokazuje.
- **Potwierdzenie obecności (RSVP)**, tylko z osobistego linku `/?z=KOD`:
  - obecność każdej osoby osobno;
  - osoba towarzysząca, jeśli zaproszenie ją przewiduje;
  - autobus z wyborem przystanku i nocleg z liczbą osób, jeśli są włączone dla zaproszenia;
  - uwagi;
  - można zmieniać odpowiedź do terminu; bez dzieci i bez diet, zgodnie z Waszą decyzją.
- **Galeria zdjęć od gości.** Dostępna z linku osobistego albo z kodu QR na stołach (`/?g=KOD`). Zdjęcia są pomniejszane w telefonie i trafiają na Wasz Dysk Google. Galerię można ukryć do wskazanej daty.
- **Wyszukiwarki.** Strona ogólna może się w nich pojawiać, ale strony z linków osobistych i z kodu ze stołów są ukryte (`noindex`).

**Zaplecze**

Arkusz Google ze skryptem Apps Script:
- zapis odpowiedzi;
- blokada po terminie;
- limity przeciw nadużyciom;
- przyjmowanie zdjęć;
- menu „Wesele” w arkuszu: tworzenie zakładek, generowanie kodów, ustawienie hasła panelu, wylogowanie wszystkich urządzeń.

**Panel administratora pod `/admin/`**

Panel zastępuje pracę w arkuszu, który zostaje jako kopia i magazyn danych. Logowanie jest hasłem. Hasło nie leży nigdzie w kodzie: jest zapisane jako solony skrót we właściwościach skryptu, a po 5 nieudanych próbach logowanie blokuje się na 15 minut.

Co jest w panelu:
- **Podsumowanie:** liczby, kto nie odpowiedział, autobus wg przystanków, noclegi, uwagi gości i data ostatniej odpowiedzi.
- **Goście:**
  - dodawanie, edycja i usuwanie (do 8 osób w zaproszeniu; usunięte zaproszenie przestaje działać, ale zostaje w arkuszu);
  - wyszukiwanie i filtry;
  - historia odpowiedzi;
  - kopiowanie linku.
- **Kody QR:**
  - dla każdego zaproszenia: SVG do drukarni i PNG do komunikatorów;
  - wszystkie naraz w pliku ZIP;
  - „QR na stoły” do galerii.
- **Raport:**
  - „Drukuj / Zapisz jako PDF”;
  - „Pobierz Excel (CSV)”: polskie litery, średniki i ochrona przed formułami.

**Publikacja i dokumenty**

- Automatyczna publikacja na GitHub Pages po każdym wypchnięciu na `main`, na własnej domenie albo pod adresem `github.io/<repo>`.
- `docs/INSTRUKCJA.md`: instrukcja dla Was, krok po kroku, po polsku.
- `README.md` dla programisty i `apps-script/README.md` o zapleczu.

## 2. Jak to sprawdziłem

- **Testy:** 408 testów automatycznych przechodzi, sprawdzenie typów jest czyste i strona się buduje. Atrapa z danymi przykładowymi jest wyłącznie w trybie deweloperskim i nie trafia do wersji publikowanej.
- **Koperta:** automatyczne sprawdzenie (`npm run check:envelope`) na 19 rozmiarach ekranu w 3 wariantach pilnuje, żeby napisy na kopercie nigdy na siebie nie nachodziły. Przechodzi.
- **Chrome:** sam oglądałem w Chrome rozmiar Waszego telefonu (~384×832), inne telefony (320–390 px) i laptop 1366×768. Sprawdziłem kopertę, stronę, panel, kody QR, raport i wydruk do PDF.
- **Szybkość:** pomiar Lighthouse na telefonie dał wydajność 92 (było 60) i dostępność 100. Mierzyłem lokalnie.
- **Recenzje:** każdy etap przeszedł osobną recenzję kodu i poprawki. Na końcu był przegląd całości. Znalazł jeden błąd krytyczny: limit zdjęć zablokowałby galerię z kodu na stołach w trakcie wesela. Jest naprawiony i sprawdzony.

## 3. Decyzje, które podjąłem za Was (i co kosztują, jeśli są złe)

Wasze własne decyzje z rozmów (kwadratowa koperta, panel zamiast arkusza, hasło we właściwościach skryptu, brak dzieci i diet, prezenty jako tekst itd.) wykonałem tak, jak je podjęliście. Poniżej są decyzje, które podjąłem sam, w kolejności podejmowania:

1. **Dwa miejsca na termin RSVP.** Termin jest w `wedding.json` (strona pokazuje „do kiedy”) i we właściwości `RSVP_DEADLINE` (zaplecze go pilnuje). Instrukcja mówi, że muszą być takie same. Koszt: jeśli się rozjadą, goście blisko terminu dostaną sprzeczne informacje.
2. **Testy obejmują także zaplecze i narzędzia.** Koszt: żaden.
3. **Sposób testowania kodu Apps Script.** Kod zaplecza jest testowany w izolowanym środowisku, a nie jako moduł. Koszt: żaden.
4. **Dodatkowa makieta w burgundzie.** Zamiast cegły i terakoty ze specyfikacji, zgodnie z Waszym wyborem stylu z TikToka. Zdjęcia z Unsplash są tylko w makiecie, na stronie leżą lokalnie. Koszt: jedna runda makiety więcej.
5. **Wygląd zablokowany po makiecie „burgund v2”.** Kolejne etapy szły bez dodatkowego pokazywania Wam makiet, bo prosiliście, żeby nie przerywać. Czcionki: Italiana, Cormorant Garamond, Great Vibes. Koszt: późniejsza zmiana stylu to praca nad kolorami i czcionkami.
6. **Nie wykonałem kroków na Waszych kontach.** Wdrożenie Apps Script, publikacja na GitHubie i domena wymagają Waszego logowania i publikują coś na zewnątrz. Przygotowałem wszystko i instrukcję. Koszt: te kroki robicie sami (rozdział 4).
7. **Scalenie do `main` jako jeden commit.** Wtedy historia `main` nie niesie ok. 25 MB starych zrzutów ekranu. Koszt: na `main` nie ma szczegółowej historii (gałąź ją zachowuje).
8. **Dwa małe zadania (tryb wejścia z adresu i klient API) zleciłem jednemu wykonawcy.** Każde miało osobną recenzję. Koszt: żaden.
9. **Zaplecze zbudowałem przed kopertą**, bo koperta czekała jeszcze na poprawki makiety. Koszt: żaden.
10. **Koperta przechodzi płynnie w nagłówek strony, bez zewnętrznej biblioteki animacji.** Powitanie dla gości bez linku osobistego brzmi „Zapraszamy / na nasz ślub”. Koszt: strona musi być narysowana przed kopertą (tak zrobione).
11. **Formularz RSVP i galeria powstały przed stroną informacyjną, równolegle z kopertą.** Strona korzysta z nich bezpośrednio. Koszt: jeden dodatkowy plik z tekstami galerii.
12. **Proporcja koperty na telefonie 0,70 → 0,76** (Wasza prośba). Później zastąpiona kopertą kwadratową.
13. **Na kopercie tylko powitanie, pieczęć i „Otwórz zaproszenie”.** Po Waszej korekcie: telefon to kwadrat, komputer 3:2. Od tej chwili kod koperty, a nie makieta, jest wzorcem.
14. **Szczegóły strony informacyjnej:**
    - prawdziwe moduły RSVP i galerii;
    - odliczanie z sekundami;
    - koperta pojawia się po narysowaniu strony;
    - strona czeka na dane zaproszenia najwyżej 3 sekundy (potem wita ogólnie i dociąga formularz);
    - przykładowe dane (`?sample=1`) tylko w trybie deweloperskim.

    Koszt: przy bardzo wolnym zapleczu gość przez chwilę widzi powitanie ogólne.
15. **Jeden pośredni commit (7f974ca) się nie buduje.** Naprawiłem to następnym commitem bez przepisywania historii. Scalenie jednym commitem sprawi, że na `main` ten stan nigdy nie trafi. Koszt: żaden po scaleniu.
16. **„Dodaj osobę” w panelu wybiera pierwsze wolne miejsce, które nie ma jeszcze odpowiedzi.** Dzięki temu nowa osoba nie „dziedziczy” obecności kogoś usuniętego. Koszt: numeracja może przeskoczyć (np. Osoba 4 po Osobie 1 i 3).
17. **Przygotowanie do publikacji podzieliłem na dwie części.** Rozdział instrukcji o kodach QR i raporcie dopisałem po ich zbudowaniu. Lista `robots.txt` nie wymienia `/admin`, żeby panelu nie reklamować. Koszt: żaden.
18. **Poprawki z przeglądu końcowego weszły w jednej fali.** Świadomie zostawione:
    - zakładka „Podsumowanie” w arkuszu liczy też odpowiedzi usuniętych zaproszeń (opisane; panel liczy poprawnie);
    - makiety w katalogu `design/` (~15 MB);
    - trzy podobne pomocnicze funkcje w kodzie.

    Koszt: trochę większe repozytorium.
19. **Limity zdjęć:**
    - liczone w stałych 10-minutowych oknach;
    - kod ze stołów: do 300 zdjęć / 10 min, lista zdjęć buforowana 30 s;
    - kody osobiste: 60 / 10 min.

    Koszt: ktoś, kto zna kod ze stołów, może wgrać do ~300 zdjęć na 10 minut na Wasz Dysk. Dlatego po weselu zmieńcie lub usuńcie `EVENT_CODE` (instrukcja, §6).

## 4. Co musicie zrobić sami

Szczegóły krok po kroku są w `docs/INSTRUKCJA.md`.

1. **Wybierzcie adres strony:** własna domena (np. `nataliaipiotrek.pl`) albo `https://<konto>.github.io/<repo>/`. Od tego zależą `siteUrl`, `SITE_URL` i ewentualnie `BASE_PATH`. Kody QR drukujcie dopiero po wybraniu ostatecznego adresu. Uwaga: darmowe konto GitHub publikuje strony tylko z publicznego repozytorium.
2. **Uzupełnijcie `src/config/wedding.json`:**
   - ceremonia: kościół, godzina, współrzędne;
   - godzina przyjęcia;
   - plan dnia;
   - autobus i przystanki;
   - noclegi;
   - prezenty;
   - kontakt (telefony);
   - termin RSVP;
   - data pokazania galerii;
   - `apiUrl` (adres Apps Script, punkt 3);
   - `siteUrl`.

   Dziś większość pól jest pusta (`null`), więc te sekcje są ukryte.
3. **Zaplecze Google:**
   - utwórzcie arkusz i wklejcie skrypty z `apps-script/`;
   - uruchomcie „Wesele → Utwórz arkusze”;
   - ustawcie właściwości skryptu `SITE_URL`, `RSVP_DEADLINE`, `PHOTOS_FOLDER_ID` i `EVENT_CODE` (8–20 znaków, tylko litery A–Z i cyfry);
   - ustawcie hasło panelu przez „Wesele → Ustaw hasło panelu” (min. 12 znaków; menu działa tylko w przeglądarce na komputerze);
   - wdróżcie skrypt jako aplikację internetową i wpiszcie jej adres w `apiUrl`.
4. **Publikacja:**
   - wypchnięcie na `main` w repozytorium na GitHubie (w tym folderze jest już podpięte `origin`: `github.com/PSmyczynski/strona_slubna`);
   - w ustawieniach repozytorium: Pages → Source: „GitHub Actions”;
   - przy własnej domenie: rekordy DNS według instrukcji, §7.
5. **Lista kontrolna przed wysłaniem zaproszeń (§8 instrukcji):**
   - test na iPhonie;
   - prawdziwy link i prawdziwa odpowiedź;
   - zdjęcie z linku osobistego i z kodu ze stołów;
   - usunięcie zdjęcia do kosza;
   - próba z ~50 zdjęciami z kilku telefonów;
   - wydruk i zeskanowanie jednego kodu QR;
   - pierwsze logowanie do panelu.
6. **Wasz skrypt `dev:lan` w `package.json`.** To Wasza niezatwierdzona zmiana. Celowo jej nie zatwierdzałem; zdecydujcie sami, czy ją dodać.

Gdy zdecydujecie się publikować, mogę to zrobić z Wami: po Waszej zgodzie wypchnąć kod. Logowanie do kont Google i GitHub i wpisywanie haseł zawsze robicie Wy.

## 5. Czego nie dało się sprawdzić na tym komputerze

- **Safari i iPhone (koperta).** Trójwymiarowa klapka, cienie, blokada przewijania w trakcie animacji: sprawdzone tylko w Chrome. Koniecznie obejrzyjcie zaproszenie na iPhonie przed wysyłką.
- **Prawdziwe Google:**
  - czas logowania do panelu (2000 rund skrótu hasła; celowałem w poniżej 2 s);
  - działanie bufora i limitów (CacheService);
  - pomijanie zdjęć z kosza na Dysku;
  - zachowanie arkusza przy wartościach zaczynających się apostrofem.
- **Obciążenie w dniu wesela.** Apps Script obsługuje ok. 30 równoczesnych wywołań, a Dysk może spowalniać miniatury. Stąd w liście kontrolnej próba z ~50 zdjęciami.
- **Szybkość na prawdziwym hostingu.** Lighthouse był mierzony lokalnie.
- **Druk do PDF w Safari** (wskazówka w instrukcji jest z wiedzy, nie z testu).

## 6. Drobiazgi świadomie zostawione na później

Żaden nie przeszkadza w używaniu strony:
- długie funkcje w formularzu RSVP i na stronie informacyjnej, kwalifikujące się do podziału;
- przy 320 px szerokości placeholder wyszukiwarki w panelu jest ucięty;
- jeden komunikat „błąd serwera” dla różnych przyczyn nieudanej wysyłki zdjęcia;
- galeria nie odświeża sama zdjęć innych gości (trzeba przeładować stronę);
- brak paginacji galerii przy tysiącach zdjęć;
- zaplecze nie wymusza formatu `EVENT_CODE` (pilnują go instrukcja i panel).

## 7. Co dalej

Kod czeka na gałęzi `feat/strona-slubna`. Do wyboru:
- scalenie do `main` lokalnie (jako jeden commit);
- wypchnięcie i pull request;
- zostawienie gałęzi bez zmian.

Publikacja strony następuje dopiero po wypchnięciu na `main` w GitHubie.
