# Makiety — wariant „ciemny wieczorny przy świecach”

Dwie odsłony tego samego kierunku. Każdy plik jest samodzielny (CSS/JS w pliku, czcionki z Google Fonts),
przygotowany pod telefon (390 px). Otwórz plik w przeglądarce i kliknij pieczęć albo „Otwórz zaproszenie”.

- `wieczorny-1.html` — odsłona 1, „Sklepienie”
- `wieczorny-2.html` — odsłona 2, „Żyrandol”
- `zrzuty/` — zrzuty ekranu 390 px (kadr 500 px, czarny pas po prawej to tło narzędzia do zrzutów):
  `przed` (zamknięta koperta), `pieczec`, `klapka`, `karta` (klatki animacji), `po` (strona informacyjna),
  `ceremonia`, `po-reduced` (wersja przy ograniczonym ruchu: samo przenikanie)

Parametry podglądu (tylko w makiecie): `?demo=open` otwiera kopertę automatycznie,
`?demo=open&freeze=900` zatrzymuje animację na 900 ms. Na dole strony jest przycisk „Pokaż kopertę jeszcze raz”.

Animacja (obie odsłony): pieczęć 0–0,55 s → klapka 0,45–1,25 s → karta 1,35–2,25 s → przejście na stronę 2,5–3,4 s.
Przy `prefers-reduced-motion` koperta po prostu znika, a strona pojawia się przez przenikanie (0,5 s).

## Odsłona 1 — „Sklepienie”

**Czcionki (Google Fonts):**

| Rola | Czcionka | Gdzie |
|---|---|---|
| szeryf | **Cormorant Garamond** (400, 500, 600, italic 400) | nagłówki, data, godzina, kursywne podpisy |
| bezszeryf | **Jost** (300, 400, 500) | tekst, adres, przyciski, opisy licznika |
| odręczna | **Pinyon Script** | imiona pary, adresaci na kopercie, inicjały na pieczęci |

**Paleta:**

| Token | Hex | Rola |
|---|---|---|
| tło | `#1C120D` | głęboki brąz prawie czarny |
| tło sekcji | `#28190F` | jaśniejsza warstwa (Ceremonia) |
| cegła | `#A4492F` | wosk pieczęci, akcent |
| cegła ciemna | `#7A3221` | cień wosku, imiona na karcie |
| stare złoto | `#C9A15B` | daty, linie, przyciski |
| złoto przygaszone | `#8C6E3D` | cienkie obramowania łuków |
| papier | `#F1E6CF` | koperta, karta |
| papier cień | `#DDCBA8` | wnętrze koperty, spód klapki |
| atrament | `#3B2417` | tekst na papierze |
| tekst | `#EADBC0` | tekst na ciemnym tle |
| tekst wyciszony | `#B9A487` | podpisy, adres |
| płomień | `rgb(255,176,92)` | poświata |

**Detale:** okrągła pieczęć z nieregularnym brzegiem rozlanego wosku w kolorze cegły; przy otwarciu **pęka na dwie
połówki**, które się rozsuwają. Ornament: **łuk sklepienia** (podwójna złota linia jako rama pierwszego ekranu, małe
łuki na styku sekcji, delikatny łuk w tle koperty). Poświata: **jedna duża, ciepła plama światła** za kopertą, lekko
migocząca. Imiona pisane odręczną czcionką.

## Odsłona 2 — „Żyrandol”

**Czcionki (Google Fonts):**

| Rola | Czcionka | Gdzie |
|---|---|---|
| szeryf | **Bodoni Moda** (400, 500, italic 400) | imiona, nagłówki, godzina, licznik, kursywne podpisy |
| bezszeryf | **Manrope** (300, 400, 500) | tekst, rozstrzelona data, przyciski |
| odręczna | **Mrs Saint Delafield** | adresaci („Kochani Anna i Tomek”), znak „&” między imionami |

**Paleta:**

