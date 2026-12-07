# Graph Report - strona_weselna  (2026-12-07)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1683 nodes · 3231 edges · 124 communities (115 shown, 9 thin omitted)
- Extraction: 92% EXTRACTED · 8% INFERRED · 0% AMBIGUOUS · INFERRED: 246 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f83a9ba4`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- API panelu admina
- Makieta Burgund (HTML)
- Zależności i generator QR
- Apps Script: endpointy admina
- Generatory koronki i pieczęci
- Klient API i konfiguracja
- Formularz RSVP i teksty
- Eksport CSV i lista gości
- Strona: render i odliczanie
- Panel admina: start i widoki
- Deploy GitHub Actions
- Testy aplikacji gościa
- Aplikacja gościa: routing
- Apps Script: logika
- Panel: DOM i widok QR
- Koperta: budowa DOM
- Galeria zdjęć i typy API
- Koperta: montaż i animacja
- Koperta: geometria układu
- Koperta: FLIP i timeline
- Galeria: skalowanie zdjęć
- Mock API i testy klienta
- Narzędzie overlap-check
- Instrukcja i raport prac
- Specyfikacja panelu admina
- Overlap-check makiet
- Zrzuty: telefon v2 i pieczęć
- Panel: montaż i sesja
- Konfiguracja TypeScript
- Testy Apps Script i limitów
- Skrypt bake zasobów
- Raport panelu i teksty
- Zaplecze Apps Script (README)
- Atrapy arkusza w testach
- Plan i architektura strony
- Storyboard animacji v2
- Filmstrip animacji v2 (telefon)
- Zrzut: start burgund 360
- Zrzut: start v2 komputer
- Założenia wyglądu i zakresu
- Przepływ gościa i koperta
- Formularz gościa: sloty osób
- Dopasowanie powitania (fit)
- Testy formularza RSVP
- Zrzut: RSVP 360 dół
- Zrzut: burgund reduced motion
- Zrzut: animacja v2 360x740
- Zrzut: program v2 komputer
- Zrzut: RSVP v2 komputer
- Zrzut: koperta v2 1920
- Zrzut: koperta v2 768
- Zrzut: koperta v2 telefony
- Zrzut: wieczorny 2 reduced
- Testy koperty i stan seen
- Lewa połówka pieczęci
- Zrzut: koperta burgund 360
- Zrzut: animacja przenikanie
- Zrzut: sekcja Ceremonia
- Zrzut: koperta desktop
- Zrzut: sekcja Kontakt
- Zrzut: koperta burgund
- Porównanie pieczęci
- Zrzut: sekcja Przyjęcie
- Zrzut: RSVP burgund
- Zrzut: kontakt v2 komputer
- Zrzut: koperta v2 1366
- Zrzut: wieczorny 1 ceremonia
- Zrzut: wieczorny 1 klapka
- Zrzut: wieczorny 1 pieczęć
- Zrzut: wieczorny 1 reduced
- Zrzut: wieczorny 2 karta
- Zrzut: wieczorny 2 po
- QR, raport i bezpieczeństwo
- Zrzut: RSVP burgund 360
- Zrzut: animacja klapka
- Zrzut: strona desktop
- Zrzut: odliczanie burgund
- Zrzut: zbliżenie pieczęci
- Zrzut: start burgund
- Zrzut: animacja v2 karta
- Zrzut: wieczorny 1 po
- Zrzut: wieczorny 1 przed
- Zrzut: wieczorny 2 ceremonia
- Zrzut: wieczorny 2 przed
- Tła róż i akwareli
- Okna modalne panelu
- Choreografia timeline
- Prawa połówka pieczęci
- Zrzut: animacja pieczęć
- Zrzut: animacja zbliżenie
- Zrzut: stopka burgund
- Zrzut: pieczęć v2 zbliżenie
- Zrzut: wieczorny 1 karta
- Zrzut: wieczorny 2 klapka
- Linki zaproszeń
- Wejścia i robots.txt
- Pieczęć lakowa N&P
- Zrzut: animacja karta
- Zrzut: koronka zbliżenie
- Zrzut: animacja v2 klapka
- Świece na cegle 1920
- Świece na cegle 828
- Koronka klapy
- Cień pieczęci (png)
- Cień pieczęci (webp)
- Tekstura gipsówki
- Tekstura koronki
- Tekstura lnu
- Tekstura papieru
- Odtwarzacz timeline
- Cień koronki klapy
- Okruchy pieczęci 1
- Okruchy pieczęci 2
- Okruchy pieczęci 3
- Okruchy pieczęci 4
- Koronka ceremonii
- showModal w teście
- flap-lace-shadow.webp (blurred lace shadow strip)
- seal-crumb-1.png (wax seal crumb fragment)
- seal-crumb-2.png (wax seal crumb fragment asset)
- Seal crumb 3 (wax seal fragment sprite)
- seal-crumb-4.png (wax seal crumb fragment)
- ceremony-lace-1920.webp - white floral lace fabric texture (1920px photo)

## God Nodes (most connected - your core abstractions)
1. `mountAdmin()` - 46 edges
2. `vitest` - 42 edges
3. `h()` - 41 edges
4. `mountEnvelope()` - 32 edges
5. `renderPage()` - 29 edges
6. `AdminInvitation` - 26 edges
7. `mountGallery()` - 26 edges
8. `seal-generator.html — Generator pieczęci woskowej (kość słoniowa)` - 23 edges
9. `renderReport()` - 22 edges
10. `startApp()` - 22 edges

## Surprising Connections (you probably didn't know these)
- `Sekcja Przyjęcie — od 17:00, Sarah, kolacja przy świecach w ceglanych piwnicach, Kuklice pod Wrocławiem` --semantically_similar_to--> `bg-candles-900 — rozmyte zdjęcie pięciu wysokich świec przed ceglaną ścianą (tło 900 px)`  [INFERRED] [semantically similar]
  design/mockups/zrzuty/burgund-v2-telefon-390-strona.jpg → public/img/envelope/bg-candles-900.webp
- `bg-candles-1400 — mocno rozmyte zdjęcie świec na tle ceglanej ściany (tło 1400 px)` --semantically_similar_to--> `Sekcja Przyjęcie — od 17:00, Sarah, kolacja przy świecach w ceglanych piwnicach, Kuklice pod Wrocławiem`  [INFERRED] [semantically similar]
  public/img/envelope/bg-candles-1400.webp → design/mockups/zrzuty/burgund-v2-telefon-390-strona.jpg
- `Zabezpieczenie CSV apostrofem przed formułami` --semantically_similar_to--> `Ochrona przed wstrzyknięciem formuł do arkusza`  [INFERRED] [semantically similar]
  docs/INSTRUKCJA.md → apps-script/README.md
- `index.html — wejście strony gości „Natalia & Piotr — 18.08.2028”` --semantically_similar_to--> `admin/index.html — wejście panelu „Panel — Natalia & Piotr”`  [INFERRED] [semantically similar]
  index.html → admin/index.html
- `Wejścia na stronę (/, /?z=KOD, /?g=KOD, /admin/)` --conceptually_related_to--> `Task 3: tryb wejścia z URL (parseEntry, normalizeCode)`  [INFERRED]
  README.md → docs/superpowers/plans/2026-12-06-strona-slubna.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Uwierzytelnianie panelu administratora** — apps_script_readme_wesele_menu, apps_script_readme_admin_password_properties, apps_script_readme_admin_session, apps_script_readme_password_rules, docs_instrukcja_admin_panel [EXTRACTED 1.00]
- **Kompozycja klatki 3: karta wysuwająca się z burgundowej koperty z koronkową klapką na tle sali ze świecami** — design_mockups_zrzuty_burgund_anim_3_karta_karta_zaproszenia, design_mockups_zrzuty_burgund_anim_3_karta_burgundowa_koperta, design_mockups_zrzuty_burgund_anim_3_karta_koronkowa_klapka, design_mockups_zrzuty_burgund_anim_3_karta_tlo_sala_swiece [EXTRACTED 1.00]
- **Karta kontaktowa: monogram, koronkowa ramka i telefony pary młodej** — design_mockups_zrzuty_burgund_kontakt_monogram_n_p, design_mockups_zrzuty_burgund_kontakt_ramka_koronkowa, design_mockups_zrzuty_burgund_kontakt_kontakt_natalia, design_mockups_zrzuty_burgund_kontakt_kontakt_piotr [EXTRACTED 1.00]
- **Kompozycja intro koperty burgund v2 (pieczęć, klapka z koronką, nagłówek, CTA)** — design_mockups_zrzuty_burgund_v2_pieczec_zblizenie_pieczec_lakowa_n_p, design_mockups_zrzuty_burgund_v2_pieczec_zblizenie_koperta_burgund, design_mockups_zrzuty_burgund_v2_pieczec_zblizenie_koronkowa_klapka, design_mockups_zrzuty_burgund_v2_pieczec_zblizenie_naglowek_anna_i_tomek, design_mockups_zrzuty_burgund_v2_pieczec_zblizenie_cta_otworz_zaproszenie [EXTRACTED 1.00]
- **Wax seal design elements (wax, monogram, olive branch)** — design_assets_seal_left_cream_wax_texture, design_assets_seal_left_embossed_monogram, design_assets_seal_left_olive_branch_motif [EXTRACTED 1.00]
- **Przebieg otwarcia koperty Burgund v2 (open → layout → choreography → finish → reveal)** — design_mockups_burgund_open, design_mockups_burgund_layout, design_mockups_burgund_choreography, design_mockups_burgund_bezier, design_mockups_burgund_finish, design_mockups_burgund_reveal [EXTRACTED 1.00]
- **Kierunki makiet zaproszenia (Sklepienie, Żyrandol, Burgund v1, Burgund v2)** — design_mockups_readme_odslona_1_sklepienie, design_mockups_readme_odslona_2_zyrandol, design_mockups_readme_burgund_v1, design_mockups_readme_burgund_v2 [EXTRACTED 1.00]
- **Kompozycja ekranu koperty (burgund, 360 px)** — design_mockups_zrzuty_burgund_360_koperta_koronkowa_klapa, design_mockups_zrzuty_burgund_360_koperta_pieczec_lakowa_n_p, design_mockups_zrzuty_burgund_360_koperta_powitanie_kochani_anna_i_tomek, design_mockups_zrzuty_burgund_360_koperta_otworz_zaproszenie, design_mockups_zrzuty_burgund_360_koperta_list_milosny_natalia_piotr, design_mockups_zrzuty_burgund_360_koperta_data_18_08_2028 [EXTRACTED 1.00]
- **Pola dolnej części formularza RSVP (dojazd, nocleg, uwagi, wysyłka)** — design_mockups_zrzuty_burgund_360_rsvp_2_pytanie_dojazd, design_mockups_zrzuty_burgund_360_rsvp_2_pytanie_nocleg, design_mockups_zrzuty_burgund_360_rsvp_2_pole_uwagi, design_mockups_zrzuty_burgund_360_rsvp_2_przycisk_wyslij [EXTRACTED 1.00]
- **Pola formularza RSVP (obecność per gość, autobus, nocleg)** — design_mockups_zrzuty_burgund_360_rsvp_odpowiedz_per_gosc, design_mockups_zrzuty_burgund_360_rsvp_autobus_z_wroclawia, design_mockups_zrzuty_burgund_360_rsvp_potrzebujecie_noclegu [EXTRACTED 1.00]
- **Kompozycja ekranu startowego zaproszenia (burgund 360)** — design_mockups_zrzuty_burgund_360_start_natalia_piotr, design_mockups_zrzuty_burgund_360_start_data_18_08_2028, design_mockups_zrzuty_burgund_360_start_sarah_kuklice, design_mockups_zrzuty_burgund_360_start_spersonalizowane_powitanie, design_mockups_zrzuty_burgund_360_start_wskaznik_przewin [EXTRACTED 1.00]
- **Kompozycja koperty burgund w klatce pękania pieczęci** — design_mockups_zrzuty_burgund_anim_1_pieczec_koronkowa_klapa, design_mockups_zrzuty_burgund_anim_1_pieczec_pekajaca_pieczec, design_mockups_zrzuty_burgund_anim_1_pieczec_spersonalizowane_powitanie, design_mockups_zrzuty_burgund_anim_1_pieczec_naglowek_list_milosny [EXTRACTED 1.00]
- **Kompozycja hero zaproszenia (burgund)** — design_mockups_zrzuty_burgund_anim_5_przenikanie_hero_zaproszenia, design_mockups_zrzuty_burgund_anim_5_przenikanie_spersonalizowane_powitanie, design_mockups_zrzuty_burgund_anim_5_przenikanie_data_i_miejsce, design_mockups_zrzuty_burgund_anim_5_przenikanie_tlo_gipsowka, design_mockups_zrzuty_burgund_anim_5_przenikanie_wskaznik_przewin [EXTRACTED 1.00]
- **Kompozycja intro koperty (wariant burgund, desktop)** — design_mockups_zrzuty_burgund_desktop_burgundy_envelope, design_mockups_zrzuty_burgund_desktop_lace_flap, design_mockups_zrzuty_burgund_desktop_wax_seal_np, design_mockups_zrzuty_burgund_desktop_cta_otworz_zaproszenie, design_mockups_zrzuty_burgund_desktop_couple_names_date [EXTRACTED 1.00]
- **Warianty naszej pieczęci N&P (burgundowy len, kremowy papier, pęknięte połówki)** — design_mockups_zrzuty_burgund_pieczec_porownanie_pieczec_n_p_seal_png, design_mockups_zrzuty_burgund_pieczec_porownanie_burgundowe_lno, design_mockups_zrzuty_burgund_pieczec_porownanie_kremowy_papier, design_mockups_zrzuty_burgund_pieczec_porownanie_polowki_po_peknieciu [EXTRACTED 1.00]
- **Wzorce realizmu pieczęci lakowej (zdjęcia referencyjne)** — design_mockups_zrzuty_burgund_pieczec_porownanie_wzorzec_photo_1632164230792, design_mockups_zrzuty_burgund_pieczec_porownanie_wzorzec_photo_1646568779400, design_mockups_zrzuty_burgund_pieczec_porownanie_wzorzec_photo_1646568779497 [EXTRACTED 1.00]
- **Kompozycja intra z kopertą (burgund): pieczęć, koronkowa klapka, koperta, napisy** — design_mockups_zrzuty_burgund_pieczec_zblizenie_wax_seal_np, design_mockups_zrzuty_burgund_pieczec_zblizenie_lace_flap, design_mockups_zrzuty_burgund_pieczec_zblizenie_burgund_envelope, design_mockups_zrzuty_burgund_pieczec_zblizenie_otworz_zaproszenie_text, design_mockups_zrzuty_burgund_pieczec_zblizenie_list_milosny_text [EXTRACTED 1.00]
- **Kluczowe informacje zaproszenia w hero (para, data, miejsce, powitanie)** — design_mockups_zrzuty_burgund_reduced_couple_names, design_mockups_zrzuty_burgund_reduced_wedding_date, design_mockups_zrzuty_burgund_reduced_venue, design_mockups_zrzuty_burgund_reduced_personalized_greeting [EXTRACTED 1.00]
- **RSVP form questions: attendance per guest, bus from Wrocław, accommodation** — design_mockups_zrzuty_burgund_rsvp_per_guest_attendance, design_mockups_zrzuty_burgund_rsvp_bus_question, design_mockups_zrzuty_burgund_rsvp_accommodation_question [EXTRACTED 1.00]
- **Elementy układu ekranu startowego (wariant burgund)** — design_mockups_zrzuty_burgund_start_ekran_startowy_hero, design_mockups_zrzuty_burgund_start_data_i_miejsce, design_mockups_zrzuty_burgund_start_personalizowane_powitanie, design_mockups_zrzuty_burgund_start_wskaznik_przewin, design_mockups_zrzuty_burgund_start_tlo_suszone_kwiaty [EXTRACTED 1.00]
- **Os czasu odslaniania zaproszenia: pekniecie pieczeci -> otwarcie klapy -> wysuniecie karty -> karta na pelnym ekranie** — design_mockups_zrzuty_burgund_v2_anim_komputer_seal_break_phase, design_mockups_zrzuty_burgund_v2_anim_komputer_flap_open_phase, design_mockups_zrzuty_burgund_v2_anim_komputer_card_slide_phase, design_mockups_zrzuty_burgund_v2_anim_komputer_invitation_card [EXTRACTED 1.00]
- **Animacja otwarcia koperty: pieczęć pęka, klapa się otwiera, karta wysuwa się** — design_mockups_zrzuty_burgund_v2_anim_telefon_360x740_sekwencja_otwierania, design_mockups_zrzuty_burgund_v2_anim_telefon_360x740_pieczec_lakowa_n_p, design_mockups_zrzuty_burgund_v2_anim_telefon_360x740_burgundowa_koperta, design_mockups_zrzuty_burgund_v2_anim_telefon_360x740_karta_zaproszenia, design_mockups_zrzuty_burgund_v2_anim_telefon_360x740_front_koperty_personalizacja [EXTRACTED 1.00]
- **Sekwencja animacji otwierania koperty 0-2800 ms (burgund v2, telefon)** — design_mockups_zrzuty_burgund_v2_anim_telefon_412x915_koperta_zamknieta, design_mockups_zrzuty_burgund_v2_anim_telefon_412x915_wygaszenie_podpowiedzi, design_mockups_zrzuty_burgund_v2_anim_telefon_412x915_pekniecie_pieczeci, design_mockups_zrzuty_burgund_v2_anim_telefon_412x915_otwarcie_klapy, design_mockups_zrzuty_burgund_v2_anim_telefon_412x915_wysuniecie_karty, design_mockups_zrzuty_burgund_v2_anim_telefon_412x915_karta_zaproszenia [EXTRACTED 1.00]
- **Pola formularza RSVP (Burgund v2): obecność per gość, autobus, nocleg, uwagi** — design_mockups_zrzuty_burgund_v2_komputer_rsvp_odpowiedz_per_gosc, design_mockups_zrzuty_burgund_v2_komputer_rsvp_pytanie_autobus_z_wroclawia, design_mockups_zrzuty_burgund_v2_komputer_rsvp_pytanie_nocleg, design_mockups_zrzuty_burgund_v2_komputer_rsvp_pole_uwagi, design_mockups_zrzuty_burgund_v2_komputer_rsvp_przycisk_wyslij [EXTRACTED 1.00]
- **Kluczowe informacje zaproszenia na ekranie startowym** — design_mockups_zrzuty_burgund_v2_komputer_start_imiona_natalia_piotr, design_mockups_zrzuty_burgund_v2_komputer_start_data_18_08_2028, design_mockups_zrzuty_burgund_v2_komputer_start_miejsce_sarah_kuklice, design_mockups_zrzuty_burgund_v2_komputer_start_spersonalizowane_powitanie [EXTRACTED 1.00]
- **Kompozycja zamkniętej koperty (klapa z koronką, pieczęć, teksty zaproszenia)** — design_mockups_zrzuty_burgund_v2_koperta_1366_koperta_burgund, design_mockups_zrzuty_burgund_v2_koperta_1366_koronkowa_klapa, design_mockups_zrzuty_burgund_v2_koperta_1366_pieczec_woskowa_n_p, design_mockups_zrzuty_burgund_v2_koperta_1366_powitanie_goscia, design_mockups_zrzuty_burgund_v2_koperta_1366_cta_otworz_zaproszenie, design_mockups_zrzuty_burgund_v2_koperta_1366_list_milosny_natalia_piotr [EXTRACTED 1.00]
- **Kompozycja zamknietej koperty (intro zaproszenia)** — design_mockups_zrzuty_burgund_v2_koperta_1920_closed_envelope, design_mockups_zrzuty_burgund_v2_koperta_1920_wax_seal, design_mockups_zrzuty_burgund_v2_koperta_1920_lace_flap, design_mockups_zrzuty_burgund_v2_koperta_1920_personal_greeting, design_mockups_zrzuty_burgund_v2_koperta_1920_cta_otworz, design_mockups_zrzuty_burgund_v2_koperta_1920_couple_names [EXTRACTED 1.00]
- **Kompozycja zamknietej koperty-zaproszenia (burgund v2)** — design_mockups_zrzuty_burgund_v2_koperta_telefony_koperta_burgundowa, design_mockups_zrzuty_burgund_v2_koperta_telefony_pieczec_woskowa_np, design_mockups_zrzuty_burgund_v2_koperta_telefony_koronkowa_klapa, design_mockups_zrzuty_burgund_v2_koperta_telefony_personalizowane_powitanie, design_mockups_zrzuty_burgund_v2_koperta_telefony_otworz_zaproszenie, design_mockups_zrzuty_burgund_v2_koperta_telefony_natalia_i_piotr [EXTRACTED 1.00]
- **Ekran intro zaproszenia: koperta, karta z powitaniem i CTA otwarcia** — design_mockups_zrzuty_wieczorny_1_karta_otwarta_koperta, design_mockups_zrzuty_wieczorny_1_karta_karta_zaproszenia, design_mockups_zrzuty_wieczorny_1_karta_spersonalizowane_powitanie, design_mockups_zrzuty_wieczorny_1_karta_przycisk_otworz_zaproszenie [EXTRACTED 1.00]
- **Ekran intro z koperta (wariant wieczorny, krok klapki)** — design_mockups_zrzuty_wieczorny_1_klapka_koperta_otwarta_klapka, design_mockups_zrzuty_wieczorny_1_klapka_powitanie_kochani_anna_i_tomek, design_mockups_zrzuty_wieczorny_1_klapka_przycisk_otworz_zaproszenie, design_mockups_zrzuty_wieczorny_1_klapka_tlo_poswiata_radialna [EXTRACTED 1.00]
- **Ekran intro koperty (krok 1, wariant wieczorny)** — design_mockups_zrzuty_wieczorny_1_pieczec_naglowek_przyszedl_do_was_list, design_mockups_zrzuty_wieczorny_1_pieczec_koperta, design_mockups_zrzuty_wieczorny_1_pieczec_pieczec_woskowa, design_mockups_zrzuty_wieczorny_1_pieczec_przycisk_otworz_zaproszenie [EXTRACTED 1.00]
- **Kompozycja intro z koperta (wariant wieczorny)** — design_mockups_zrzuty_wieczorny_1_po_naglowek_przyszedl_list, design_mockups_zrzuty_wieczorny_1_po_koperta, design_mockups_zrzuty_wieczorny_1_po_pieczec_lakowa, design_mockups_zrzuty_wieczorny_1_po_powitanie_personalizowane, design_mockups_zrzuty_wieczorny_1_po_przycisk_otworz_zaproszenie, design_mockups_zrzuty_wieczorny_1_po_tlo_wieczorne [EXTRACTED 1.00]
- **Treść zaproszenia w hero: para, data, miejsce** — design_mockups_zrzuty_wieczorny_1_po_reduced_natalia_piotr, design_mockups_zrzuty_wieczorny_1_po_reduced_data_18_08_2028, design_mockups_zrzuty_wieczorny_1_po_reduced_sarah_kuklice, design_mockups_zrzuty_wieczorny_1_po_reduced_hero_arch_frame [EXTRACTED 1.00]
- **Intro koperty - stan przed otwarciem (wariant wieczorny)** — design_mockups_zrzuty_wieczorny_1_przed_przyszedl_do_was_list, design_mockups_zrzuty_wieczorny_1_przed_koperta, design_mockups_zrzuty_wieczorny_1_przed_pieczec_lakowa, design_mockups_zrzuty_wieczorny_1_przed_kochani_anna_i_tomek, design_mockups_zrzuty_wieczorny_1_przed_otworz_zaproszenie [EXTRACTED 1.00]
- **Treść spersonalizowanej karty zaproszenia (powitanie, para, data)** — design_mockups_zrzuty_wieczorny_2_karta_karta_zaproszenia, design_mockups_zrzuty_wieczorny_2_karta_powitanie_kochani_anna_i_tomek, design_mockups_zrzuty_wieczorny_2_karta_natalia_i_piotr, design_mockups_zrzuty_wieczorny_2_karta_data_18_08_2028 [EXTRACTED 1.00]
- **Kompozycja hero wariantu wieczornego (żyrandol, imiona, data, miejsce, odliczanie)** — design_mockups_zrzuty_wieczorny_2_po_chandelier_illustration, design_mockups_zrzuty_wieczorny_2_po_couple_names, design_mockups_zrzuty_wieczorny_2_po_wedding_date, design_mockups_zrzuty_wieczorny_2_po_venue, design_mockups_zrzuty_wieczorny_2_po_countdown [EXTRACTED 1.00]
- **Kompozycja hero: żyrandol, imiona, data, miejsce, odliczanie** — design_mockups_zrzuty_wieczorny_2_po_reduced_zyrandol_ze_swiecami, design_mockups_zrzuty_wieczorny_2_po_reduced_natalia_piotr, design_mockups_zrzuty_wieczorny_2_po_reduced_data_18_08_2028, design_mockups_zrzuty_wieczorny_2_po_reduced_sarah_kuklice, design_mockups_zrzuty_wieczorny_2_po_reduced_odliczanie [EXTRACTED 1.00]
- **Intro z zamknieta koperta (wariant wieczorny 2, stan przed)** — design_mockups_zrzuty_wieczorny_2_przed_koperta, design_mockups_zrzuty_wieczorny_2_przed_pieczec_lakowa_n_p, design_mockups_zrzuty_wieczorny_2_przed_adresat, design_mockups_zrzuty_wieczorny_2_przed_naglowek, design_mockups_zrzuty_wieczorny_2_przed_przycisk_otworz_zaproszenie [EXTRACTED 1.00]
- **Pary ustawień strona ↔ Apps Script (muszą być zgodne)** — docs_instrukcja_siteurl, apps_script_readme_site_url, docs_instrukcja_rsvpdeadline, apps_script_readme_rsvp_deadline, docs_instrukcja_apiurl, apps_script_readme_web_app_deployment [EXTRACTED 1.00]
- **Przepływ galerii zdjęć gości (Dysk + zakładka Zdjęcia)** — apps_script_readme_photos_folder_id, apps_script_readme_zdjecia_sheet, apps_script_readme_photo_list_cache, apps_script_readme_upload_id_idempotency, apps_script_readme_guest_photo_delete, apps_script_readme_drive_reconcile, apps_script_readme_event_code [EXTRACTED 1.00]
- **Kolejność realizacji panelu: Task 12 → 13 → 14 → 11** — docs_superpowers_plans_2026_12_06_strona_slubna_task12_zaplecze_panelu, docs_superpowers_plans_2026_12_06_strona_slubna_task13_panel_front, docs_superpowers_plans_2026_12_06_strona_slubna_task14_panel_qr_raport, docs_superpowers_plans_2026_12_06_strona_slubna_task11_wdrozenie [EXTRACTED 1.00]
- **Zestaw wypalonych zasobów pieczęci (outs + seal-meta.json)** — design_assets_src_seal_generator_seal_png, design_assets_src_seal_generator_seal_shadow_png, design_assets_src_seal_generator_seal_left_png, design_assets_src_seal_generator_seal_right_png, design_assets_src_seal_generator_seal_crumbs, design_assets_src_seal_generator_seal_meta_json [EXTRACTED 1.00]
- **Potok generowania pieczęci: obrys → odcisk stempla → relief → mapa wysokości → oświetlenie → pęknięcie** — design_assets_src_seal_generator_rmain, design_assets_src_seal_generator_rfull, design_assets_src_seal_generator_edt, design_assets_src_seal_generator_stamp_impression, design_assets_src_seal_generator_relief, design_assets_src_seal_generator_height_map, design_assets_src_seal_generator_lighting, design_assets_src_seal_generator_crack [EXTRACTED 1.00]
- **Sekcje strony w wariancie burgund (karta Ceremonia na koronce + odliczanie)** — design_mockups_zrzuty_burgund_desktop_strona_ceremonia_karta, design_mockups_zrzuty_burgund_desktop_strona_odliczanie, design_mockups_zrzuty_burgund_desktop_strona_tlo_koronka, design_mockups_zrzuty_burgund_desktop_strona_paleta_burgund [INFERRED 0.75]
- **Informacje o dniu ślubu: odliczanie, ceremonia, przyjęcie** — design_mockups_zrzuty_wieczorny_1_ceremonia_odliczanie, design_mockups_zrzuty_wieczorny_1_ceremonia_sekcja_ceremonia, design_mockups_zrzuty_wieczorny_1_ceremonia_przyjecie_sarah_kuklice [INFERRED 0.75]
- **Przepływ informacji dla gościa: odliczanie → ceremonia → dojazd → przyjęcie** — design_mockups_zrzuty_wieczorny_2_ceremonia_licznik_odliczania, design_mockups_zrzuty_wieczorny_2_ceremonia_sekcja_ceremonia, design_mockups_zrzuty_wieczorny_2_ceremonia_przycisk_jak_dojechac, design_mockups_zrzuty_wieczorny_2_ceremonia_przyjecie_sarah_kuklice [INFERRED 0.75]
- **Tła i tekstury sceny koperty (świece przy cegle w dwóch rozdzielczościach, burgundowy len)** — public_img_envelope_bg_candles_1400_image, public_img_envelope_bg_candles_900_image, public_img_envelope_linen_720_image [INFERRED 0.75]
- **Bezpieczeństwo dostępu do panelu: hasło, token, odzyskanie, publiczny Web App** — docs_superpowers_plans_2026_12_06_strona_slubna_token_sesji_admin, docs_superpowers_specs_2026_12_06_panel_administratora_design_podejscie_haslo_apps_script, docs_superpowers_specs_2026_12_06_panel_administratora_design_odzyskanie_dostepu, docs_superpowers_specs_2026_12_06_panel_administratora_design_web_app_anonimowy [INFERRED 0.85]
- **Krok 2 animacji otwierania koperty: klapka odchylona, karta zaproszenia zaczyna sie wysuwac** — design_mockups_zrzuty_burgund_anim_2_klapka_burgundowa_koperta, design_mockups_zrzuty_burgund_anim_2_klapka_otwarta_klapka_koronkowa, design_mockups_zrzuty_burgund_anim_2_klapka_karta_zaproszenia [INFERRED 0.85]
- **Burgund v2 visual language: linen, lace frame, monogram on cream paper** — design_mockups_zrzuty_burgund_v2_komputer_kontakt_burgundy_linen_background, design_mockups_zrzuty_burgund_v2_komputer_kontakt_lace_frame, design_mockups_zrzuty_burgund_v2_komputer_kontakt_np_monogram, design_mockups_zrzuty_burgund_v2_komputer_kontakt_kontakt_card [INFERRED 0.85]
- **Sekwencja otwierania koperty (telefon, burgund v2): klapka -> koperta -> karta** — design_mockups_zrzuty_burgund_v2_anim_telefon_klapka_otwarta_klapka_z_koronka, design_mockups_zrzuty_burgund_v2_anim_telefon_klapka_koperta_burgundowa_len, design_mockups_zrzuty_burgund_v2_anim_telefon_klapka_karta_zaproszenia_wysuwanie [INFERRED 0.85]
- **Potok pieczęci v2: generator → wypalone pliki → geometria w makiecie** — design_mockups_readme_bake_mjs, design_mockups_readme_pliki_pieczeci, design_mockups_readme_pieczec_v2, design_mockups_burgund_seal [INFERRED 0.85]
- **Kadr 4 animacji otwarcia koperty (burgund) - zbliżenie karty** — design_mockups_zrzuty_burgund_anim_4_zblizenie_karta_zaproszenia, design_mockups_zrzuty_burgund_anim_4_zblizenie_koperta_burgund, design_mockups_zrzuty_burgund_anim_4_zblizenie_tlo_swiece, design_mockups_zrzuty_burgund_anim_4_zblizenie_efekt_zblizenia_karty [INFERRED 0.85]
- **Styl wizualny wariantu burgund** — design_mockups_zrzuty_burgund_ceremonia_paleta_burgund, design_mockups_zrzuty_burgund_ceremonia_tlo_koronka, design_mockups_zrzuty_burgund_ceremonia_typografia_kaligraficzna [INFERRED 0.85]
- **Kompozycja zamknietej koperty: klapa z koronka, pieczec, CTA otwarcia** — design_mockups_zrzuty_burgund_koperta_koronkowa_klapa, design_mockups_zrzuty_burgund_koperta_pieczec_lakowa_np, design_mockups_zrzuty_burgund_koperta_otworz_zaproszenie, design_mockups_zrzuty_burgund_koperta_powitanie_goscia [INFERRED 0.85]
- **Kompozycja zamkniętej koperty: burgundowe tło, koronkowa klapa i pieczęć lakowa** — design_mockups_zrzuty_burgund_koronka_zblizenie_burgundowe_tlo, design_mockups_zrzuty_burgund_koronka_zblizenie_koronkowa_krawedz_klapy, design_mockups_zrzuty_burgund_koronka_zblizenie_pieczec_lakowa [INFERRED 0.85]
- **Kompozycja intro: koperta, koronkowa klapka i wysuwana karta na tle bokeh** — design_mockups_zrzuty_burgund_v2_anim_komputer_karta_koperta_burgund, design_mockups_zrzuty_burgund_v2_anim_komputer_karta_koronkowa_klapka, design_mockups_zrzuty_burgund_v2_anim_komputer_karta_karta_zaproszenia, design_mockups_zrzuty_burgund_v2_anim_komputer_karta_tlo_bokeh [INFERRED 0.85]
- **Sekcja Program: ceremonia + przyjecie + odliczanie** — design_mockups_zrzuty_burgund_v2_komputer_program_karta_ceremonia, design_mockups_zrzuty_burgund_v2_komputer_program_karta_przyjecie, design_mockups_zrzuty_burgund_v2_komputer_program_odliczanie [INFERRED 0.85]
- **Intro z zamkniętą kopertą: klapa z koronką, pieczęć lakowa i CTA otwarcia** — design_mockups_zrzuty_burgund_v2_koperta_768_koperta_burgund, design_mockups_zrzuty_burgund_v2_koperta_768_koronka_klapy, design_mockups_zrzuty_burgund_v2_koperta_768_pieczec_lakowa, design_mockups_zrzuty_burgund_v2_koperta_768_cta_otworz_zaproszenie [INFERRED 0.85]
- **Scena wieczorna intro: tło, światła, koperta z kartą** — design_mockups_zrzuty_wieczorny_2_karta_ciemne_tlo_z_poswiata, design_mockups_zrzuty_wieczorny_2_karta_girlanda_swiatel_bokeh, design_mockups_zrzuty_wieczorny_2_karta_otwarta_koperta, design_mockups_zrzuty_wieczorny_2_karta_karta_zaproszenia [INFERRED 0.85]
- **Etap otwarcia klapki w intro z koperta (wariant wieczorny)** — design_mockups_zrzuty_wieczorny_2_klapka_open_flap, design_mockups_zrzuty_wieczorny_2_klapka_envelope_body, design_mockups_zrzuty_wieczorny_2_klapka_invitation_card [INFERRED 0.85]
- **Wypalone zasoby intro koperty: koronka klapki + pieczęć na burgundowym lnie** — design_assets_src_lace_generator_flap_lace_webp, design_assets_src_lace_generator_flap_lace_shadow_webp, design_assets_src_seal_generator_seal_png, design_assets_src_seal_generator_seal_left_png, design_assets_src_seal_generator_seal_right_png, design_assets_src_seal_generator_wine_linen_background [INFERRED 0.85]
- **Personalizacja zaproszenia imionami gości (adres na kopercie, powitanie w hero, RSVP per osoba)** — design_mockups_zrzuty_wieczorny_2_pieczec_koperta, design_mockups_zrzuty_burgund_v2_telefon_390_strona_spersonalizowane_powitanie, design_mockups_zrzuty_burgund_v2_telefon_390_strona_rsvp [INFERRED 0.85]
- **Responsive background images (1920 desktop / 828 mobile pairs)** — public_img_paper_1920, public_img_paper_828, public_img_reception_hall_1920, public_img_reception_hall_828, public_img_rsvp_roses_1920, public_img_rsvp_roses_828 [INFERRED 0.85]
- **Responsive background/texture image set (1920px desktop + 828px mobile WebP variants)** — public_img_flowers_paper_1920_image, public_img_flowers_paper_828_image, public_img_lace_1_1920_image, public_img_lace_1_828_image, public_img_linen_1920_image, public_img_linen_828_image [INFERRED 0.85]

## Communities (124 total, 9 thin omitted)

### Community 0 - "API panelu admina"
Cohesion: 0.05
Nodes (60): burgund.html — makieta „Burgund” v2, bezier() — krzywa cubic-bezier do próbkowania ruchu karty, choreography() — choreografia otwarcia (Web Animations API), deckle() — maska postrzępionego brzegu papieru czerpanego, finish() — podmiana karty na stronę, flapCast() — cień podnoszonej klapki (canvas), Pierwszy ekran strony (#start) — wzór karty w kopercie, laceRing() — ząbkowana maska koronkowej ramki kontaktu (+52 more)

### Community 1 - "Makieta Burgund (HTML)"
Cohesion: 0.06
Nodes (38): createApi(), post(), query(), unwrap(), drivePhoto(), errorKind(), lazyMockApi(), newUploadId() (+30 more)

### Community 2 - "Zależności i generator QR"
Cohesion: 0.11
Nodes (51): adminDelete_(), adminHistory_(), adminList_(), adminLogin_(), adminSave_(), bytesToHex_(), checkRate_(), doGet() (+43 more)

### Community 3 - "Apps Script: endpointy admina"
Cohesion: 0.08
Nodes (36): Photo, button(), h(), mountGallery(), closeBox(), focusables(), itemFor(), load() (+28 more)

### Community 4 - "Generatory koronki i pieczęci"
Cohesion: 0.07
Nodes (40): Backend strony ślubnej (Apps Script + Arkusz Google) — README, Operacja list (administrator widzi notatki), ADMIN_PASSWORD_SALT / ADMIN_PASSWORD_HASH / ADMIN_TOKEN_SECRET, Sesja panelu administratora (14 dni, blokada po 5 próbach), appsscript.json (manifest, zakres Drive), clasp push (wdrażanie dla zaawansowanych), Wesele → Uzgodnij zdjęcia z Dyskiem, EVENT_CODE (wspólny kod wydarzenia ze stołów) (+32 more)

### Community 5 - "Klient API i konfiguracja"
Cohesion: 0.08
Nodes (42): lace-generator.html — Generator koronki klapki, boxBlur() (koronka), drawBand() — maska pasa z ząbkami, flap-lace-shadow.webp, flap-lace.webp, Ornament koronki: ząbki, linie przy krawędzi, dziurki, pikoty, Kolor nici #78242E (ton koperty), Zdjęcie koronki Unsplash photo-1627012898015 (+34 more)

### Community 6 - "Formularz RSVP i teksty"
Cohesion: 0.06
Nodes (41): dependencies, fflate@^0.8.3, @fontsource/cormorant-garamond@^5.3.0, @fontsource/great-vibes@^5.3.0, @fontsource/italiana@^5.3.0, qrcode@^1.5.4, devDependencies, jsdom@^27.4.0 (+33 more)

### Community 7 - "Eksport CSV i lista gości"
Cohesion: 0.07
Nodes (12): adminCells(), isInt(), normalizeEventCode(), parseFlag(), photoAccessOk(), responseToRow(), rowToAdminInvitation(), rowToInvitation() (+4 more)

### Community 8 - "Strona: render i odliczanie"
Cohesion: 0.06
Nodes (32): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+24 more)

### Community 9 - "Panel admina: start i widoki"
Cohesion: 0.13
Nodes (24): RFC-5545, WeddingConfig, CalendarEvent, dayStamp(), fold(), googleCalendarUrl(), icsDataUrl(), icsEscape() (+16 more)

### Community 10 - "Deploy GitHub Actions"
Cohesion: 0.11
Nodes (25): CARD_PHONE, cardClipBox(), CardGeometry, CLIP_INSET, computeGeometry(), CRUMB_POS, CRUMBS, EnvelopeBox (+17 more)

### Community 11 - "Testy aplikacji gościa"
Cohesion: 0.14
Nodes (17): CSV_HEADER, field(), toCsv(), downloadBlob(), InvitationStatus, invitationStatus(), personCount(), personsWith() (+9 more)

### Community 12 - "Aplikacja gościa: routing"
Cohesion: 0.14
Nodes (21): bindOrphans(), longDate(), mapsUrl(), parts(), weekdayDate(), Attrs, h(), mapLink() (+13 more)

### Community 13 - "Apps Script: logika"
Cohesion: 0.16
Nodes (17): logic, Api, ApiError, Invitation, RsvpOptions, attendingCount(), initialState(), isClosed() (+9 more)

### Community 14 - "Panel: DOM i widok QR"
Cohesion: 0.13
Nodes (16): currentView(), Data, mountAdminUnavailable(), boot(), flush(), inv, tick(), StaleSession (+8 more)

### Community 15 - "Koperta: budowa DOM"
Cohesion: 0.23
Nodes (27): adminErrorText(), mountAdmin(), boot(), copyLink(), downloadZip(), guard(), logout(), openForm() (+19 more)

### Community 16 - "Galeria zdjęć i typy API"
Cohesion: 0.14
Nodes (17): AppOptions, envelope(), Lookup, lookup(), markNoindex(), startApp(), apply(), down() (+9 more)

### Community 17 - "Koperta: montaż i animacja"
Cohesion: 0.15
Nodes (16): esc(), headTags(), meta(), ICONS, pageDescription(), pageTitle(), sampleDataProblem(), SHARE_IMAGE (+8 more)

### Community 18 - "Koperta: geometria układu"
Cohesion: 0.17
Nodes (22): defaultSender(), fadeOut(), mountEnvelope(), finish(), heroRect(), layout(), onResize(), open() (+14 more)

### Community 19 - "Koperta: FLIP i timeline"
Cohesion: 0.19
Nodes (13): vitest, nInvitations(), nPersons(), nSeats(), t, Summary, QrPanelOptions, base (+5 more)

### Community 20 - "Galeria: skalowanie zdjęć"
Cohesion: 0.15
Nodes (11): unavailableAdminApi(), fail(), AdminApi, AdminError, AdminErrorKind, AdminInvitationInput, HistoryEntry, inv() (+3 more)

### Community 21 - "Mock API i testy klienta"
Cohesion: 0.14
Nodes (18): Attrs, Child, fmtDate(), h(), closeAllModals(), Modal, ModalOptions, open (+10 more)

### Community 22 - "Narzędzie overlap-check"
Cohesion: 0.16
Nodes (19): Global Constraints (polski UI, 2028-08-18, sala Sarah, makieta burgund v2 źródłem prawdy, koszt zero), Kod zaproszenia: 7 znaków z alfabetu ABCDEFGHJKLMNPQRSTUVWXYZ23456789, Plan wdrożenia strony ślubnej Natalii i Piotra, Task 1: makieta wariantu wieczornego przy świecach → burgund.html v2, Task 3: tryb wejścia z URL (parseEntry, normalizeCode), Task 6: strona informacyjna i składanie aplikacji (visibleSections, countdown, startApp), Task 7: formularz RSVP (validate, normalize, isClosed, mountRsvp), Task 8: backend Apps Script — zaproszenia i odpowiedzi (parseFlag, generateCode, rowToInvitation, responseToRow) (+11 more)

### Community 23 - "Instrukcja i raport prac"
Cohesion: 0.12
Nodes (19): browser, check(), connect(), cross(), evaluate(), events, here, inTri() (+11 more)

### Community 24 - "Specyfikacja panelu admina"
Cohesion: 0.23
Nodes (17): applyFlip(), flipCss(), FlipTransform, flipTransform(), Rect, clamp(), camAt(), cardKeyframes() (+9 more)

### Community 25 - "Overlap-check makiet"
Cohesion: 0.13
Nodes (17): browser, check(), cross(), evaluate(), events, here, inTri(), pending (+9 more)

### Community 26 - "Zrzuty: telefon v2 i pieczęć"
Cohesion: 0.19
Nodes (9): fold(), AdminInvitation, filterInvitations(), GuestFilter, guestRow(), GuestsActions, GuestsState, renderGuests() (+1 more)

### Community 27 - "Panel: montaż i sesja"
Cohesion: 0.17
Nodes (10): EntryMode, isValidEventCode(), normalizeCode(), normalizeEventCode(), parseEntry(), warsawDay(), SECTION_ORDER, SectionContext (+2 more)

### Community 28 - "Konfiguracja TypeScript"
Cohesion: 0.15
Nodes (18): Sekcja Ceremonia — piątek 18 sierpnia 2028, 15:00, Kościół pw. [nazwa kościoła], przycisk 'Jak dojechać', Hero: Zapraszamy na nasz ślub — Natalia & Piotr, 18·08·2028, Sarah · Kuklice pod Wrocławiem, Sekcja kontaktu 'Masz pytanie?' — monogram N&P, telefony Natalii i Piotra, Licznik 'Do ślubu zostało' (dni : godz : min : sek) + 'Nie możemy się Was doczekać', Sekcja Przyjęcie — od 17:00, Sarah, kolacja przy świecach w ceglanych piwnicach, Kuklice pod Wrocławiem, Formularz RSVP 'Potwierdźcie obecność' (do 30 czerwca 2028), Makieta Burgund v2 — telefon 390 px, cała strona (zrzut pełnej wysokości), Spersonalizowane powitanie gości ('Kochani Anna i Tomek, bardzo chcemy, żebyście byli z nami tego dnia') (+10 more)

### Community 29 - "Testy Apps Script i limitów"
Cohesion: 0.17
Nodes (12): buildEnvelope(), img(), q(), BuildOptions, cloneForCard(), EnvelopeParts, paperCard(), Sender (+4 more)

### Community 30 - "Skrypt bake zasobów"
Cohesion: 0.15
Nodes (6): adminApiAvailable(), createAdminApi(), op(), errorKind(), lazyMockAdminApi(), mk()

### Community 31 - "Raport panelu i teksty"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+9 more)

### Community 32 - "Zaplecze Apps Script (README)"
Cohesion: 0.14
Nodes (3): Row, inv, sandbox

### Community 33 - "Atrapy arkusza w testach"
Cohesion: 0.14
Nodes (12): bake(), browser, candidates, events, here, loaded(), outDir, pending (+4 more)

### Community 34 - "Plan i architektura strony"
Cohesion: 0.16
Nodes (12): browser, connect(), evaluate(), events, here, navigate(), out, pending (+4 more)

### Community 35 - "Storyboard animacji v2"
Cohesion: 0.16
Nodes (9): anna, broken, config, fakeApi(), seal(), waitFor(), copy, Copy (+1 more)

### Community 36 - "Filmstrip animacji v2 (telefon)"
Cohesion: 0.13
Nodes (3): setup(), mkSheet(), sandbox

### Community 37 - "Zrzut: start burgund 360"
Cohesion: 0.30
Nodes (15): telHref(), h(), mountRsvp(), focusHeading(), show(), showClosed(), showForm(), changed() (+7 more)

### Community 38 - "Zrzut: start v2 komputer"
Cohesion: 0.21
Nodes (8): 8 stałych slotów osób (Osoba 1…8 ↔ p1…p8), Task 12: zaplecze panelu (hashPassword, makeToken/verifyToken, op login/list/save/delete/history), Task 13: panel — logowanie, goście, podsumowanie, odpowiedzi (createAdminApi, summarize, sloty), Token sesji panelu „<expiresAt>.<hmac>” (14 dni, localStorage np-admin-session), Anty-cele panelu (wyciek listy gości, utrata dostępu, odpięcie odpowiedzi, utrata danych, kod panelu u gości), Odzyskanie dostępu: Ustaw hasło panelu / Wyloguj wszystkie urządzenia, Panel administratora — projekt (spec), Widoki panelu (Podsumowanie, Goście, Odpowiedzi, Raport, formularz zaproszenia)

### Community 39 - "Założenia wyglądu i zakresu"
Cohesion: 0.21
Nodes (12): Burgund v2 - storyboard animacji otwierania koperty (komputer, 6 klatek 0-2800 ms), Bordowa koperta z faktura lnu (front: Kochani Anna i Tomek, Otworz zaproszenie, List milosny od Natalia & Piotr, 18-08-2028), Rozmyte ciemne tlo ze swiatlem swiec (bokeh), Fazy 1600-2300 ms: karta zaproszenia wysuwa sie z koperty ku gorze, Sekwencja otwierania koperty (0 / 600 / 1100 / 1600 / 2300 / 2800 ms), Faza 1100 ms: klapa z koronka otwarta do gory, widoczne kremowe wnetrze koperty, Karta zaproszenia (2800 ms): Zapraszamy na nasz slub - NATALIA & PIOTR - 18-08-2028, papier z postrzepionym brzegiem i motywem suszonych kwiatow, Trojkatna klapa koperty z bordowym koronkowym brzegiem (+4 more)

### Community 40 - "Przepływ gościa i koperta"
Cohesion: 0.23
Nodes (12): Burgund v2 - filmstrip animacji otwierania koperty (telefon 412x915), Pelnoekranowa karta zaproszenia (2800 ms) - 'Zapraszamy na nasz slub', Natalia & Piotr, 18 . 08 . 2028, Sarah . Kuklice pod Wroclawiem, 'Kochani Anna i Tomek, bardzo chcemy, zebyscie byli z nami tego dnia.', Zamknieta burgundowa koperta (0 ms) - 'Kochani Anna i Tomek', 'Otworz zaproszenie', 'List milosny od Natalia & Piotr 18 . 08 . 2028', Klapa koperty z burgundowa koronka na krawedzi, Otwarcie klapy do gory - kremowa podszewka koperty (1000-1350 ms), Kremowy papier z postrzepiona krawedzia i motyw gipsowki (lyszczec) na karcie, Pekniecie pieczeci na dwie polowki z okruchami wosku, zanik tekstu koperty (600 ms), Personalizacja dla gosci - imiona 'Anna i Tomek' na kopercie i karcie (+4 more)

### Community 41 - "Formularz gościa: sloty osób"
Cohesion: 0.18
Nodes (6): Kroki do wykonania przez parę (adres strony, wedding.json, zaplecze Google, publikacja), Niesprawdzone lokalnie: Safari/iPhone, prawdziwe Google (CacheService, kosz Dysku), obciążenie w dniu wesela, Raport z budowy strony ślubnej (stan na 7.12.2026), Review Focus (Safari 15 i przeglądarki wbudowane, zniekształcony kod w URL, podwójne „Wyślij”, Apps Script nie odpowiada, flagi TAK), Task 5: koperta i animacja otwarcia (mountEnvelope, hasSeenEnvelope, „Pomiń”), Przepływ gościa: koperta z pieczęcią N & P → animacja → strona → RSVP → podziękowanie

### Community 42 - "Dopasowanie powitania (fit)"
Cohesion: 0.21
Nodes (12): Weryfikacja: 408 testów, check:envelope (19 rozmiarów × 3 warianty), Lighthouse 92 / dostępność 100, Stos: Node 26 LTS, Vite 6, TypeScript 5 strict, Vitest + jsdom, CSS/WAAPI bez GSAP, Apps Script V8, qrcode, Task 11: wdrożenie (deploy.yml, robots.txt) i instrukcja dla pary, Wejście ogólne / — tylko informacje, bez RSVP i bez wyszukiwania gości, robots.txt: User-agent * / Allow /, BASE_PATH — ścieżka bazowa (vite.config.ts), npm run check:envelope (tools/overlap-check.mjs) — kontrola układu koperty, Publikacja na GitHub Pages (deploy.yml: npm ci → test → build → dist/) (+4 more)

### Community 43 - "Testy formularza RSVP"
Cohesion: 0.30
Nodes (6): createMockAdminApi(), auth(), newCode(), delay(), sample(), slots()

### Community 44 - "Zrzut: RSVP 360 dół"
Cohesion: 0.24
Nodes (11): Zrzut: burgund 360 start (ekran startowy, mobile 360px), Data slubu 18 · 08 · 2028, Ekran startowy (hero) zaproszenia, Natalia & Piotr (para mloda), Sarah · Kuklice pod Wroclawiem (miejsce), Spersonalizowane powitanie ('Kochani Anna i Tomek,'), Tlo: zdjecie gipsowki na kremowym tle, Typografia: rozstrzelony szeryf, zloty ampersand, pismo odreczne (+3 more)

### Community 45 - "Zrzut: burgund reduced motion"
Cohesion: 0.24
Nodes (9): Zrzut: wariant Burgund v2 - ekran startowy (komputer), Data slubu 18 · 08 · 2028, Sekcja hero zaproszenia (Burgund v2, desktop ~1350x768), Imiona pary 'NATALIA & PIOTR' (cienki szeryf, zloty ampersand), Miejsce: Sarah · Kuklice pod Wroclawiem, Naglowek 'ZAPRASZAMY NA NASZ SLUB' (rozstrzelone kapitaliki), Spersonalizowane powitanie gosci ('Kochani Anna i Tomek,'), Zdjecie tla: suszona gipsowka (lyszczec) w ciep lych bezach (+1 more)

### Community 46 - "Zrzut: animacja v2 360x740"
Cohesion: 0.18
Nodes (6): A, B, blobs, C, D, NOW

### Community 47 - "Zrzut: program v2 komputer"
Cohesion: 0.40
Nodes (6): addPersonSlot(), removePersonSlot(), slotHasAnswer(), GuestFormOptions, renderGuestForm(), toggle()

### Community 48 - "Zrzut: RSVP v2 komputer"
Cohesion: 0.36
Nodes (5): base(), createMockApi(), get(), mkPhoto(), delay()

### Community 49 - "Zrzut: koperta v2 1920"
Cohesion: 0.42
Nodes (9): canvas(), capsWidth(), extraGap(), fitGreeting(), apply(), fontOf(), measure(), RESET (+1 more)

### Community 50 - "Zrzut: koperta v2 768"
Cohesion: 0.24
Nodes (5): contact, fillValid(), mount(), pick(), radio()

### Community 51 - "Zrzut: koperta v2 telefony"
Cohesion: 0.28
Nodes (7): Formularz RSVP - dolna część (karta na bordowym tle), Karta z koronkową ramką i monogramem N&P, Pole Uwagi (Dieta, alergie, pytania...), Przycisk WYŚLIJ (kremowa pigułka), Pytanie o dojazd: Tak / Nie, dojedziemy sami, Potrzebujecie noclegu? (Tak / Nie), Makieta burgund 360px - RSVP (część 2)

### Community 52 - "Zrzut: wieczorny 2 reduced"
Cohesion: 0.25
Nodes (9): Paleta burgund + złoto na kremowym tle, Natalia & Piotr (imiona pary), Tło: kremowe zdjęcie z gipsówką (suszone kwiaty), Sekcja hero zaproszenia (Zapraszamy na nasz ślub), Spersonalizowane powitanie gości (Kochani Anna i Tomek), Zrzut makiety: wariant burgund (reduced), mobile ~390x844, Wskaźnik przewijania PRZEWIŃ, Miejsce: Sarah · Kuklice pod Wrocławiem (+1 more)

### Community 53 - "Testy koperty i stan seen"
Cohesion: 0.36
Nodes (8): Burgund v2 — klatki animacji otwierania koperty (telefon 360x740), Burgundowa koperta z koronkową klapą, Front koperty — personalizacja „Kochani Anna i Tomek”, Karta zaproszenia (kremowa, postrzępione brzegi), Natalia & Piotr — 18.08.2028, Pieczęć lakowa N&P, Rozmyte ciepłe tło wnętrza, Sarah - Kuklice pod Wrocławiem

### Community 54 - "Lewa połówka pieczęci"
Cohesion: 0.31
Nodes (9): Karta Ceremonia (piatek, 18 sierpnia 2028, 15:00, kosciol), Karta Przyjecie (od 17:00, SARAH), Odliczanie 'Do slubu zostalo' (dni/godz/min/sek), Styl burgund v2 (burgund + kremowa typografia, script + szeryf), Przycisk 'Jak dojechac' (obrysowany, zaokraglony), Sala Sarah (ceglane piwnice, Kuklice pod Wroclawiem), Mockup burgund v2 - sekcja Program (komputer), Tlo z bialej koronki (kolumna ceremonii) (+1 more)

### Community 55 - "Zrzut: koperta burgund 360"
Cohesion: 0.25
Nodes (7): Zrzut: Burgund v2 — sekcja RSVP (widok komputer), Formularz RSVP „Potwierdźcie obecność”, Pole Uwagi (Dieta, alergie, pytania…), Przycisk WYŚLIJ (kremowy, zaokrąglony), Pytanie: Pojedziecie autobusem z Wrocławia? (Tak / Nie, dojedziemy sami), Pytanie: Potrzebujecie noclegu? (Tak / Nie), Termin RSVP: do 30 czerwca 2028

### Community 56 - "Zrzut: animacja przenikanie"
Cohesion: 0.28
Nodes (9): Burgund v2 - koperta (zrzut 1920px), Rozmyte cieple tlo (bokeh), Paleta burgund + kremowy + zloto (wariant v2), Zamknieta burgundowa koperta (intro), 'List milosny od Natalia & Piotr' 18.08.2028, CTA 'Otworz zaproszenie', Koronkowe obszycie klapy, Personalizowane powitanie 'Kochani - Anna i Tomek' (+1 more)

### Community 57 - "Zrzut: sekcja Ceremonia"
Cohesion: 0.28
Nodes (9): CTA „Otwórz zaproszenie”, Burgundowa koperta z fakturą lnu (zamknięta), Koronkowe wykończenie krawędzi klapy (V), Mockup Burgund v2 — koperta (768px, tablet), Paleta burgund + kość słoniowa + złoto, typografia szeryfowa + skrypt, „List miłosny od” Natalia & Piotr, 18·08·2028, Pieczęć lakowa kość słoniowa z monogramem N&P i gałązką, Spersonalizowane powitanie „Kochani — ANNA I TOMEK” (+1 more)

### Community 58 - "Zrzut: koperta desktop"
Cohesion: 0.33
Nodes (9): Zrzut: Burgund v2 - koperta na telefonach (4 viewporty), Burgundowa koperta (ekran intro, zamknieta), Koronkowe obszycie klapy koperty, 'List milosny od Natalia & Piotr' - 18.08.2028, Wezwanie 'Otworz zaproszenie', Personalizowane powitanie 'Kochani / Anna i Tomek', Kremowa pieczec woskowa z monogramem N&P, Rozmyte cieple tlo (zdjecie sali) (+1 more)

### Community 59 - "Zrzut: sekcja Kontakt"
Cohesion: 0.28
Nodes (7): Zrzut: wariant wieczorny 2 — ekran po otwarciu koperty (reduced), Data ślubu 18.08.2028, Natalia & Piotr (imiona pary), Odliczanie do ślubu (dni / godzin / minut / sekund), Sarah, Kuklice pod Wrocławiem (miejsce), Sekcja hero (wariant wieczorny), Ilustracja: żyrandol ze świecami

### Community 60 - "Zrzut: koperta burgund"
Cohesion: 0.33
Nodes (3): base, hasSeenEnvelope(), markEnvelopeSeen()

### Community 61 - "Porównanie pieczęci"
Cohesion: 0.29
Nodes (7): seal-left.png (left half of broken ivory wax seal), Broken wax seal half (jagged fracture edge), Cream / ivory wax material with 3D relief, Embossed serif monogram on wax seal (letter N, rest cut off), Olive / laurel branch emblem on wax seal, Olive branch motif under monogram, Seal-breaking envelope-opening intro

### Community 62 - "Zrzut: sekcja Przyjęcie"
Cohesion: 0.36
Nodes (8): Mockup: wariant burgund, ekran koperty (360 px), Data ślubu 18 · 08 · 2028, Koronkowa klapa koperty (V), „List miłosny od Natalia & Piotr”, Wezwanie „Otwórz zaproszenie”, Złota pieczęć lakowa z monogramem N&P, Spersonalizowane powitanie „Kochani Anna i Tomek”, Wariant kolorystyczny burgund

### Community 63 - "Zrzut: RSVP burgund"
Cohesion: 0.29
Nodes (6): Zrzut: burgund-anim-5-przenikanie (hero zaproszenia po animacji, mobile ~390px), Data i miejsce: 18 · 08 · 2028, Sarah · Kuklice pod Wrocławiem, Hero zaproszenia (Natalia & Piotr), Spersonalizowane powitanie gości ('Kochani Anna i Tomek,'), Tło: zdjęcie gipsówki / suszonych kwiatów, Wskaźnik przewijania 'PRZEWIŃ'

### Community 64 - "Zrzut: kontakt v2 komputer"
Cohesion: 0.29
Nodes (8): Mockup burgund — sekcja Ceremonia i licznik (widok mobilny), Hasło "Nie możemy się Was doczekać", Karta "Ceremonia" (piątek, 18 sierpnia 2028, 15:00, Kościół pw. [nazwa kościoła]), Licznik "Do ślubu zostało" (dni / godz / min / sek), Wariant kolorystyczny burgund (bordo + kremowy tekst), Przycisk "Jak dojechać" (obrys, zaokrąglony), Tło z białej koronki, Typografia: kaligraficzne nagłówki + szeryfowe kapitaliki

### Community 65 - "Zrzut: koperta v2 1366"
Cohesion: 0.32
Nodes (8): Rozmyte ciemne tło bokeh po bokach (desktop), Burgundowa koperta z lnianą fakturą, List miłosny od Natalia & Piotr, 18.08.2028, CTA: Otwórz zaproszenie, Klapa koperty w kształcie V z koronkowym obszyciem, Spersonalizowane powitanie gości (Kochani / ANNA I TOMEK), Burgund wariant - zrzut desktop (intro koperty), Złota pieczęć lakowa z monogramem N&P

### Community 66 - "Zrzut: wieczorny 1 ceremonia"
Cohesion: 0.29
Nodes (8): Zrzut makiety: wariant burgund — sekcja Kontakt (mobile ~390px), Kontakt: Natalia (+48 600 000 000), Kontakt: Piotr (+48 600 000 001), Monogram N&P w okręgu, Koronkowa ramka wokół kremowej karty, Sekcja Kontakt „Masz pytanie?” — zadzwoń albo napisz, pomoc z dojazdem i noclegiem, Stopka „Natalia & Piotr” · 18 · 08 · 2028, Wariant kolorystyczny Burgund (bordowe tło z fakturą, kremowa karta)

### Community 67 - "Zrzut: wieczorny 1 klapka"
Cohesion: 0.32
Nodes (8): Burgundowa koperta (ekran otwarcia zaproszenia), Data slubu 18 · 08 · 2028, Koronkowa klapa koperty (V), List milosny od Natalia & Piotr, CTA 'Otworz zaproszenie', Zlota pieczec lakowa z monogramem N&P, Spersonalizowane powitanie gosci (Kochani Anna i Tomek), Burgund koperta — zrzut ekranu mobilny (wariant burgundowy)

### Community 68 - "Zrzut: wieczorny 1 pieczęć"
Cohesion: 0.32
Nodes (8): Porównanie pieczęci — wzorce vs nasza pieczęć (burgund-pieczec-porownanie.jpg), Pieczęć na burgundowym lnie (jak na kopercie), Pieczęć na kremowym papierze, Nasza pieczęć N&P (seal.png), Połówki pieczęci po pęknięciu + okruchy, Wzorzec — photo-1632164230792 (Unsplash), pieczęć 'Handmade' w zbliżeniu, Wzorzec — photo-1646568779400 (pieczęć z drzewem na kopercie), Wzorzec — photo-1646568779497 (pieczęcie z drzewem na kopertach)

### Community 69 - "Zrzut: wieczorny 1 reduced"
Cohesion: 0.32
Nodes (6): Karta RSVP „Potwierdźcie obecność”, Przycisk „Jak dojechać” (obrysowany, zaokrąglony), SARAH – kolacja przy świecach w ceglanych piwnicach, Kuklice pod Wrocławiem, Mockup burgund – sekcja Przyjęcie i RSVP (mobile ~390px), Sekcja „Przyjęcie” (od 17:00, SARAH), Tło: ceglana ściana ze świecami, gradient do burgundu

### Community 70 - "Zrzut: wieczorny 2 karta"
Cohesion: 0.29
Nodes (6): burgund-rsvp.png - RSVP screen mockup, burgundy variant (mobile ~390px), Accommodation question 'Potrzebujecie noclegu?' (Tak / Nie), Bus question 'Pojedziecie autobusem z Wrocławia?' (Tak / Nie, dojedziemy sami), Per-guest attendance choice (Z radością przyjdę / Niestety nie dam rady), RSVP card 'Potwierdźcie obecność', RSVP deadline 'do 30 czerwca 2028'

### Community 71 - "Zrzut: wieczorny 2 po"
Cohesion: 0.25
Nodes (8): Burgundy linen texture background, Contact phones: NATALIA +48 600 000 000 / PIOTR +48 600 000 001, Footer: 'Natalia & Piotr' script, 18 · 08 · 2028, Kontakt card 'Masz pytanie?', White lace border frame around card, N&P monogram (circle, gold ampersand), 'Pokaż kopertę jeszcze raz' button (mockup only), Burgund v2 - desktop screenshot: Kontakt section + footer

### Community 72 - "QR, raport i bezpieczeństwo"
Cohesion: 0.32
Nodes (7): Zrzut: wariant Burgund v2 — ekran koperty (1366px), CTA „Otwórz zaproszenie”, Burgundowa koperta z teksturą lnu, Koronkowe obszycie klapy koperty, „List miłosny od Natalia & Piotr” · 18 · 08 · 2028, Kremowa pieczęć woskowa z monogramem N&P, Spersonalizowane powitanie „Kochani Anna i Tomek”

### Community 73 - "Zrzut: RSVP burgund 360"
Cohesion: 0.29
Nodes (8): Zrzut makiety: wariant wieczorny, sekcja Ceremonia (mobile ~390px), Kościół pw. [nazwa kościoła] — [ulica i numer], [miejscowość], Odliczanie do ślubu (dni / godzin / minut / sekund), Link „Pokaż kopertę jeszcze raz (tylko w makiecie)”, Przycisk „Jak dojechać” (ikona pinezki), Przyjęcie u Sarah w Kuklicach, Sekcja Ceremonia — godz. 15:00, Wariant wieczorny (ciemny brąz + złote akcenty)

### Community 74 - "Zrzut: animacja klapka"
Cohesion: 0.32
Nodes (8): Zrzut: wariant wieczorny, krok 1 (klapka) - intro z koperta, widok mobilny, Czesciowo widoczny czerwony napis kaligraficzny na karcie (przyciety / w trakcie animacji), Koperta z otwarta klapka (kremowy papier, trojkatna klapka uniesiona do gory), Spersonalizowane powitanie 'Kochani Anna i Tomek' na karcie w kopercie, Przycisk 'Otworz zaproszenie' (zloty, zaokraglony, z poswiata), Ciemne tlo z cieplą radialna poswiata i lukiem za koperta, Viewport mobilny ok. 390x844 px (reszta zrzutu 500 px szerokosci czarna), Wariant wieczorny (ciemne brazowe tlo, zloty akcent, kremowa koperta)

### Community 75 - "Zrzut: strona desktop"
Cohesion: 0.29
Nodes (8): Zrzut: wariant wieczorny, krok 1 — koperta z pieczęcią, Animacja łamania pieczęci (intro koperty), Kremowa koperta (widok z przodu, linie klapy w kształcie V), Nagłówek „Przyszedł do Was list”, Odręczny napis na kopercie („Kochani … i Tomek”, częściowo nieczytelny), Pieczęć woskowa z monogramem — rozdzielona na dwie połówki, Przycisk „Otwórz zaproszenie” (złota pigułka), Wariant wieczorny (ciemnobrązowe tło, złote akcenty, kremowa koperta)

### Community 76 - "Zrzut: odliczanie burgund"
Cohesion: 0.29
Nodes (6): Zrzut: wariant wieczorny 1 — widok po otwarciu koperty (reduced motion, mobile ~390px), Data ślubu 18.08.2028, Sekcja hero w łukowej ramce (arch frame), Natalia & Piotr (imiona pary, pismo odręczne), Licznik odliczania (dni / godzin / minut / sekund), Sarah, Kuklice pod Wrocławiem (miejsce)

### Community 77 - "Zrzut: zbliżenie pieczęci"
Cohesion: 0.32
Nodes (8): Ciemnobrązowe tło wieczorne z poświatą reflektora, Data ślubu 18.08.2028, Girlanda ciepłych świateł (bokeh) nad kopertą, Karta zaproszenia wysunięta z koperty, Natalia i Piotr (para młoda), Otwarta kremowa koperta z odchyloną klapką, Spersonalizowane powitanie gości: "Kochani Anna i Tomek", Makieta wieczorna, krok 2: karta wysuwa się z otwartej koperty (mobile ~390x844)

### Community 78 - "Zrzut: start burgund"
Cohesion: 0.32
Nodes (7): Zrzut makiety: wieczorny-2-po (hero, widok mobilny), Złoty żyrandol ze świecami (ilustracja liniowa), Licznik odliczania (dni / godzin / minut / sekund), Natalia & Piotr (nagłówek z imionami), Sekcja hero — wariant wieczorny 2, Sarah, Kuklice pod Wrocławiem, Data ślubu 18.08.2028

### Community 79 - "Zrzut: animacja v2 karta"
Cohesion: 0.36
Nodes (7): applyMask(), attachLaceRing(), update(), laceFilterDefs(), laceMaskPath(), f(), side()

### Community 80 - "Zrzut: wieczorny 1 po"
Cohesion: 0.43
Nodes (5): admin/index.html — wejście panelu „Panel — Natalia & Piotr”, Task 2: szkielet projektu, tokeny wyglądu, WeddingConfig i loadConfig, index.html — wejście strony gości „Natalia & Piotr — 18.08.2028”, Zasoby koperty envelope/ (pieczęć, okruchy wosku seal-crumb, linen-720) z design/assets/, Zdjęcia Unsplash (licencja Unsplash, 828 i 1920 px, WebP)

### Community 81 - "Zrzut: wieczorny 1 przed"
Cohesion: 0.29
Nodes (7): Zrzut: wariant burgund, RSVP, 360px (mobile), Pytanie: 'Pojedziecie autobusem z Wrocławia?' (Tak / Nie, dojedziemy sami), Odpowiedź per gość (Anna, Tomek): 'Z radością przyjdę' / 'Niestety nie dam rady', Pytanie: 'Potrzebujecie noclegu?', Sekcja RSVP 'Potwierdźcie obecność', Termin RSVP: do 30 czerwca 2028, Wariant kolorystyczny 'burgund'

### Community 82 - "Zrzut: wieczorny 2 ceremonia"
Cohesion: 0.43
Nodes (7): Burgundowa koperta (wariant burgund) - pionowa koperta na srodku ekranu, Data slubu: 18 · 08 · 2028, Kremowa karta zaproszenia wyzierajaca z koperty ("...APRASZAMY NA..."), Napis na kopercie: "LIST MILOSNY OD NATALIA & PIOTR", Otwarta klapka koperty z koronkowym brzegiem (odchylona do gory), Zrzut: burgundowa koperta - animacja krok 2 (otwarta klapka), widok mobilny ~390x844, Tlo: ciemny ceglany mur ze swiecami (klimat sali)

### Community 83 - "Zrzut: wieczorny 2 przed"
Cohesion: 0.33
Nodes (5): Zrzut: wariant burgund, desktop, strona główna (sekcja Ceremonia + odliczanie), Karta Ceremonia (Piątek, 18 sierpnia 2028, 15:00, Kościół pw. [nazwa kościoła]), Przycisk JAK DOJECHAĆ (obrysowany, zaokrąglony), Odliczanie DO ŚLUBU ZOSTAŁO (dni/godz/min/sek) + Nie możemy się Was doczekać, Tło z białej koronki pod kartą sekcji

### Community 84 - "Tła róż i akwareli"
Cohesion: 0.38
Nodes (7): Haslo 'Nie mozemy sie Was doczekac', Sala SARAH, Kuklice pod Wroclawiem, Makieta Burgund - odliczanie i przyjecie (zrzut mobilny ~390px), Sekcja odliczania 'Do slubu zostalo' (DNI / GODZ / MIN / SEK), Sekcja 'Przyjecie' od 17:00 - SARAH, Tlo: ceglana piwnica ze swiecami, Wariant kolorystyczny Burgund

### Community 85 - "Okna modalne panelu"
Cohesion: 0.48
Nodes (7): Burgundowa koperta z teksturą papieru, Wariant kolorystyczny burgund (koperta), Koronkowa klapka koperty (burgund), Napis „…IST MIŁOSN…” (prawdopodobnie „List miłosny”), Napis „…WÓRZ ZAPROS…” (prawdopodobnie „Otwórz zaproszenie”), Zrzut: burgundowa koperta - zbliżenie pieczęci, Lakowa pieczęć N&P (kość słoniowa)

### Community 86 - "Choreografia timeline"
Cohesion: 0.33
Nodes (7): Zrzut: wariant burgund — ekran startowy zaproszenia (mobile, ~390px), Data i miejsce: 18.08.2028, Sarah · Kuklice pod Wrocławiem, Ekran startowy zaproszenia (hero): Zapraszamy na nasz ślub — Natalia & Piotr, Personalizowane powitanie gościa ("Kochani Anna i Tomek"), Zdjęcie tła: rozmyte suszone kwiaty (gipsówka) w kremowej tonacji, Wariant kolorystyczny burgund (burgund + złoto na kremowym tle), Wskaźnik przewijania "Przewiń" z pionową linią

### Community 87 - "Prawa połówka pieczęci"
Cohesion: 0.38
Nodes (6): Zrzut: burgund v2, animacja, komputer - karta wysuwa sie z koperty, Karta zaproszenia (kremowa, postrzepiona krawedz), Burgundowa koperta z faktura lnu, Koronkowe obszycie otwartej klapki, NATALIA & PIOTR (naglowek z zlotym ampersandem), Rozmyte tlo sali (bokeh swiec)

### Community 88 - "Zrzut: animacja pieczęć"
Cohesion: 0.38
Nodes (7): Kremowa koperta zaproszenia (zamknieta klapa), Naglowek "Przyszedl do Was list", Lakowa pieczec z monogramem (peknieta), Personalizowane powitanie "Kochani Anna i Tomek", Przycisk "Otworz zaproszenie", Wariant wieczorny - ekran koperty (mobile, stan "po"), Ciemne tlo wieczorne z radialna poswiata

### Community 89 - "Zrzut: animacja zbliżenie"
Cohesion: 0.33
Nodes (7): Spersonalizowane powitanie 'Kochani Anna i Tomek', Koperta zaproszenia (zamknięta), Przycisk 'Otwórz zaproszenie', Pieczęć lakowa z monogramem, Nagłówek 'Przyszedł do Was list', Zrzut: wariant wieczorny, krok 1 - koperta przed otwarciem (mobile), Wariant wieczorny (ciemny brąz + złoto)

### Community 90 - "Zrzut: stopka burgund"
Cohesion: 0.33
Nodes (7): Zrzut makiety: wariant wieczorny — sekcja Ceremonia (mobile ~390px), Licznik odliczania (dni / godzin / minut / sekund), Link „Pokaż kopertę jeszcze raz (tylko w makiecie)”, Przycisk „Jak dojechać” (ikona pinezki), Przyjęcie u Sarah w Kuklicach, Sekcja Ceremonia — 15:00, Kościół pw. [nazwa kościoła], Wariant wieczorny — ciemne tło, złote akcenty, szeryfowa typografia

### Community 91 - "Zrzut: pieczęć v2 zbliżenie"
Cohesion: 0.33
Nodes (7): Zrzut: wariant wieczorny 2 - ekran przed otwarciem koperty (mobile 390x844), Spersonalizowany adresat 'Kochani Anna i Tomek', Girlanda swiatel (bokeh) na ciemnym tle wieczornym, Zamknieta koperta (kremowa, klapa w ksztalcie V), Naglowek 'Przyszedl do Was list', Pieczec lakowa z monogramem N&P, Przycisk 'Otworz zaproszenie' (zloty, zaokraglony)

### Community 92 - "Zrzut: wieczorny 1 karta"
Cohesion: 0.43
Nodes (7): reception-hall-1920.webp - bouquet of red roses on black background (desktop, 1920x1282), Red roses on black - low-key photograph, reception-hall-828.webp - bouquet of red roses on black background (mobile, 828x553), rsvp-roses-1920.webp - burgundy watercolor texture (desktop, 1920x1280), Burgundy / deep red colour palette, Burgundy watercolor texture, rsvp-roses-828.webp - burgundy watercolor texture (mobile, 828x552)

### Community 93 - "Zrzut: wieczorny 2 klapka"
Cohesion: 0.38
Nodes (3): choreograph(), clearCues(), computeTimeline()

### Community 94 - "Linki zaproszeń"
Cohesion: 0.33
Nodes (4): Motyw gałązki laurowej/oliwnej na pieczęci, Wytłoczony monogram na pieczęci (widoczna część: '&P'), Seal monogram '&P' (wedding initials), seal-right.png - prawa połówka pieczęci lakowej (kremowy lak)

### Community 95 - "Wejścia i robots.txt"
Cohesion: 0.40
Nodes (6): Zrzut: burgund – animacja, klatka 1 (pękająca pieczęć, mobile), Koronkowa klapa koperty (V), Nagłówek: List miłosny od Natalia & Piotr, 18 · 08 · 2028, Pękająca pieczęć lakowa N&P, Spersonalizowane powitanie gości (Kochani / Anna i Tomek), Wariant kolorystyczny burgund

### Community 96 - "Pieczęć lakowa N&P"
Cohesion: 0.53
Nodes (5): Karta zaproszenia - kremowy papier, cienka podwójna ramka, 'ZAPRASZAMY NA ŚLUB / NATALIA & PIOTR / 18 · 08 · 2028', Burgundowa koperta 'LIST MIŁOSNY OD NATALIA & PIOTR 18 · 08 · 2028', Tło - ciemne, ciepłe zdjęcie sali ze świecami, Wariant kolorystyczny Burgund (koperta bordowa + kremowa karta), Burgund animacja krok 4 - zbliżenie (zrzut ekranu mobilnego ~390x844)

### Community 97 - "Zrzut: animacja karta"
Cohesion: 0.33
Nodes (6): Zrzut makiety: burgund – sekcja kontaktu i stopka (mobile ~390px), Kremowa karta z koronkową ramką na burgundowym tle, Monogram N&P w okręgu, Przycisk "Pokaż kopertę jeszcze raz", Sekcja kontaktowa "Masz pytanie?", Stopka: "Natalia & Piotr" · 18 · 08 · 2028

### Community 98 - "Zrzut: koronka zbliżenie"
Cohesion: 0.53
Nodes (6): Burgund v2 - zbliżenie pieczęci (zrzut makiety koperty), CTA 'OTWÓRZ ZAPROSZENIE', Burgundowa koperta z fakturą płótna, Koronkowe obszycie klapki koperty, Nagłówek 'Kochani' / 'ANNA I TOMEK', Pieczęć lakowa kość słoniowa z monogramem N&P

### Community 99 - "Zrzut: animacja v2 klapka"
Cohesion: 0.53
Nodes (5): Zrzut makiety: wariant wieczorny, krok 1 — karta wysunięta z koperty (mobile ~390px), Karta zaproszenia: Natalia & Piotr, zapraszają na swój ślub, 18.08.2028, Otwarta kremowa koperta z odchyloną klapką, Przycisk CTA "Otwórz zaproszenie" (złota pigułka z poświatą), Spersonalizowane powitanie gości: "Kochani Anna i Tomek,"

### Community 100 - "Świece na cegle 1920"
Cohesion: 0.47
Nodes (6): Girlanda cieplych swiatel bokeh nad koperta, Kremowa koperta z liniami zagiec, Ciemna, ciepla brazowa paleta wieczorna z punktowym swiatlem, Karta zaproszenia wysuwajaca sie z koperty ("Kochani Anna i T..."), Otwarta klapka koperty (trojkatna, uniesiona do gory), Zrzut: wariant wieczorny, krok 2 - otwarta klapka (mobile ~390px)

### Community 101 - "Świece na cegle 828"
Cohesion: 0.40
Nodes (5): Niezatwierdzony skrypt dev:lan w package.json, Task 10: generator QR z CSV w terminalu (zastąpiony przez Task 14), Task 14: panel — linki, QR, raport i eksport CSV (siteBase, qrSvg, qrZip, toCsv), QR generowane w przeglądarce (qrcode, ZIP fflate, QR stołowy /?g=), Raport do druku A4 (@media print) i eksport CSV (UTF-8 BOM, separator ;)

### Community 102 - "Koronka klapy"
Cohesion: 0.67
Nodes (4): eventLink(), inviteLink(), isLocalHost(), siteBase()

### Community 103 - "Cień pieczęci (png)"
Cohesion: 0.40
Nodes (5): seal.png - ivory wax seal asset (N&P), Envelope wax seal (intro), N&P monogram, N&P monogram, Olive branch motif

### Community 104 - "Cień pieczęci (webp)"
Cohesion: 0.60
Nodes (5): Mockup burgund – animacja, klatka 3: karta wysunięta z koperty (mobile 390x844), Burgundowa koperta z napisem "List miłosny od Natalia & Piotr", Karta zaproszenia – "Zapraszamy na ślub" Natalia & Piotr, 18 · 08 · 2028, Otwarta koronkowa klapka koperty (burgundowa koronka), Tło – przyciemnione zdjęcie sali ze świecami

### Community 105 - "Tekstura gipsówki"
Cohesion: 0.50
Nodes (5): Zrzut: burgund koronka zbliżenie (close-up of burgundy envelope with lace flap edge and wax seal), Burgundowe tło koperty z drobną teksturą płótna/papieru, Koronkowa krawędź klapy koperty (dusty-rose embossed lace trim running diagonally along the flap edge), Napis z imionami "ANNA I ..." (spaced uppercase serif lettering, ivory, top of envelope), Pieczęć lakowa w kolorze kości słoniowej z monogramem N& i gałązką (ivory wax seal, partially visible at bottom right)

### Community 106 - "Tekstura koronki"
Cohesion: 0.60
Nodes (5): Burgund v2 - animacja na telefonie: otwarta klapka (zrzut), Karta zaproszenia wysuwająca się z koperty, Burgundowa koperta z teksturą lnu, Otwarta klapka koperty z koronkowym brzegiem, Rozmyte ciepłe tło (bokeh sali)

### Community 107 - "Tekstura lnu"
Cohesion: 0.50
Nodes (4): Protokół API Apps Script (GET invitation/photos, POST text/plain rsvp/photo), Task 4: klient API z atrapą (createApi, ApiError, timeout 15 s), API panelu: POST action=admin (login, list, save, delete, history), Atrapa API w trybie deweloperskim (?z=K7M2PQX, ?z=ABCD234, ?sample=1)

### Community 108 - "Tekstura papieru"
Cohesion: 0.50
Nodes (3): candles-brick-1920.webp - background photo: five lit candles on brass candlesticks against a red brick wall (1920px wide), Brass candlesticks with white taper candles, Exposed red brick wall texture

### Community 109 - "Odtwarzacz timeline"
Cohesion: 0.67
Nodes (3): Candles Against Brick Wall Photo (828px), Exposed Red Brick Wall Backdrop, Five Lit White Candles in Brass Candlesticks

### Community 110 - "Cień koronki klapy"
Cohesion: 0.67
Nodes (3): flap-lace.webp (lace trim asset), Envelope Flap Lace Edge, Scalloped Lace Trim (dusty rose)

### Community 113 - "Okruchy pieczęci 3"
Cohesion: 1.00
Nodes (3): Dried gypsophila / baby's breath bouquet photo - warm beige-cream palette, soft focus, empty left half for text overlay (background photo), flowers-paper-1920.webp - dried gypsophila bouquet on cream paper (1920px wide), flowers-paper-828.webp - dried gypsophila bouquet on cream paper (828px wide, mobile)

### Community 114 - "Okruchy pieczęci 4"
Cohesion: 1.00
Nodes (3): lace-1-1920.webp - white floral lace texture (1920px wide), White floral lace texture - roses and leaves on mesh net, dark backing visible through openwork (likely lace flap / overlay texture), lace-1-828.webp - white floral lace texture (828px wide, mobile)

### Community 115 - "Koronka ceremonii"
Cohesion: 1.00
Nodes (3): Burgundy / wine-red woven linen texture - uniform fine weave, slight vignette (likely envelope or page background surface), linen-1920.webp - burgundy linen cloth texture (1920px wide, portrait), linen-828.webp - burgundy linen cloth texture (828px wide, mobile, portrait)

### Community 116 - "showModal w teście"
Cohesion: 1.00
Nodes (3): paper-1920.webp - cream recycled paper texture (desktop, portrait 1920x2711), Cream recycled paper texture (fibre flecks), paper-828.webp - cream recycled paper texture (mobile, 828 px wide)

## Ambiguous Edges - Review These
- `Przygaszony nagłówek nad kopertą (odczyt niepewny: 'Przyszedł do Was list')` → `Makieta wariantu wieczornego 2 — intro z kopertą i pieczęcią (telefon ~390 px)`  [AMBIGUOUS]
  design/mockups/zrzuty/wieczorny-2-pieczec.png · relation: references
- `Czesciowo widoczny czerwony napis kaligraficzny na karcie (przyciety / w trakcie animacji)` → `Koperta z otwarta klapka (kremowy papier, trojkatna klapka uniesiona do gory)`  [AMBIGUOUS]
  design/mockups/zrzuty/wieczorny-1-klapka.png · relation: references
- `Lakowa pieczec z monogramem (peknieta)` → `Przycisk "Otworz zaproszenie"`  [AMBIGUOUS]
  design/mockups/zrzuty/wieczorny-1-po.png · relation: conceptually_related_to
- `reception-hall-1920.webp - bouquet of red roses on black background (desktop, 1920x1282)` → `rsvp-roses-1920.webp - burgundy watercolor texture (desktop, 1920x1280)`  [AMBIGUOUS]
  public/img/reception-hall-1920.webp · relation: conceptually_related_to
- `Nagłówek 'Kochani' / 'ANNA I TOMEK'` → `Pieczęć lakowa kość słoniowa z monogramem N&P`  [AMBIGUOUS]
  design/mockups/zrzuty/burgund-v2-pieczec-zblizenie.jpg · relation: conceptually_related_to

## Knowledge Gaps
- **199 isolated node(s):** `RFC-5545`, `bezier() — krzywa cubic-bezier do próbkowania ruchu karty`, `flapCast() — cień podnoszonej klapki (canvas)`, `laceRing() — ząbkowana maska koronkowej ramki kontaktu`, `seams() — szwy skrzydełek koperty (SVG)` (+194 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 518 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Koperta: FLIP i timeline` to `Makieta Burgund (HTML)`, `Apps Script: endpointy admina`, `Formularz RSVP i teksty`, `Panel admina: start i widoki`, `Deploy GitHub Actions`, `Testy aplikacji gościa`, `Apps Script: logika`, `Panel: DOM i widok QR`, `Koperta: montaż i animacja`, `Galeria: skalowanie zdjęć`, `Mock API i testy klienta`, `Specyfikacja panelu admina`, `Panel: montaż i sesja`, `Skrypt bake zasobów`, `Zaplecze Apps Script (README)`, `Storyboard animacji v2`, `Zrzut: animacja v2 360x740`, `Zrzut: program v2 komputer`, `Zrzut: koperta v2 768`, `Zrzut: koperta burgund`, `Koronka klapy`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `renderPage()` (e.g. with `setRsvp()` and `setVisible()`) actually correct?**
  _`renderPage()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `RFC-5545`, `bezier() — krzywa cubic-bezier do próbkowania ruchu karty`, `flapCast() — cień podnoszonej klapki (canvas)` to the rest of the system?**
  _199 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `API panelu admina` be split into smaller, more focused modules?**
  _Cohesion score 0.05499735589635114 - nodes in this community are weakly interconnected._
- **Why does `createApi()` connect `Makieta Burgund (HTML)` to `Apps Script: logika`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Przygaszony nagłówek nad kopertą (odczyt niepewny: 'Przyszedł do Was list')` and `Makieta wariantu wieczornego 2 — intro z kopertą i pieczęcią (telefon ~390 px)`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._
- **What is the exact relationship between `Czesciowo widoczny czerwony napis kaligraficzny na karcie (przyciety / w trakcie animacji)` and `Koperta z otwarta klapka (kremowy papier, trojkatna klapka uniesiona do gory)`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._