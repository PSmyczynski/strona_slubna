# Etapy strony (przed / wesele / poprawiny / po) — projekt

Status: zaakceptowany przez Piotra (2026-12-09). Uzupełnia `2026-12-06-strona-slubna-design.md` i
`2026-12-06-panel-administratora-design.md`. Zmienia jedno ustalenie panelu: link do Spotify Jam jest edytowany
w panelu (decyzja Piotra), choć panel dotąd nie edytował treści strony.

## Po co

Goście potrzebują czego innego w każdym dniu. Przed ślubem: zaproszenie, RSVP, dojazd. W dniu wesela (piątek
18.08.2028): gdzie jest kościół i sala, plan dnia, **przy którym stole i na którym krześle siedzę**, prośba o piosenkę
dla DJ-a, zdjęcia. W sobotę 19.08 (poprawiny, tylko wybrani goście): informacje o poprawinach i dołączenie do
wspólnej kolejki muzyki w Spotify. Po weselu: podziękowania i galeria. Strona ma sama przełączać się według daty,
a goście mają wiedzieć z góry, że tak będzie.

## Cele

1. **Etap wg daty** (strefa Europe/Warsaw, `warsawDay` z `src/lib/warsaw.ts`), liczony z `config.date` (D):
   `przed` (< D), `wesele` (= D), `poprawiny` (= D+1), `po` (> D+1).
2. **Przed:** strona jak dziś, plus:
   - sekcja **„Poprawiny”** (info z configu) — tylko z linku osobistego zaproszenia z flagą „Poprawiny”;
   - pytanie o poprawiny w RSVP — tylko dla zaproszeń z flagą;
   - sekcja **„Jak zmieni się strona”** — krótka oś: „18.08 — Wasz stół i plan sali, prośby o piosenki, zdjęcia”,
     „19.08 — poprawiny: muzyka ze Spotify” (tylko z flagą), „Po weselu — podziękowania i galeria”. Widoczna na
     stronie ogólnej i osobistej (strona ogólna bez linii o poprawinach).
3. **Wesele (D):**
   - osobisty link: bez koperty; powitanie, **„Twoje miejsce: stół 5, krzesło 3”** dla każdej osoby z zaproszenia
     (i osoby towarzyszącej) + **plan sali z zaznaczonymi krzesłami** tych osób, ceremonia, przyjęcie, plan dnia,
     prośba o piosenkę, galeria (wysyłanie zdjęć), kontakt;
   - QR ze stołu (`/?g=KOD`): powitanie, **wyszukiwarka po imieniu/nazwisku** → stół, krzesło i plan sali
     z zaznaczeniem, plan dnia, prośba o piosenkę, galeria;
   - strona ogólna: ceremonia, przyjęcie, plan dnia, kontakt (bez kodu nie ma miejsc, piosenek ani galerii).
4. **Poprawiny (D+1):**
   - osobisty link z flagą „Poprawiny”: sekcja poprawin (godzina, miejsce, opis) + **przycisk „Dołącz do muzyki
     w Spotify”** (link do Jamu z panelu) + krótka instrukcja, galeria, kontakt;
   - osobisty link bez flagi: jak etap `po`;
   - QR ze stołu: sekcja poprawin z Jamem + galeria (kto jest na sali, ten skanuje QR — decyzja projektanta);
   - strona ogólna: jak etap `po`.
5. **Po (> D+1):** osobisty link i QR — podziękowania (tekst z configu) + galeria; strona ogólna — same podziękowania.
6. **Panel:**
   - flaga **„Poprawiny”** w zaproszeniu (jak Autobus/Nocleg), w podsumowaniu liczba osób na poprawinach i lista;
   - zakładka **„Plan sali”**: wgranie rzutu sali z góry (obraz), dodawanie stołów (kształt okrągły/prostokątny,
     numer/nazwa, liczba krzeseł), przeciąganie stołów po rzucie, obrót prostokątnych o 90°, usuwanie; krzesła
     rozmieszczają się automatycznie wokół stołu; kliknięcie krzesła → wybór osoby z listy (osoby z zaproszeń,
     także osoby towarzyszące podane w RSVP); widać, kto jeszcze nie ma miejsca;
   - zakładka **„Ustawienia”**: link do Spotify Jam (pole + zapisz), link i QR dla DJ-a.
7. **Prośby o piosenki** (tylko etap `wesele`, z linku osobistego i QR): pole „Utwór i wykonawca” + opcjonalne
   „Od kogo” (podpowiedź: imię z zaproszenia). Potwierdzenie „Przekazane DJ-owi”.