| Token | Hex | Rola |
|---|---|---|
| tło | `#160E0B` | ciemniejszy, chłodniejszy brąz |
| tło sekcji | `#221510` | jaśniejsza warstwa (Ceremonia) |
| cegła | `#8F3A27` | wosk pieczęci (ciemniejsza, bardziej bordowa cegła) |
| cegła ciemna | `#5E2317` | cień wosku, akcenty na karcie |
| mosiądz / stare złoto | `#D2AE62` | daty, żyrandol, przyciski, złoty otok pieczęci |
| złoto przygaszone | `#7F6436` | cienkie linie |
| papier | `#F4EBDA` | koperta, karta |
| papier cień | `#E0D0B2` | wnętrze koperty, spód klapki |
| atrament | `#2E1C13` | tekst na papierze |
| tekst | `#EFE2CB` | tekst na ciemnym tle |
| tekst wyciszony | `#B3A086` | podpisy, adres |
| płomień | `rgb(255,190,110)` | poświata |

**Detale:** pieczęć-**rozeta** (16 płatków) z **złotym otokiem i złoconymi inicjałami**; przy otwarciu **odkleja się
w całości i unosi**. Ornament: **kuty żyrandol z pięcioma świecami** (migoczące płomienie) nad imionami i
**kryształowa kropla** na styku sekcji. Poświata: **rząd małych płomieni u góry** (jak żyrandol) + **odbicie światła
w ciemnej, błyszczącej posadzce** pod kopertą. Imiona składane wysokokontrastowym szeryfem, odręczna tylko w „&”.

## Czym się różnią — skrót

| | Odsłona 1 „Sklepienie” | Odsłona 2 „Żyrandol” |
|---|---|---|
| Charakter | miękki, romantyczny, kaligraficzny | wyrazisty, elegancki, „wieczorowy” |
| Imiona | odręczne (Pinyon Script) | szeryf Bodoni Moda, odręczne tylko „&” |
| Pieczęć | okrągła, nieregularny brzeg, cegła; pęka na pół | rozeta ze złotym otokiem, bordowa; unosi się w całości |
| Ornament | łuki sklepień | żyrandol ze świecami, kryształowa kropla |
| Poświata | jedna duża plama światła | wiele małych płomieni + odbicie w posadzce |
| Złoto | stonowane `#C9A15B` | jaśniejszy mosiądz `#D2AE62` |

---

# Burgund (rewizja po wzorze z TikToka)

> **Zastąpione przez „Burgund v2” (niżej).** Ten opis i zrzuty `zrzuty/burgund-*.png` bez `v2` w nazwie dotyczą
> pierwszej wersji makiety (commit `3045d9a`); `burgund.html` zawiera już wersję 2.

Plik: `burgund.html` — samodzielny (CSS/JS w pliku, Google Fonts, zdjęcia z Unsplash linkowane bezpośrednio — tylko
w makiecie; w wersji docelowej zdjęcia trafią do `public/img`). Wzór: cyfrowe zaproszenie „Burgundy Wedding Save the
Date” (Canva) — przeniesione cechy, własna kompozycja i treść.

**Co jest na ekranie:**
- **Koperta na cały ekran** (100svh): burgundowy len, klapka w kształcie V z **dwustronną, tłoczoną koronką** w tonie
  koperty (prawdziwe zdjęcie koronki zamienione filtrem SVG na same nici + odblask i cień, ząbkowany brzeg z pikotami),
  szwy skrzydełek z cieniem. Na klapce „Kochani / ANNA I TOMEK”, pod pieczęcią „OTWÓRZ ZAPROSZENIE”, niżej
  „LIST MIŁOSNY OD / NATALIA & PIOTR” (rozstrzelone wersaliki + duże odręczne „&” w starym złocie) i data.
- **Woskowa pieczęć w kości słoniowej**: SVG z mapą wysokości oświetloną filtrami `feDiffuseLighting`/`feSpecularLighting`,
  nieregularny brzeg rozlanego wosku (`feTurbulence` + `feDisplacementMap`), wypukły pierścień, wklęsły odcisk stempla,
  relief: kwiatek, gałązka laurowa i inicjały „N & P”; ciepłe cienie i drobna faktura wosku.
- **Strona**: start na papierze z suszonymi kwiatami (imiona, 18 · 08 · 2028, Sarah · Kuklice, powitanie gości) →
  Ceremonia (burgundowa karta na koronce) → **pas burgundu z odliczaniem** + odręczny podpis → Przyjęcie (świece na
  cegle — klimat sali) → **RSVP** (półprzezroczysta burgundowa karta na ciemnych różach; kafle „Z radością przyjdę” /
  „Niestety nie dam rady” dla Anny i Tomka, autobus, nocleg, uwagi, „WYŚLIJ”) → **karta w koronkowej ramce** (monogram,
  telefony) na burgundowym lnie → stopka na papierze.

