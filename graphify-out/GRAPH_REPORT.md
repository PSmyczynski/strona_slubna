# Graph Report - strona_weselna  (2026-12-10)

## Corpus Check
- 110 files · ~148,621 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1626 nodes · 3647 edges · 68 communities (63 shown, 5 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 169 edges (avg confidence: 0.87)
- Token cost: 198,831 input · 0 output

## Community Hubs (Navigation)
- Planer: wyliczenia i CSV
- Start aplikacji i konfiguracja
- Apps Script: Code.js
- API panelu i atrapa
- Makiety wyglądu (burgund)
- Galeria i API gościa
- Klient API strony
- Apps Script: Logic.js
- Generatory pieczęci i koronki
- Zależności i kody QR
- Strona DJ-a
- Wdrożenie GitHub Pages
- Edytor planu sali
- Kalendarz i odliczanie
- Zaplecze: właściwości i arkusz
- Panel: DOM, okna, QR
- Panel: start i sesja
- Dzień wesela (moduły)
- Teksty panelu i ustawienia
- Rzut sali i znaczniki
- Meta, ikony i Vite
- Przybliżanie planu sali
- Podsumowanie, raport, CSV gości
- Animacja koperty (FLIP)
- Testy formularza i raportu
- Lista gości i linki
- Panel: mountAdmin
- Formatowanie i mapy
- Render sekcji strony
- Kontrola nakładania (koperta)
- Panel: logowanie i bezpieczeństwo
- Kontrola nakładania (makiety)
- Projekt panelu (2026-12-06)
- RSVP: model i teksty
- Geometria koperty
- Atrapa Apps Script w testach
- Typy panelu
- Formularz RSVP
- Konfiguracja TypeScript
- Testy Apps Script
- Sloty osób i limity
- Wypiekanie tekstur
- Obrazy do udostępniania
- Etapy strony: sekcje
- Koperta: montaż i otwarcie
- Plan wdrożenia strony
- Etapy strony: plan
- Projekt wyglądu i anty-cele
- Etapy: dzień i poprawiny
- Interfejs AdminApi
- Weryfikacja i stos
- Planer: spec wyliczeń
- Koperta: budowa DOM
- Rozsadzanie gości
- Raport prac i decyzje
- Testy startu aplikacji
- Setup.js (menu arkusza)
- Wersjonowane dokumenty JSON
- Etapy: plan sali i DJ
- Testy edytora sali
- Dopasowanie powitania
- Testy formularza RSVP
- Testy koperty
- Planer: widok (spec)
- Odtwarzacz animacji

## God Nodes (most connected - your core abstractions)
1. `vitest` - 52 edges
2. `createHallView()` - 44 edges
3. `renderPage()` - 35 edges
4. `mountAdmin()` - 34 edges
5. `AdminInvitation` - 34 edges
6. `createPlannerView()` - 34 edges
7. `mountGallery()` - 25 edges
8. `h()` - 24 edges
9. `AdminError` - 24 edges
10. `startApp()` - 24 edges

## Surprising Connections (you probably didn't know these)
- `Raport i eksport CSV (Excel)` --semantically_similar_to--> `Ochrona przed wstrzyknięciem formuł w arkuszu`  [INFERRED] [semantically similar]
  docs/INSTRUKCJA.md → apps-script/README.md
- `Wejścia na stronę (/, /?z=KOD, /?g=KOD, /admin/)` --conceptually_related_to--> `Task 3: tryb wejścia z URL (parseEntry, normalizeCode)`  [INFERRED]
  README.md → docs/superpowers/plans/2026-12-06-strona-slubna.md
- `Publikacja na GitHub Pages (deploy.yml: npm ci → test → build → dist/)` --conceptually_related_to--> `Task 11: wdrożenie (deploy.yml, robots.txt) i instrukcja dla pary`  [INFERRED]
  README.md → docs/superpowers/plans/2026-12-06-strona-slubna.md
- `Panel administratora (admin/index.html)` --shares_data_with--> `Plan sali (dokument w A1)`  [INFERRED]
  admin/index.html → apps-script/README.md
- `Zakładki panelu (Podsumowanie, Goście, Odpowiedzi, Raport)` --references--> `Panel administratora (admin/index.html)`  [INFERRED]
  docs/INSTRUKCJA.md → admin/index.html

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Przebieg otwarcia koperty Burgund v2 (open → layout → choreography → finish → reveal)** — design_mockups_burgund_open, design_mockups_burgund_layout, design_mockups_burgund_choreography, design_mockups_burgund_bezier, design_mockups_burgund_finish, design_mockups_burgund_reveal [EXTRACTED 1.00]
- **Kierunki makiet zaproszenia (Sklepienie, Żyrandol, Burgund v1, Burgund v2)** — design_mockups_readme_odslona_1_sklepienie, design_mockups_readme_odslona_2_zyrandol, design_mockups_readme_burgund_v1, design_mockups_readme_burgund_v2 [EXTRACTED 1.00]
- **Kolejność realizacji panelu: Task 12 → 13 → 14 → 11** — docs_superpowers_plans_2026_12_06_strona_slubna_task12_zaplecze_panelu, docs_superpowers_plans_2026_12_06_strona_slubna_task13_panel_front, docs_superpowers_plans_2026_12_06_strona_slubna_task14_panel_qr_raport, docs_superpowers_plans_2026_12_06_strona_slubna_task11_wdrozenie [EXTRACTED 1.00]
- **Zestaw wypalonych zasobów pieczęci (outs + seal-meta.json)** — design_assets_src_seal_generator_seal_png, design_assets_src_seal_generator_seal_shadow_png, design_assets_src_seal_generator_seal_left_png, design_assets_src_seal_generator_seal_right_png, design_assets_src_seal_generator_seal_crumbs, design_assets_src_seal_generator_seal_meta_json [EXTRACTED 1.00]
- **Potok generowania pieczęci: obrys → odcisk stempla → relief → mapa wysokości → oświetlenie → pęknięcie** — design_assets_src_seal_generator_rmain, design_assets_src_seal_generator_rfull, design_assets_src_seal_generator_edt, design_assets_src_seal_generator_stamp_impression, design_assets_src_seal_generator_relief, design_assets_src_seal_generator_height_map, design_assets_src_seal_generator_lighting, design_assets_src_seal_generator_crack [EXTRACTED 1.00]
- **Bezpieczeństwo dostępu do panelu: hasło, token, odzyskanie, publiczny Web App** — docs_superpowers_plans_2026_12_06_strona_slubna_token_sesji_admin, docs_superpowers_specs_2026_12_06_panel_administratora_design_podejscie_haslo_apps_script, docs_superpowers_specs_2026_12_06_panel_administratora_design_odzyskanie_dostepu, docs_superpowers_specs_2026_12_06_panel_administratora_design_web_app_anonimowy [INFERRED 0.85]
- **Potok pieczęci v2: generator → wypalone pliki → geometria w makiecie** — design_mockups_readme_bake_mjs, design_mockups_readme_pliki_pieczeci, design_mockups_readme_pieczec_v2, design_mockups_burgund_seal [INFERRED 0.85]
- **Wypalone zasoby intro koperty: koronka klapki + pieczęć na burgundowym lnie** — design_assets_src_lace_generator_flap_lace_webp, design_assets_src_lace_generator_flap_lace_shadow_webp, design_assets_src_seal_generator_seal_png, design_assets_src_seal_generator_seal_left_png, design_assets_src_seal_generator_seal_right_png, design_assets_src_seal_generator_wine_linen_background [INFERRED 0.85]
- **Synchronizacja konfiguracji wedding.json ↔ Apps Script** — docs_instrukcja_site_url, apps_script_readme_site_url, docs_instrukcja_rsvp_deadline, apps_script_readme_rsvp_deadline, apps_script_readme_wedding_date, docs_instrukcja_api_url [EXTRACTED 1.00]
- **Przepływ galerii zdjęć gości** — apps_script_readme_photos_folder_id, apps_script_readme_event_code, apps_script_readme_zdjecia_sheet, apps_script_readme_photo_token_secret, apps_script_readme_photo_list_cache, apps_script_readme_upload_id_dedup, apps_script_readme_drive_reconcile [EXTRACTED 1.00]
- **Uwierzytelnianie panelu administratora** — admin_index_admin_panel_page, apps_script_readme_admin_session, apps_script_readme_admin_password_hash, apps_script_readme_wesele_menu [EXTRACTED 1.00]
- **Wersjonowane dokumenty JSON w arkuszu z ochroną przed nadpisaniem (plan sali i planer)** — docs_superpowers_specs_2026_12_09_etapy_strony_design_wersjonowany_dokument_planu, docs_superpowers_plans_2026_12_09_etapy_strony_hallversionok, docs_superpowers_specs_2026_12_10_planer_budzet_design_podejscie_a_json_z_wersja, docs_superpowers_plans_2026_12_10_planer_budzet_saveversioneddoc, docs_superpowers_plans_2026_12_10_planer_budzet_commit_funkcja [INFERRED 0.95]
- **Przepływ danych dnia wesela: getDay → DayInfo → miejsce, wyszukiwarka, Jam** — docs_superpowers_plans_2026_12_09_etapy_strony_buildday, docs_superpowers_specs_2026_12_09_etapy_strony_design_dayinfo, docs_superpowers_plans_2026_12_09_etapy_strony_task3_moduly_dnia, docs_superpowers_plans_2026_12_09_etapy_strony_matchguests, docs_superpowers_specs_2026_12_09_etapy_strony_design_kod_osobisty_vs_wydarzenia [EXTRACTED 1.00]
- **Wyliczenia budżetu planera z RSVP** — docs_superpowers_plans_2026_12_10_planer_budzet_headcount, docs_superpowers_plans_2026_12_10_planer_budzet_totals_itemcost, docs_superpowers_plans_2026_12_10_planer_budzet_deadlines, docs_superpowers_specs_2026_12_10_planer_budzet_design_sposob_liczenia_kosztu, docs_superpowers_specs_2026_12_10_planer_budzet_design_kwoty_w_groszach [EXTRACTED 1.00]

## Communities (68 total, 5 thin omitted)

### Community 0 - "Planer: wyliczenia i CSV"
Cohesion: 0.06
Nodes (62): csvTable(), field(), budgetCsv(), csvZl(), Deadline, deadlines(), EMPTY_PLANNER, fmtZl() (+54 more)

### Community 1 - "Start aplikacji i konfiguracja"
Cohesion: 0.06
Nodes (46): envelope(), Lookup, lookup(), markNoindex(), startApp(), apply(), day(), down() (+38 more)

### Community 2 - "Apps Script: Code.js"
Cohesion: 0.12
Nodes (63): adminDelete_(), adminHallImage_(), adminHallSave_(), adminHistory_(), adminList_(), adminLogin_(), adminPlannerSave_(), adminSave_() (+55 more)

### Community 3 - "API panelu i atrapa"
Cohesion: 0.06
Nodes (18): adminApiAvailable(), createAdminApi(), op(), errorKind(), lazyMockAdminApi(), mk(), unavailableAdminApi(), fail() (+10 more)

### Community 4 - "Makiety wyglądu (burgund)"
Cohesion: 0.05
Nodes (60): burgund.html — makieta „Burgund” v2, bezier() — krzywa cubic-bezier do próbkowania ruchu karty, choreography() — choreografia otwarcia (Web Animations API), deckle() — maska postrzępionego brzegu papieru czerpanego, finish() — podmiana karty na stronę, flapCast() — cień podnoszonej klapki (canvas), Pierwszy ekran strony (#start) — wzór karty w kopercie, laceRing() — ząbkowana maska koronkowej ramki kontaktu (+52 more)

### Community 5 - "Galeria i API gościa"
Cohesion: 0.07
Nodes (39): Api, Photo, AppOptions, galleryCopy, button(), h(), mountGallery(), closeBox() (+31 more)

### Community 6 - "Klient API strony"
Cohesion: 0.06
Nodes (27): createApi(), post(), query(), unwrap(), drivePhoto(), errorKind(), lazyMockApi(), newUploadId() (+19 more)

### Community 7 - "Apps Script: Logic.js"
Cohesion: 0.06
Nodes (19): adminCells(), isInt(), isNum(), isObj(), normalizeEventCode(), parseFlag(), photoAccessOk(), plannerDate_() (+11 more)

### Community 8 - "Generatory pieczęci i koronki"
Cohesion: 0.08
Nodes (42): lace-generator.html — Generator koronki klapki, boxBlur() (koronka), drawBand() — maska pasa z ząbkami, flap-lace-shadow.webp, flap-lace.webp, Ornament koronki: ząbki, linie przy krawędzi, dziurki, pikoty, Kolor nici #78242E (ton koperty), Zdjęcie koronki Unsplash photo-1627012898015 (+34 more)

### Community 9 - "Zależności i kody QR"
Cohesion: 0.06
Nodes (41): dependencies, fflate@^0.8.3, @fontsource/cormorant-garamond@^5.3.0, @fontsource/great-vibes@^5.3.0, @fontsource/italiana@^5.3.0, qrcode@^1.5.4, devDependencies, jsdom@^27.4.0 (+33 more)

### Community 10 - "Strona DJ-a"
Cohesion: 0.10
Nodes (23): createDjApi(), op(), DjApi, DjError, DjErrorKind, DjSong, lazyMockDjApi(), message() (+15 more)

### Community 11 - "Wdrożenie GitHub Pages"
Cohesion: 0.06
Nodes (32): runs-on, steps, concurrency, cancel-in-progress, group, environment, needs, runs-on (+24 more)

### Community 12 - "Edytor planu sali"
Cohesion: 0.17
Nodes (31): dropSeats(), createHallView(), addMarker(), addTable(), askOther(), ok(), byKey(), chairState() (+23 more)

### Community 13 - "Kalendarz i odliczanie"
Cohesion: 0.12
Nodes (24): RFC-5545, AfterParty, WeddingConfig, CalendarEvent, dayStamp(), fold(), googleCalendarUrl(), icsDataUrl() (+16 more)

### Community 14 - "Zaplecze: właściwości i arkusz"
Cohesion: 0.08
Nodes (28): Backend Apps Script + Arkusz Google, DJ_KEY, EVENT_CODE (wspólny kod wydarzenia), Zakładka Piosenki (prośby dla DJ-a), RSVP_DEADLINE, Właściwości skryptu, SITE_URL, Wdrożenie jako aplikacja internetowa (/exec) (+20 more)

### Community 15 - "Panel: DOM, okna, QR"
Cohesion: 0.12
Nodes (21): Attrs, Child, fmtDate(), fold(), h(), closeAllModals(), confirmModal(), Modal (+13 more)

### Community 16 - "Panel: start i sesja"
Cohesion: 0.11
Nodes (17): downloadBlob(), currentView(), Data, mountAdminUnavailable(), boot(), flush(), inv, tick() (+9 more)

### Community 17 - "Dzień wesela (moduły)"
Cohesion: 0.17
Nodes (19): DayInfo, button(), cache, h(), head(), loadDay(), matchGuests(), mountJam() (+11 more)

### Community 18 - "Teksty panelu i ustawienia"
Cohesion: 0.15
Nodes (17): adminErrorText(), nInvitations(), nPersons(), nSeats(), t, renderLogin(), isJamUrl(), renderSettings() (+9 more)

### Community 19 - "Rzut sali i znaczniki"
Cohesion: 0.15
Nodes (19): clamp01(), imageSize(), MARKER_KINDS, s(), HallMarker, Table, dayCopy, CHAIR_GAP (+11 more)

### Community 20 - "Meta, ikony i Vite"
Cohesion: 0.15
Nodes (16): esc(), headTags(), meta(), ICONS, pageDescription(), pageTitle(), sampleDataProblem(), SHARE_IMAGE (+8 more)

### Community 21 - "Przybliżanie planu sali"
Cohesion: 0.13
Nodes (13): attachZoom(), set(), toUnits(), zoomAround(), clampView(), clampZoom(), panBy(), View (+5 more)

### Community 22 - "Podsumowanie, raport, CSV gości"
Cohesion: 0.16
Nodes (15): CSV_HEADER, toCsv(), afterPartyNames(), InvitationStatus, invitationStatus(), personCount(), personsWith(), summarize() (+7 more)

### Community 23 - "Animacja koperty (FLIP)"
Cohesion: 0.15
Nodes (14): applyFlip(), flipCss(), FlipTransform, flipTransform(), Rect, Cast, endTime(), INTRO (+6 more)

### Community 24 - "Testy formularza i raportu"
Cohesion: 0.09
Nodes (12): vitest, inv(), resp, slots(), A, B, blobs, C (+4 more)

### Community 25 - "Lista gości i linki"
Cohesion: 0.15
Nodes (11): eventLink(), inviteLink(), isLocalHost(), siteBase(), AdminInvitation, filterInvitations(), GuestFilter, guestRow() (+3 more)

### Community 26 - "Panel: mountAdmin"
Cohesion: 0.28
Nodes (22): mountAdmin(), boot(), copyLink(), downloadZip(), guard(), logout(), openForm(), paint() (+14 more)

### Community 27 - "Formatowanie i mapy"
Cohesion: 0.16
Nodes (16): appleMapsUrl(), longDate(), mapsUrl(), parts(), weekdayDate(), applyMask(), attachLaceRing(), update() (+8 more)

### Community 28 - "Render sekcji strony"
Cohesion: 0.17
Nodes (17): bindOrphans(), calendarLinks(), h(), paragraphs(), parkingLine(), photo(), renderPage(), dayMonth() (+9 more)

### Community 29 - "Kontrola nakładania (koperta)"
Cohesion: 0.12
Nodes (19): browser, check(), connect(), cross(), evaluate(), events, here, inTri() (+11 more)

### Community 30 - "Panel: logowanie i bezpieczeństwo"
Cohesion: 0.11
Nodes (16): Panel administratora (admin/index.html), ADMIN_PASSWORD_SALT/HASH + ADMIN_TOKEN_SECRET, Sesje panelu (14 dni, blokada po 5 próbach), Wesele → Uzgodnij zdjęcia z Dyskiem, JAM_URL (Spotify Jam), Zakładka Odpowiedzi (Aktualna TAK/NIE), PHOTO_TOKEN_SECRET (token usuwania zdjęcia), PHOTOS_FOLDER_ID (+8 more)

### Community 31 - "Kontrola nakładania (makiety)"
Cohesion: 0.13
Nodes (17): browser, check(), cross(), evaluate(), events, here, inTri(), pending (+9 more)

### Community 32 - "Projekt panelu (2026-12-06)"
Cohesion: 0.16
Nodes (11): Niezatwierdzony skrypt dev:lan w package.json, 8 stałych slotów osób (Osoba 1…8 ↔ p1…p8), Task 10: generator QR z CSV w terminalu (zastąpiony przez Task 14), Task 13: panel — logowanie, goście, podsumowanie, odpowiedzi (createAdminApi, summarize, sloty), Task 14: panel — linki, QR, raport i eksport CSV (siteBase, qrSvg, qrZip, toCsv), Anty-cele panelu (wyciek listy gości, utrata dostępu, odpięcie odpowiedzi, utrata danych, kod panelu u gości), Odzyskanie dostępu: Ustaw hasło panelu / Wyloguj wszystkie urządzenia, Panel administratora — projekt (spec) (+3 more)

### Community 33 - "RSVP: model i teksty"
Cohesion: 0.25
Nodes (14): Invitation, copy, Copy, RsvpOptions, attendingCount(), initialState(), isClosed(), isInt() (+6 more)

### Community 34 - "Geometria koperty"
Cohesion: 0.17
Nodes (17): clamp(), computeGeometry(), CRUMB_POS, CRUMBS, EnvelopeBox, envelopeBox(), FLAP_TIP, Geometry (+9 more)

### Community 35 - "Atrapa Apps Script w testach"
Cohesion: 0.11
Nodes (3): setup(), mkSheet(), sandbox

### Community 36 - "Typy panelu"
Cohesion: 0.21
Nodes (9): AdminErrorKind, HallDoc, HistoryEntry, PlannerPayment, HallViewOptions, Hall, RsvpResponse, Seat (+1 more)

### Community 37 - "Formularz RSVP"
Cohesion: 0.26
Nodes (18): telHref(), h(), mountRsvp(), focusHeading(), show(), showClosed(), showForm(), afterPartyQuestion() (+10 more)

### Community 38 - "Konfiguracja TypeScript"
Cohesion: 0.11
Nodes (17): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+9 more)

### Community 39 - "Testy Apps Script"
Cohesion: 0.14
Nodes (3): Row, inv, sandbox

### Community 40 - "Sloty osób i limity"
Cohesion: 0.19
Nodes (9): logic, addPersonSlot(), removePersonSlot(), slotHasAnswer(), AdminInvitationInput, GuestFormOptions, renderGuestForm(), MAX_NAME (+1 more)

### Community 41 - "Wypiekanie tekstur"
Cohesion: 0.14
Nodes (12): bake(), browser, candidates, events, here, loaded(), outDir, pending (+4 more)

### Community 42 - "Obrazy do udostępniania"
Cohesion: 0.16
Nodes (12): browser, connect(), evaluate(), events, here, navigate(), out, pending (+4 more)

### Community 43 - "Etapy strony: sekcje"
Cohesion: 0.18
Nodes (9): EntryMode, PageOptions, Mode, SectionContext, stageSections(), today, addDays(), Stage (+1 more)

### Community 44 - "Koperta: montaż i otwarcie"
Cohesion: 0.24
Nodes (14): fadeOut(), mountEnvelope(), finish(), layout(), onResize(), open(), pocketRect(), quickExit() (+6 more)

### Community 45 - "Plan wdrożenia strony"
Cohesion: 0.19
Nodes (14): Kod zaproszenia: 7 znaków z alfabetu ABCDEFGHJKLMNPQRSTUVWXYZ23456789, Plan wdrożenia strony ślubnej Natalii i Piotra, Protokół API Apps Script (GET invitation/photos, POST text/plain rsvp/photo), Task 12: zaplecze panelu (hashPassword, makeToken/verifyToken, op login/list/save/delete/history), Task 2: szkielet projektu, tokeny wyglądu, WeddingConfig i loadConfig, Task 3: tryb wejścia z URL (parseEntry, normalizeCode), Task 4: klient API z atrapą (createApi, ApiError, timeout 15 s), Task 7: formularz RSVP (validate, normalize, isClosed, mountRsvp) (+6 more)

### Community 46 - "Etapy strony: plan"
Cohesion: 0.15
Nodes (12): Etapy strony — plan wdrożenia, Review Focus etapów (granica dnia Warsaw, awaria API, konflikt planu, odmowy), Task 0: Kontrakt (typy, config, etap, krzesła), Task 2: Strona gościa — etapy, sekcje, RSVP poprawin, Task 6: Scalenie i weryfikacja, Planer (budżet i zadania) — plan wdrożenia, Etapy strony (przed / wesele / poprawiny / po) — projekt, Podgląd etapów ?dzien=RRRR-MM-DD (tylko DEV) (+4 more)

### Community 47 - "Projekt wyglądu i anty-cele"
Cohesion: 0.19
Nodes (12): Global Constraints (polski UI, 2028-08-18, sala Sarah, makieta burgund v2 źródłem prawdy, koszt zero), Task 1: makieta wariantu wieczornego przy świecach → burgund.html v2, Task 6: strona informacyjna i składanie aplikacji (visibleSections, countdown, startApp), Task 9: galeria zdjęć (resizeToJpeg, uploadQueue, mountGallery, photoAccessOk), Anty-cele (wygląd jak strona sali lub szablon, obcy widzi listę gości, starszy telefon, irytująca animacja), Arkusz Google: Zaproszenia, Odpowiedzi, Podsumowanie, Galeria zdjęć od gości (Dysk Google, link wydarzeniowy ze stołów), Kierunek wyglądu: klimat wnętrza sali (cegła/terakota, stare złoto, świece, pieczęć woskowa) (+4 more)

### Community 48 - "Etapy: dzień i poprawiny"
Cohesion: 0.20
Nodes (10): buildDay(doc, people, opts) → DayInfo, seatablePeople — osoby do posadzenia (Logic.js i panel), Task 4: Panel — poprawiny, plan sali, ustawienia, validJamUrl(s) — tylko https open.spotify.com / spotify.link, DayInfo (hall, mine, directory, jamUrl) — kontrakt GET ?action=day, Flaga „Poprawiny” w zaproszeniu (afterParty), Model planu sali (Hall, Table, SeatRef, Seat), seatPositions(table) — położenie krzeseł wspólne dla strony i panelu (+2 more)

### Community 50 - "Weryfikacja i stos"
Cohesion: 0.21
Nodes (12): Weryfikacja: 408 testów, check:envelope (19 rozmiarów × 3 warianty), Lighthouse 92 / dostępność 100, Stos: Node 26 LTS, Vite 6, TypeScript 5 strict, Vitest + jsdom, CSS/WAAPI bez GSAP, Apps Script V8, qrcode, Task 11: wdrożenie (deploy.yml, robots.txt) i instrukcja dla pary, Wejście ogólne / — tylko informacje, bez RSVP i bez wyszukiwania gości, robots.txt: User-agent * / Allow /, BASE_PATH — ścieżka bazowa (vite.config.ts), npm run check:envelope (tools/overlap-check.mjs) — kontrola układu koperty, Publikacja na GitHub Pages (deploy.yml: npm ci → test → build → dist/) (+4 more)

### Community 51 - "Planer: spec wyliczeń"
Cohesion: 0.21
Nodes (10): csvTable — BOM, ;, CRLF i neutralizacja formuł, deadlines(doc, today), headcount(invs) — liczba gości do wyliczeń, parseZl / fmtZl — parsowanie i formatowanie złotych, Review Focus planera (parseZl, błąd zapisu, podwójny klik, update, CSV), Task 3: Wyliczenia, lista startowa i CSV, itemCost / itemPaid / totals — wyliczenia budżetu, Eksport CSV budżetu i zadań (+2 more)

### Community 52 - "Koperta: budowa DOM"
Cohesion: 0.26
Nodes (9): buildEnvelope(), img(), q(), BuildOptions, EnvelopeParts, EnvelopeOptions, NO_INERT, px() (+1 more)

### Community 53 - "Rozsadzanie gości"
Cohesion: 0.24
Nodes (9): Assignments, assignSeat(), same(), seatablePeople(), SeatablePerson, SeatStatus, inv(), slots() (+1 more)

### Community 54 - "Raport prac i decyzje"
Cohesion: 0.20
Nodes (6): Kroki do wykonania przez parę (adres strony, wedding.json, zaplecze Google, publikacja), Niesprawdzone lokalnie: Safari/iPhone, prawdziwe Google (CacheService, kosz Dysku), obciążenie w dniu wesela, Raport z budowy strony ślubnej (stan na 7.12.2026), Review Focus (Safari 15 i przeglądarki wbudowane, zniekształcony kod w URL, podwójne „Wyślij”, Apps Script nie odpowiada, flagi TAK), Task 5: koperta i animacja otwarcia (mountEnvelope, hasSeenEnvelope, „Pomiń”), Przepływ gościa: koperta z pieczęcią N & P → animacja → strona → RSVP → podziękowanie

### Community 55 - "Testy startu aplikacji"
Cohesion: 0.20
Nodes (5): anna, broken, config, seal(), waitFor()

### Community 56 - "Setup.js (menu arkusza)"
Cohesion: 0.29
Nodes (6): buildSummary_(), createSheets(), ensureSheet_(), logoutAllDevices(), newSecret_(), setAdminPassword()

### Community 57 - "Wersjonowane dokumenty JSON"
Cohesion: 0.29
Nodes (7): hallVersionOk(stored, incoming), readJsonDoc_ / saveVersionedDoc_ — wspólny zapis wersjonowanych dokumentów, Task 1: Serwer — validatePlannerDoc, plannerGet / plannerSave, Task 2: Typy, API panelu i atrapa, validatePlannerDoc(doc) w Logic.js, PlannerDoc (budget, items, tasks, version), Research trackerów budżetu weselnego (The Knot, Zola, Joy)

### Community 58 - "Etapy: plan sali i DJ"
Cohesion: 0.24
Nodes (8): matchGuests(dir, q) — wyszukiwanie bez diakrytyków, Task 1: Apps Script — dzień, piosenki, plan sali, ustawienia, poprawiny, Task 3: Moduły dnia wesela (mountSeat, mountSongs, mountJam, renderHall), Task 5: Strona DJ-a, validateHallDoc(doc) — walidacja planu sali, Prośby o piosenki (tylko w dniu wesela), Strona DJ-a /dj/?k=KOD_DJ, Wyszukiwarka gości po imieniu (QR ze stołu)

### Community 59 - "Testy edytora sali"
Cohesion: 0.27
Nodes (5): doc(), flush(), invs, mount(), tick()

### Community 60 - "Dopasowanie powitania"
Cohesion: 0.42
Nodes (9): canvas(), capsWidth(), extraGap(), fitGreeting(), apply(), fontOf(), measure(), RESET (+1 more)

### Community 61 - "Testy formularza RSVP"
Cohesion: 0.24
Nodes (5): contact, fillValid(), mount(), pick(), radio()

### Community 62 - "Testy koperty"
Cohesion: 0.33
Nodes (3): base, hasSeenEnvelope(), markEnvelopeSeen()

### Community 63 - "Planer: widok (spec)"
Cohesion: 0.29
Nodes (5): createPlannerView(o) → { el, update(invs) }, starterDoc(weddingDate, today, newId), Task 4: Widok „Planer” i podpięcie w panelu, Lista startowa kategorii i zadań, Zakładka „Planer” (#planer) w panelu

## Knowledge Gaps
- **33 isolated node(s):** `bezier() — krzywa cubic-bezier do próbkowania ruchu karty`, `flapCast() — cień podnoszonej klapki (canvas)`, `laceRing() — ząbkowana maska koronkowej ramki kontaktu`, `seams() — szwy skrzydełek koperty (SVG)`, `tick() — odliczanie do 18.08.2028, 15:00 CEST` (+28 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 439 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `Testy formularza i raportu` to `Planer: wyliczenia i CSV`, `Start aplikacji i konfiguracja`, `API panelu i atrapa`, `Galeria i API gościa`, `Klient API strony`, `Zależności i kody QR`, `Strona DJ-a`, `Kalendarz i odliczanie`, `Panel: DOM, okna, QR`, `Panel: start i sesja`, `Dzień wesela (moduły)`, `Teksty panelu i ustawienia`, `Rzut sali i znaczniki`, `Meta, ikony i Vite`, `Przybliżanie planu sali`, `Podsumowanie, raport, CSV gości`, `Animacja koperty (FLIP)`, `Lista gości i linki`, `RSVP: model i teksty`, `Geometria koperty`, `Testy Apps Script`, `Sloty osób i limity`, `Etapy strony: sekcje`, `Rozsadzanie gości`, `Testy startu aplikacji`, `Testy edytora sali`, `Testy formularza RSVP`, `Testy koperty`?**
  _High betweenness centrality (0.207) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `createHallView()` (e.g. with `.notify()` and `.uploadImage()`) actually correct?**
  _`createHallView()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `bezier() — krzywa cubic-bezier do próbkowania ruchu karty`, `flapCast() — cień podnoszonej klapki (canvas)`, `laceRing() — ząbkowana maska koronkowej ramki kontaktu` to the rest of the system?**
  _33 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Planer: wyliczenia i CSV` be split into smaller, more focused modules?**
  _Cohesion score 0.06460206460206461 - nodes in this community are weakly interconnected._
- **Why does `createHallView()` connect `Edytor planu sali` to `Typy panelu`, `Panel: start i sesja`, `Teksty panelu i ustawienia`, `Rzut sali i znaczniki`, `Rozsadzanie gości`, `Przybliżanie planu sali`, `Panel: mountAdmin`, `Testy edytora sali`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `renderPage()` (e.g. with `setRsvp()` and `setTimelineAfterParty()`) actually correct?**
  _`renderPage()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `Start aplikacji i konfiguracja` be split into smaller, more focused modules?**
  _Cohesion score 0.05839727195225917 - nodes in this community are weakly interconnected._