8. **Strona DJ-a** `/dj/?k=KOD_DJ`: lista próśb od najnowszych, odświeżanie co 20 s, przycisk „Zagrane”
   (zagrane zjeżdżają na dół, wyszarzone). Duże litery, ciemne tło (konsola DJ-a w półmroku). `noindex`.
9. **Podgląd etapów:** `?dzien=RRRR-MM-DD` działa tylko w trybie deweloperskim (`import.meta.env.DEV`), jak dziś
   `?greeting` — podmienia „dziś” dla strony i sekcji.

## Poza zakresem

- Integracja z API Spotify (dodawanie do kolejki przez stronę) — goście dołączają do Jamu w swojej aplikacji.
- Zamiana miejsc przez gości, wiele planów sal, edycja kształtu sali w panelu (rzut to obrazek).
- Prośby o piosenki przed dniem wesela i w RSVP.
- Powiadomienia (SMS/e-mail) o zmianie etapu.

## Anty-cele

- Ktoś bez kodu widzi listę gości albo rozsadzenie (wyszukiwarka i plan tylko z kodem osobistym lub wydarzeniowym).
- Przed weselem gość z linkiem osobistym widzi rozsadzenie cudzych osób (osobisty kod zwraca tylko własne miejsca;
  pełną listę nazwisk do wyszukiwarki zwraca wyłącznie kod wydarzenia).
- W dniu wesela strona zależy od czegoś, co para musi ręcznie przełączyć (poza wpisaniem linku do Jamu).
- Awaria API zatrzymuje stronę: bez odpowiedzi serwera sekcje z configu (miejsca, plan dnia, poprawiny bez Jamu)
  nadal działają, a sekcje z danymi serwera pokazują komunikat „Nie możemy teraz wczytać…”.
  Wyjątek (świadomy): w dniu poprawin bez odpowiedzi serwera link osobisty nie zna flagi „Poprawiny”, więc pokazuje
  etap `po` (podziękowania) — nie pokazujemy informacji o poprawinach komuś, kto mógł nie być zaproszony.
- Dodanie kolumn przesuwa istniejące kolumny w arkuszu (Code.js czyta Odpowiedzi po numerach kolumn).

## Ograniczenia

- Strona statyczna (Vite + TS, bez frameworka), zaplecze Google Apps Script + arkusz, bez nowych zależności
  (wyjątek do rozważenia przez wykonawcę: żaden — rysowanie planu w SVG/DOM).
- Wszystkie teksty po polsku, w `src/copy.ts` / `src/admin/copy.ts`.
- Wygląd „Zaczarowany ogród” (szałwia, kość słoniowa; zakaz Marcellus/DM Sans); działa na telefonie ~384 px
  i na komputerze; sprawdzane w Chrome.
- `src/config/wedding.json` ma `przykladoweDane: true` — nowe pola dostają przykładowe treści.

## Podejście

Jedna droga ma sens: nowe dane w arkuszu przez Apps Script, jak RSVP i zdjęcia. Odrzucone: plan sali i link do Jamu
w `wedding.json` (Piotr chce ustawiać je w panelu; zmiana wymagałaby wgrania strony), osobna baza (nowa usługa
i konto, wbrew prostocie projektu). Dla muzyki na poprawinach Piotr wybrał Spotify Jam bez programowania (zamiast
własnej kolejki lub API Spotify); dla miejsc — osobisty link pokazuje miejsce od razu, a QR ze stołu daje
wyszukiwarkę (oba); rozsadzenie na poziomie krzeseł; poprawiny dla wybranych zaproszeń (flaga jak autobus/nocleg).

## Projekt

### Config (`wedding.json`, `src/config/types.ts`, `load.ts`)

```jsonc
"afterParty": {                 // poprawiny; null = brak sekcji i pytania w RSVP
  "time": "13:00",
  "place": null,                // Place jak reception; null = ta sama sala co przyjęcie
  "info": "Obiad, ognisko i tańce do wieczora…"
},
"thanks": { "text": "Dziękujemy, że byliście z nami…" }   // etap `po`; null = domyślny tekst z copy
```

### Etap — `src/page/stage.ts` (czysta funkcja, z testami)

`stageFor(cfg.date, today): "przed" | "wesele" | "poprawiny" | "po"`. `visibleSections` dostaje etap w kontekście
i zwraca sekcje wg tabeli z Celów 2–5. Nowe `SectionId`: `timeline` („Jak zmieni się strona”), `afterParty`,
`seat` (moje miejsce / wyszukiwarka + plan), `songs`, `thanks`. Koperta tylko w etapie `przed`.
Licznik i „Dodaj do kalendarza” — tylko `przed` (licznik już znika po starcie).