**Animacja otwarcia (3,4 s):** nacisk na pieczęć 0–0,28 s → pieczęć pęka na dwie połówki i odpada 0,22–0,84 s →
koperta cofa się (widać świece w tle) 0,3–1,1 s → klapka z koronką otwiera się w 3D (rotateX, widać spód z koronką)
0,55–1,4 s → karta wysuwa się 1,35–2,3 s → koperta gaśnie, karta przybliża się na cały ekran 2,3–3,2 s → przenikanie
w stronę 2,7–3,4 s. Sekcje pojawiają się przy przewijaniu (fade-up 18 px). Przy `prefers-reduced-motion` — tylko
przenikanie (0,5 s), bez przesunięć.

**Czcionki (Google Fonts):**

| Rola | Czcionka | Gdzie |
|---|---|---|
| wersaliki / imiona | **Italiana** | NATALIA, PIOTR, SARAH, imiona gości w RSVP, 15:00 |
| szeryf tekstowy | **Cormorant Garamond** (400, 500, 600, italic) | tekst (min. 15–18 px), drobne rozstrzelone wersaliki, cyfry licznika (lining) |
| odręczna | **Great Vibes** | „Kochani”, „&”, nagłówki sekcji (Ceremonia, Przyjęcie, Potwierdźcie obecność…) |

Bez bezszeryfowej — niepotrzebna. Nie ma Marcellusa ani DM Sans.

**Paleta:**

| Token | Hex | Rola |
|---|---|---|
| wino (przewodni) | `#5E1520` | koperta, karty, pasy (mieszany z fakturą lnu/akwareli przez `soft-light`) |
| wino głębokie | `#3D0A12` | wnętrze koperty, przejścia |
| wino jasne | `#7A2430` / koronka ≈ `#782430` | koronka na klapce, obrysy |
| kość słoniowa | `#F3EBDD` | wosk (`#EDDFC6` po oświetleniu), karty, tekst na burgundzie |
| cień papieru | `#E2D3BB` | — |
| atrament | `#4A0E17` | tekst na kości słoniowej |
| stare złoto | `#C2A06A` | tylko „&” i monogram |

**Zdjęcia (Unsplash, hotlink `https://images.unsplash.com/<ID>?w=…&q=80&auto=format&fit=crop`):**

| ID | Do czego |
|---|---|
| `photo-1528459105426-b9548367069b` (burgundowy len) | faktura koperty, klapki, karty Ceremonii, tło sekcji z koronkową ramką |
| `photo-1627012898015-aa708e5c53ee` (biała koronka) | nici koronki na klapce (przefarbowane filtrem) i koronkowa ramka karty kontaktowej |
| `photo-1558568368-dc03d41f78df` (koronka) | tło sekcji Ceremonia |
| `photo-1629197520669-0210d6b270d9` (akwarelowy burgund) | pas z odliczaniem |
| `photo-1659166925474-1706ba9546e4` (papier) | karta w kopercie, karta kontaktowa, stopka |
| `photo-1619422305621-cd7f0763d5d0` (suszone kwiaty) | pierwszy ekran strony |
| `photo-1636599760635-1d5c023fbac1` (świece na cegle) | Przyjęcie, tło za kopertą, rozmyte tło na desktopie |
| `photo-1516565349308-c76fe36a115c` (ciemne róże) | tło RSVP |

Odrzucone po obejrzeniu: tłoczona faktura (za ciemna, „skórzana”), flat-laye papeterii (cudze zaproszenia z napisami),
koronka na różu (kolor spoza palety), pampasy i jasne kwiaty (powtarzałyby pierwszy ekran).

**Desktop:** wyśrodkowana „karta telefonu” (kolumna 440 px) na rozmytym, przyciemnionym zdjęciu świec na cegle.
Powód: całość (pełnoekranowa koperta, proporcje klapki i pieczęci, rytm sekcji) jest komponowana pod telefon —
tak goście ją otworzą z linku. Szeroka wersja wymagałaby osobnej kompozycji koperty; kolumna zachowuje jej proporcje,
a rozmyte świece dają klimat sali zamiast pustych pól.

