# Strona ślubna — Natalia & Piotr

Strona zaproszeniowa na ślub 18.08.2028: koperta z animacją, informacje o weselu, formularz RSVP, galeria zdjęć
i panel administratora (`/admin/`). Front: Vite + TypeScript (bez frameworka). Zaplecze: Google Apps Script + Arkusz Google
(folder `apps-script/`).

**Dla Pary (instrukcja po polsku):** [docs/INSTRUKCJA.md](docs/INSTRUKCJA.md).
**Zaplecze (Apps Script, właściwości, hasło panelu):** [apps-script/README.md](apps-script/README.md).

## Wymagania

Node.js 22 lub nowszy (`node -v`).

## Polecenia

```bash
npm ci                 # instalacja zależności (raz)
npm run dev            # serwer deweloperski (http://localhost:5173)
npm run dev -- --host  # to samo, dostępne w sieci domowej (np. do testu na telefonie)
npm test               # testy (Vitest)
npm run typecheck      # sprawdzenie typów (tsc --noEmit)
npm run build          # typecheck + budowa do dist/
npm run preview        # podgląd zbudowanej strony (dist/)
npm run check:envelope # kontrola układu koperty (potrzebuje Chrome; trwa ok. 1–2 min)
```

Tryb deweloperski (`npm run dev`) bez `apiUrl` w `src/config/wedding.json` używa atrapy API (w wersji produkcyjnej atrapy nie ma — bez `apiUrl` strona pokazuje „API nie odpowiada”, a panel komunikat o braku połączenia): `/?z=K7M2PQX` i `/?z=ABCD234` to przykładowe zaproszenia.
Dodatkowe parametry podglądu (tylko `npm run dev`): `?motion=full|reduce`, `?freeze=<ms>`, `?greeting=<tekst>`, `?sample=1`
(przykładowe treści wszystkich sekcji z `src/dev/wedding.sample.json`).

## Wejścia na stronę

| Adres | Co widać |
|---|---|
| `/` | strona ogólna (indeksowana), w miejscu RSVP informacja o kodzie QR |
| `/?z=KOD` | zaproszenie osobiste (noindex): imiona na kopercie, RSVP, galeria |
| `/?g=KOD` | QR ze stołów (noindex): powitanie i galeria zdjęć |
| `/admin/` | panel administratora (noindex, logowanie hasłem) |

## Konfiguracja

Wszystkie dane Pary (daty, miejsca, plan dnia, autobus, kontakt, adresy) są w `src/config/wedding.json`
(typy: `src/config/types.ts`, walidacja: `src/config/load.ts`). Opis każdego pola z przykładami jest w
[docs/INSTRUKCJA.md](docs/INSTRUKCJA.md#2-plik-weddingjson--co-wpisać).

## Struktura projektu

```
index.html, admin/index.html   dwa wejścia (strona gości i panel)
public/                        pliki kopiowane bez zmian: img/ (zdjęcia WebP), robots.txt
src/
  main.ts, app.ts              start strony i wybór trybu wejścia
  config/                      wedding.json, typy, walidacja
  entry/                       rozpoznanie ?z= / ?g=
  envelope/                    koperta i animacja otwarcia
  page/                        strona z informacjami (sekcje, licznik)
  rsvp/, gallery/              formularz odpowiedzi, galeria zdjęć
  api/                         klient Apps Script + atrapa do developmentu
  admin/                       panel administratora (goście, odpowiedzi, QR, raport, CSV)
apps-script/                   zaplecze: Logic.js, Code.js, Setup.js, testy
tools/overlap-check.mjs        kontrola układu koperty (npm run check:envelope)
docs/                          INSTRUKCJA.md oraz specyfikacje i plany (docs/superpowers/)
.github/workflows/deploy.yml   testy + budowa + publikacja na GitHub Pages
```

## Publikacja (GitHub Pages)

Każdy push na gałąź `main` uruchamia `.github/workflows/deploy.yml`: `npm ci` → `npm test` → `npm run build` → publikacja
katalogu `dist/` przez GitHub Pages. Ręcznie: zakładka Actions → „Publikacja strony” → Run workflow.

W ustawieniach repozytorium: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

Ścieżka bazowa jest sterowana zmienną środowiskową `BASE_PATH` (`vite.config.ts`):

- **własna domena (zalecane)** — nic nie ustawiać, strona działa pod `/`;
- **adres `https://<użytkownik>.github.io/<repo>/`** — w repozytorium: **Settings → Secrets and variables → Actions → Variables →
  New repository variable**: `BASE_PATH` = `/<repo>/`. Wtedy `siteUrl` w `wedding.json` i `SITE_URL` w Apps Script
  muszą zawierać tę ścieżkę (`https://<użytkownik>.github.io/<repo>`), a panel jest pod `/<repo>/admin/`.

Lokalny test podścieżki: `BASE_PATH=/test-repo/ npm run build && npx vite preview` (strona pod `http://localhost:4173/test-repo/`).