### Dane i API

Typy wspólne w `src/api/types.ts` (źródło prawdy kontraktu; Apps Script je odwzorowuje):

```ts
interface Invitation { …; afterParty: boolean }                       // flaga „Poprawiny”
interface RsvpResponse { …; afterParty: { wanted: boolean; persons: number } | null }
interface Hall {                                                      // plan sali
  imageId: string | null;          // plik na Dysku (jak zdjęcia), URL składa klient
  aspect: number;                  // szer./wys. obrazu
  tables: Table[];
}
interface Table { id: string; label: string; shape: "round" | "rect"; x: number; y: number;  // środek, 0–1
                  size: number; rotated: boolean; seats: number }     // size: średnica/dł. jako ułamek szerokości
type SeatRef = { table: string; seat: number };                       // seat: 0…seats-1
interface Seat { name: string; table: string; tableLabel: string; seat: number }
interface DayInfo {                                                   // GET ?action=day&code=X
  hall: Hall | null;
  mine: Seat[];                    // kod osobisty: miejsca osób z zaproszenia (+ towarzyszącej); kod wydarzenia: []
  directory: Seat[] | null;        // tylko kod wydarzenia: wszystkie osoby z miejscem (do wyszukiwarki)
  jamUrl: string | null;
}
```

Api gościa: `getDay(code)`, `requestSong(code, { song, from })`. API DJ-a: `djList(key)`, `djMark(key, id, played)`.
Panel: `hallGet`, `hallSave(hall, assignments, version)`, `hallImage(base64)`, `settingsGet`, `settingsSave({ jamUrl })`.

Położenie krzeseł liczy jedna czysta funkcja `seatPositions(table)` (`src/page/hall.ts`), używana przez stronę
i panel: okrągły — równo na okręgu; prostokątny — po równo na dłuższych bokach (nieparzyste: nadmiar na górnym).

### Apps Script

- **Zaproszenia:** nowa kolumna „Poprawiny” (dopisana na końcu nagłówków, `ensureColumn_` jak w panelu),
  `rowToInvitation` → `afterParty`.
- **Odpowiedzi:** kolumny „Poprawiny”, „Osoby poprawiny” **dopisane za „JSON”** (stałe `COL_CURRENT`, `COL_JSON`
  bez zmian); walidacja jak nocleg (`persons` 1…liczba obecnych + towarzysząca).
- **Plan sali:** zakładka „Plan sali”: A1 = JSON `{ hall, assignments: { "<kod>:<p1|+1>": SeatRef }, version }`.
  Zapis całego dokumentu z kontrolą `version` (inna wersja → błąd `conflict`, panel każe odświeżyć). Obraz rzutu:
  Dysk, folder zdjęć (`PHOTOS_FOLDER_ID`), id w dokumencie; limit 4 MB jak zdjęcia.
- **Ustawienia:** Script Properties `JAM_URL` (tylko `https://` na `open.spotify.com` lub `spotify.link`, inaczej
  błąd walidacji), `DJ_KEY` (generowany przy pierwszym `settingsGet`, ten sam alfabet co kody, 12 znaków).
- **Piosenki:** zakładka „Piosenki”: Czas, Kod, Od kogo, Utwór, Zagrane, Id. `safeCell` na tekstach gości,
  limit 200 znaków, rate limit jak zdjęcia (10 min: 20 na kod osobisty, 300 na kod wydarzenia).
- **`day`:** kod osobisty → `mine` (nazwy osób z zaproszenia, osoba towarzysząca z aktualnej odpowiedzi RSVP);
  kod wydarzenia → `directory`; inny kod → `forbidden`. Cache odpowiedzi kodu wydarzenia 60 s (CacheService).

### Strona gościa

- `seat`: „Twoje miejsce” (lista osób → stół, krzesło), pod spodem plan: obraz rzutu + SVG ze stołami i krzesłami,
  krzesła osób z zaproszenia wyróżnione (kolor + numer), reszta wyciszona; plan skaluje się do szerokości ekranu,
  dotknięcie powiększa (pełny ekran, przewijanie palcem). Brak przypisania → „Miejsca podamy na sali”.
  Wyszukiwarka (QR): pole, podpowiedzi od 2 liter (bez polskich znaków i wielkości liter), wybór → to samo.