**Parametry podglądu (tylko makieta):** `?demo=open` (otwiera automatycznie), `?freeze=<ms>` (zatrzymana klatka
animacji), `?demo=site` (od razu strona), `&static` (wszystkie sekcje widoczne bez przewijania), `?motion=full` /
`?motion=reduce` (wymusza pełną / ograniczoną animację niezależnie od ustawień systemu), `?demo=seal` (powiększona
pieczęć). **Uwaga:** jeśli w Windows wyłączone są „Efekty animacji”, przeglądarka zgłasza ograniczony ruch i zobaczysz
samo przenikanie — dopisz `?motion=full`, żeby obejrzeć pełną animację.

**Zrzuty** (`zrzuty/burgund-*.png`, 390 px; desktop 1440×900): `koperta`, `pieczec-zblizenie`, `koronka-zblizenie`,
`anim-1-pieczec` (0,45 s), `anim-2-klapka` (1,0 s), `anim-3-karta` (1,9 s), `anim-4-zblizenie` (2,6 s),
`anim-5-przenikanie` (3,05 s), `start`, `ceremonia`, `odliczanie`, `przyjecie`, `rsvp`, `kontakt`, `stopka`,
`reduced`, `desktop`, `desktop-strona`.

---

# Burgund v2 — pieczęć, animacja, desktop

> **Koperta: od Task 5 źródłem prawdy jest `src/envelope/` — pozioma na komputerze, kwadratowa na telefonie, bez imion
> i daty (decyzja pary).** Makieta `burgund.html` zostaje jako historia (ostatnio: koperta pionowa 0,76).

Plik: `burgund.html` (przebudowany w miejscu). Kierunek, teksty, paleta, czcionki (Italiana, Cormorant Garamond,
Great Vibes) i zdjęcia z Unsplash zostają jak w wersji 1; poniżej tylko to, co się zmieniło.

**Co się zmieniło**
- **Pieczęć** — zamiast SVG z filtrami świetlnymi: gotowe PNG z proceduralnego generatora (mapa wysokości →
  oświetlenie, liczone raz i zapisane). Wosk w kości słoniowej (`#EDE2CC`, ciepłe cienie `#B49C78`, satynowy
  połysk z drobnymi nierównościami, lekka perła), nieregularny brzeg z 8 wybrzuszeniami i 2 wylewami wypływającymi
  płynnie z głównej kałuży (grubość maleje wzdłuż wylewu — bez „drugiego dysku”), gruby zaokrąglony rant,
  wklęsłe pole stempla lekko poza środkiem i nierówny wał wokół niego. Relief: gałązka oliwna i „N & P” (bez wieńca
  laurowego), światło z lewej góry, odblaski, zacienienie wnęk (AO), ciasny cień kontaktowy i miękki cień rzucany.
  Do animacji — dwie połówki rozcięte po poszarpanej linii pęknięcia (z oświetlonym przełomem) i 4 okruchy.
- **Koronka na klapce** — wypalona do WebP (nici + tłoczenie + cień); w czasie animacji nie działa żaden filtr SVG.
- **Animacja otwarcia (3,3 s)** — nowa choreografia: pieczęć pęka i spada, klapka otwiera się w prawdziwym 3D
  (perspektywa 1200 px z oka widza, po 90° widać podszewkę z kremowego lnu), a kamera w tym czasie płynnie się
  cofa (koperta maleje do ×0,72–0,88 i zjeżdża), więc otwarta klapka i wysunięta karta są w całości w kadrze na
  każdym ekranie; karta z postrzępionym brzegiem wysuwa się z kieszeni, gdy klapka już leży, koperta spada, a karta płynnie (FLIP) staje się pierwszym ekranem strony — podmiana na
  prawdziwą stronę jest niewidoczna (różnica pikseli ≤ 1/255). Animowane są wyłącznie `transform` i `opacity`.
- **Desktop** — pozioma koperta 3:2 i strona na pełną szerokość (szczegóły niżej). **Telefon** — koperta pionowa
  jak przedmiot na tle rozmytych świec na cegle: 88 % szerokości ekranu, proporcje 0,76 (szer. : wys.), wyśrodkowana,
  z cieniem; na niskich ekranach (wysokość > 80 % ekranu) maleje według wysokości. Cała kompozycja jest w jednej
  jednostce — szerokości koperty `--ew` (JS ustawia ją na `#stage`): czcionki, pieczęć (30 % szerokości koperty),
  odstępy. Dzięki temu na każdym telefonie koperta wygląda tak samo, tylko w innej skali (dolne granice 9 px tylko
  dla drobnych wersalików). Pion pieczęć → „OTWÓRZ ZAPROSZENIE” → „LIST MIŁOSNY OD” → NATALIA / & / PIOTR → data
  liczony ze zmierzonych wysokości; „&” we własnym wierszu, nic na siebie nie nachodzi.
- **Telefon: proporcje 0,76 (zmiana na prośbę pary)** — koperta pionowa (telefon i tablet) szer. : wys. = 0,76 zamiast 0,70 / 0,72; np. 384×832 → 338×445 (było 338×483), 390×844 → 343×451.

**Pliki** (`design/assets/`):

| Plik | Co to |
|---|---|
| `seal.png` (800 × 800) | cała pieczęć — ≥ 3× największego rozmiaru na ekranie (255 px przy 1920 px); wzorzec bezstratny |
| `seal-shadow.png` | cień rzucany pieczęci (osobno, żeby mógł gasnąć przy nacisku) |
| `seal-left.png`, `seal-right.png` | połówki po pęknięciu (ta sama siatka co `seal.png`) |
| `seal.webp`, `seal-shadow.webp`, `seal-left.webp`, `seal-right.webp` | to samo w WebP (jakość 0,9, z przezroczystością, ~150 KB razem) — tych używa makieta |
| `seal-crumb-1…4.png` | okruchy wosku (64 / 52 / 44 / 36 px) |
| `seal-meta.json` | środek pola stempla (do ustawienia pieczęci na czubku klapki), punkty pęknięcia, ziarno |
| `flap-lace.webp`, `flap-lace-shadow.webp` | pasek koronki na brzegu klapki i jego cień (760 × 48 px CSS, 2×) |
| `src/seal-generator.html` | generator pieczęci (otwiera się też w przeglądarce: podgląd; `?compare` — tablica porównawcza ze zdjęciami wzorców) |
| `src/lace-generator.html` | generator paska koronki |
| `src/bake.mjs` | wypala wszystkie powyższe pliki (bez zależności, przez Chrome/Edge bez okna) |

**Jak odtworzyć pieczęć** (Node + Chrome lub Edge; inną przeglądarkę wskaż zmienną `CHROME`):

```bash
node design/assets/src/bake.mjs                    # N & P, ziarno 7, 800 px
node design/assets/src/bake.mjs "l=A&r=B&seed=3"   # inne inicjały / inny kształt wosku
```

Parametry generatora: `l`, `r` (litery), `amp` (znak między nimi), `seed` (kształt brzegu, wylewy, faktura,
pęknięcie), `size` (bok PNG). Po zmianie ziarna sprawdź `stampCenter` w `seal-meta.json` — makieta zakłada
`[0.5169, 0.4999]` (stała `SEAL.stamp` w `burgund.html`).

**Oś czasu animacji** (telefon / komputer, gdy się różnią):

| ms | Co się dzieje |
|---|---|
| 0–150 | nacisk na pieczęć (skala 0,96), cień pieczęci maleje; gaśnie „OTWÓRZ ZAPROSZENIE” (0–220) |
| 150–710 | pieczęć pęka: połówki rozchodzą się (−13° / +11°) i spadają z przyspieszeniem poza dół ekranu; 4 okruchy lecą łukiem |
| 250–750 | gasną napisy nadawcy (zanim przelecą nad nimi połówki); napisy na klapce 450–800 |
| 400–1200 | kamera cofa się: wszystkie warstwy koperty (i karta w kieszeni) maleją do k = 0,72–0,88 i zjeżdżają tak, by otwarta klapka i wysunięta karta zmieściły się w kadrze (blok wyśrodkowany, margines ≥ 15 px) |
| 450–1350 | klapka: `rotateX` 0→180°; od ~75° widać podszewkę; w 90° schodzi pod kartę; cieniowanie obu stron klapki, cień klapki na kopercie |
| 1350–1950 / 2050 | gdy klapka leży otwarta — karta wysuwa się z kieszeni (34 % / 42 % wysokości, przeciągnięcie ~3,5 % i osiadanie); czubek podszewki zostaje widoczny; warstwy: tył < karta < przód |
| 2000 / 2100 → | koperta spada w dół jak pod wpływem grawitacji; gaśnie dopiero, gdy odsłoni kartę |
| ~2410–3300 | FLIP: karta rośnie do pierwszego ekranu strony; tło przenika z burgundu w papier |
| 3300 | podmiana karty na prawdziwą stronę (identyczny obraz), fokus na imionach |