- `songs`: formularz jak wyżej; po wysłaniu pole czyści się, można wysłać kolejną.
- `afterParty`: godzina, miejsce + mapa (ten sam `mapLink`), opis; w etapie `poprawiny` przycisk Jam
  (jamUrl z `getDay`; brak → „Link do wspólnej muzyki pojawi się tutaj”).
- `timeline`: 2–3 wiersze z datą i opisem, w stylu planu dnia.
- `thanks`: tytuł + tekst.

### Panel

- Formularz zaproszenia: przełącznik „Poprawiny”. Podsumowanie/raport/CSV: osoby na poprawinach.
- „Plan sali”: edytor na SVG nad obrazem; przeciąganie wskaźnikiem (mysz i dotyk), „Dodaj stół”, edycja pól
  stołu w panelu bocznym, przypisywanie osób kliknięciem krzesła (lista z wyszukiwaniem, osoby już posadzone
  oznaczone), licznik „bez miejsca: N”. Zapis przyciskiem „Zapisz plan” (nie co ruch).
- „Ustawienia”: link do Jamu, link `/dj/?k=…` (kopiuj, QR jak przy zaproszeniach).

### Strona DJ-a

Nowe wejście Vite `dj/index.html` (jak `admin/`), osobny bundle `src/dj/main.ts`, kod DJ-a w adresie.

### Rozstrzygnięcia po przeglądzie (decyzje projektanta, do sprawdzenia przez parę)

1. **Serwer pilnuje daty tam, gdzie chodzi o cudze dane.** Nowa Script Property `WEDDING_DATE` (RRRR-MM-DD).
   `directory` (pełna lista do wyszukiwarki) zwracane tylko w dniu D (Europe/Warsaw; na poprawinach miejsc się nie
   przydziela — decyzja Piotra, sekcja `seat` tylko w etapie `wesele`); prośby o piosenki
   przyjmowane tylko w dniu D. `mine` (własne miejsca) i `jamUrl` — bez ograniczenia daty, więc `?dzien=` w podglądzie
   pokaże własne miejsca na prawdziwych danych; pełne rozsadzenie para sprawdza w panelu („Plan sali”).
   Brak `WEDDING_DATE` → `directory: null` i piosenki odrzucane (`forbidden`), panel pokazuje ostrzeżenie.
2. **Kogo sadzamy:** wszystkie osoby z zaproszeń (także bez odpowiedzi) — rozsadzenie zwykle powstaje, zanim
   wszyscy odpowiedzą. Osoba towarzysząca (`<kod>:+1`) do posadzenia dopiero, gdy aktualna odpowiedź RSVP ma jej
   imię. Odmowa lub zniknięcie osoby towarzyszącej **nie zwalnia krzesła samo** — panel oznacza takie miejsce
   („nie będzie” / „brak osoby”), para decyduje. Licznik „bez miejsca: N” liczy osoby, które potwierdziły lub
   jeszcze nie odpowiedziały. `mine` i `directory` pomijają osoby, które odmówiły, i osierocone `+1`.
3. **Rzut sali w osobnym podfolderze** „Plan sali” wewnątrz folderu zdjęć (tworzonym przez skrypt, id w dokumencie
   planu) — `syncPhotoIndex_` czyta tylko pliki bezpośrednio w folderze zdjęć, więc rzut nie trafi do galerii
   (wykonawca potwierdza to w kodzie; jeśli funkcja czyta rekurencyjnie — wykluczyć podfolder).
4. **Numeracja krzeseł tylko na planie:** od 1, zgodnie z ruchem wskazówek zegara; okrągły od „godziny 12”,
   prostokątny od lewego górnego rogu (po obrocie liczony w obróconym układzie). Numery widoczne na planie w panelu
   i u gościa. Bez edycji numeracji w panelu — na sali i tak stoją wizytówki.

## Zostawione wykonawcy

Wygląd sekcji w ramach stylu, dokładne teksty (do przeglądu przez parę), rozmiary krzeseł na planie, mock API
(`src/api/mock.ts`, `src/admin/mock.ts`) z przykładowym planem do podglądu, testy czystej logiki (etap, sekcje,
położenie krzeseł, walidacja w Logic.js, wyszukiwarka).

## Podział na równoległe wątki (do planu)

0. Kontrakt: typy w `src/api/types.ts`, config, `stage.ts`, `seatPositions` — najpierw, reszta na nim.
1. Apps Script (Code.js/Logic.js/Setup.js + testy).
2. Strona gościa (sekcje, etapy, plan, wyszukiwarka, piosenki, RSVP poprawiny, klient API + mock).
3. Panel (flaga, plan sali, ustawienia, podsumowanie).
4. Strona DJ-a.