**Sprawdzanie nachodzenia napisów:** `node design/mockups/tools/overlap-check.mjs` (opcjonalnie adres strony jako
argument). Mierzy rzeczywisty atrament liter i zasięg wosku na zamkniętej kopercie oraz w 200/400/600 ms otwierania
na 12 telefonach (320 × 568 … 430 × 932, w tym 384 × 740 / 384 × 832 / 412 × 891), tablecie i 2 desktopach; wymaga
odstępu ≥ 8 px między każdą parą, ≥ 4 px od brzegów koperty, powitania wewnątrz klapki i reszty poza koronką.
Wypisuje tabelę, kod wyjścia 1 przy błędzie.

Przy `prefers-reduced-motion` — samo przenikanie (0,5 s). Podwójne kliknięcie nie uruchamia animacji drugi raz;
pieczęć to przycisk (Enter / spacja); „Pokaż kopertę jeszcze raz” w stopce wraca do koperty.

**Desktop (≥ 960 px)**
- Koperta pozioma 3:2, szerokość `min(900px, 70vw, 0,63·vh·1,5)` (na 1366 × 768 decyduje wysokość: 726 px),
  wyśrodkowana na rozmytym zdjęciu świec, z miękkim cieniem; imiona w jednej linii.
- Pierwszy ekran: imiona w jednej linii (`clamp(56px, min(6vw, 11vh), 112px)`), tło suszonych kwiatów na całą szerokość.
- Ceremonia i Przyjęcie obok siebie jako dwa zdjęciowe pasy (koronka | świece na cegle), karty do 460 px;
  pod nimi odliczanie w jednym rzędzie na pełną szerokość.
- RSVP — wyśrodkowana karta 640 px; Kontakt — koronkowa ramka 580 px, osoby w dwóch kolumnach.
- Typografia nagłówków przez `clamp()`. Tablet pionowo (600–959 px): koperta pionowa 0,76, karty do 560 px.

**Parametry podglądu:** jak w wersji 1 (`?demo=open`, `?demo=site`, `&static`, `?motion=full`, `?motion=reduce`,
`?demo=seal`) oraz `?freeze=<ms>` — zatrzymana klatka animacji w danej milisekundzie (np. `?motion=full&freeze=1250`).

**Zrzuty** (`zrzuty/burgund-v2-*.jpg`, JPEG ~80 %, razem ~1,9 MB):
- koperta: `koperta-telefony` (320 × 568, 360 × 740, 384 × 832, 412 × 915 obok siebie w skali 1:1), `koperta-768`,
  `koperta-1366`, `koperta-1920`; `pieczec-zblizenie` (3×);
- animacja: `anim-telefon-360x740` i `anim-telefon-412x915` (taśmy po 8 klatek 0–2800 ms), `anim-komputer`
  (6 klatek 0–2800 ms, 1366 × 768), `anim-telefon-klapka` (384 × 832, 1350 ms — otwarta klapka z podszewką),
  `anim-komputer-karta` (1600 ms — karta wysuwa się);
- strona na komputerze (1366 × 768): `komputer-start`, `komputer-program` (Ceremonia + Przyjęcie + odliczanie),
  `komputer-rsvp`, `komputer-kontakt` (ze stopką); cała strona na telefonie: `telefon-390-strona`;
- `zrzuty/burgund-pieczec-porownanie.jpg` — pieczęć obok zdjęć prawdziwych pieczęci (wzorce z Unsplash).
Inne klatki: `burgund.html?motion=full&freeze=<ms>`.
