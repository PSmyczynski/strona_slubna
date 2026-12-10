/**
 * Strona z informacjami — wygląd „Zaczarowany ogród” (zieleń ogrodu, kość słoniowa, kwiaty w wielu kolorach), rozbity na sekcje.
 * Treść wyłącznie z wedding.json (config) i src/copy.ts; RSVP, galerię i moduły dnia wesela (miejsce, piosenki, Jam)
 * montują ich moduły (mountRsvp, mountGallery, src/page/day.ts). Licznik i „Dodaj do kalendarza” tylko w etapie `przed`.
 *
 * renderPage() buduje od razu wszystkie sekcje, które mają treść w configu; które z nich gość widzi, ustala potem
 * setVisible() (atrybut hidden) — zaproszenie z API może przyjść później i zmienić autobus / nocleg / galerię.
 * Pierwszy ekran (`hero`) ma otwartą kopertę, w którą przechodzi koperta przy otwarciu (patrz src/envelope).
 */
import "./page.css";
import { stopLabel } from "../api/types";
import type { Api, GuestCourse, Invitation, StopOption } from "../api/types";
import { busLabel } from "../lib/courses";
import type { WeddingConfig } from "../config/types";
import { copy, galleryCopy } from "../copy";
import { bindOrphans, envelopeDate, firstName } from "../envelope/text";
import "../gallery/gallery.css";
import { mountGallery, type GalleryOptions } from "../gallery/gallery";
import { mountRsvp } from "../rsvp/form";
import { googleCalendarUrl, icsDataUrl, weddingEvent } from "./calendar";
import { runCountdown, weddingStart, countdown } from "./countdown";
import { appleMapsUrl, longDate, mapsUrl, telHref, weekdayDate } from "./format";
import { mountJam, mountSeat, mountSongs } from "./day";
import { attachLaceRing, laceFilterDefs } from "./lace";
import type { SectionId } from "./sections";
import { addDays, type Stage } from "./stage";

export type RsvpView =
  | { kind: "public" }
  | { kind: "unknown" }
  | { kind: "loading" }
  | { kind: "down"; retry: () => void }
  | { kind: "form"; invitation: Invitation; api: Api };

export interface PageOptions {
  config: WeddingConfig;
  /** wejście wydarzeniowe (QR na stołach): krótki pierwszy ekran i od razu galeria */
  event: boolean;
  /** etap strony (stageFor) — teksty pierwszego ekranu, licznik tylko w `przed` */
  stage: Stage;
  now: () => Date;
  reducedMotion: boolean;
  /** zatrzymuje to, co na stronie żyje dalej (licznik) — testy */
  signal?: AbortSignal;
}

export interface Page {
  /** pierwszy ekran (cel koperty; zawiera jedyne h1) */
  hero: HTMLElement;
  /** linia odręczna powitania; null → „Drodzy Goście” */
  setGreeting(line: string | null, single: boolean): void;
  setVisible(ids: readonly SectionId[]): void;
  setRsvp(view: RsvpView): void;
  /** montuje galerię (raz) */
  showGallery(opts: GalleryOptions): void;
  /** montuje (raz) moduły dnia: w `wesele` miejsce i piosenki, w `poprawiny` Jam w sekcji poprawin */
  showDay(o: { api: Api; code: string; mode: "personal" | "event"; stage: Stage; defaultFrom: string }): void;
  /** linia o poprawinach na osi „Jak zmieni się strona” (osobiste zaproszenie z flagą) */
  setTimelineAfterParty(on: boolean): void;
  /** zasłona w kolorach sceny koperty, gdy czekamy na zaproszenie (strona pod spodem bez fokusu) */
  setWaiting(on: boolean): void;
  /** sekcje pojawiają się przy przewijaniu (po zniknięciu koperty) */
  startReveal(): void;
}

type Attrs = Record<string, string | number | boolean | null | undefined>;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string | null | false)[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false || v === null || v === undefined) continue;
    el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c !== null && c !== false) el.append(c);
  return el;
}

const IMG = `${import.meta.env.BASE_URL}img/`;

/**
 * Zdjęcie-tło sekcji (leniwe): telefony i tablety (< 960 px) zawsze wersja 828 px — to faktury i zdjęcia pod
 * nakładkami, nie potrzebują pełnej gęstości ekranu, a goście otwierają link z telefonu; komputer wybiera 828 / 1920
 * według szerokości kolumny (`desktopSizes`).
 */
function photo(name: string, desktopSizes = "100vw", cls = "pg-bg"): HTMLPictureElement {
  const source = h("source", {
    media: "(min-width: 960px)",
    srcset: `${IMG}${name}-828.webp 828w, ${IMG}${name}-1920.webp 1920w`,
    sizes: desktopSizes,
    type: "image/webp",
  });
  const img = document.createElement("img");
  img.className = cls;
  img.alt = "";
  img.loading = "lazy";   // przed src — inaczej przeglądarka zaczęłaby pobierać od razu
  img.decoding = "async";
  img.src = `${IMG}${name}-828.webp`;
  return h("picture", { class: "pg-pic" }, source, img);
}

/** Urządzenia Apple (iPadOS przedstawia się jako „Macintosh”) dostają Mapy Apple, reszta Mapy Google. */
const isApple = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);

function mapLink(place: string, lat: number, lng: number): HTMLAnchorElement {
  const t = copy.page;
  return h(
    "a",
    {
      class: "btn-line",
      href: isApple ? appleMapsUrl(place, lat, lng) : mapsUrl(lat, lng),
      target: "_blank",
      rel: "noopener",
      "aria-label": isApple ? t.mapsAppleLabel(place) : t.mapsLabel(place),
    },
    t.maps,
  );
}

const parkingLine = (parking: string | null | undefined, cls: string) =>
  parking ? h("p", { class: `${cls} parking` }, bindOrphans(`${copy.page.parking}: ${parking}`)) : null;

/** Tekst z configu: akapity rozdzielone pustą linią, pojedyncze nowe linie zostają (white-space: pre-line). */
function paragraphs(text: string, cls: string): HTMLElement[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => h("p", { class: cls }, bindOrphans(p)));
}

const sectionTitle = (id: string, text: string, cls = "pg-title") => h("h2", { id, class: cls }, text);

/** „Dodaj do kalendarza” w pasie z odliczaniem; w opisie ogólny adres strony (bez kodu zaproszenia). */
function calendarLinks(cfg: WeddingConfig, now: Date): HTMLElement {
  const pageUrl = cfg.siteUrl ? `${cfg.siteUrl}/` : new URL(import.meta.env.BASE_URL, location.origin).href;
  const ev = weddingEvent(cfg, pageUrl);
  const t = copy.page.calendar;
  return h(
    "div",
    { class: "band__cal rv" },
    h("p", { class: "caps-s band__cal-title" }, t.title),
    h(
      "div",
      { class: "band__cal-links" },
      h("a", { class: "btn-line", href: googleCalendarUrl(ev), target: "_blank", rel: "noopener" }, t.google),
      h("a", { class: "btn-line", href: icsDataUrl(ev, now), download: t.fileName, "aria-label": t.icsLabel }, t.ics),
    ),
  );
}

export function renderPage(root: HTMLElement, opts: PageOptions): Page {
  const { config: cfg, event, now, stage } = opts;
  const heroText = stage === "przed" ? copy.page.hero : copy.page.hero.byStage[stage];
  const html = document.documentElement;
  const sections = new Map<SectionId, HTMLElement>();
  const canReveal = typeof IntersectionObserver === "function";
  const main = h("main", { class: `page${opts.reducedMotion ? " page--rm" : ""}${canReveal ? " page--reveal" : ""}` });

  /* ---------- Pierwszy ekran: otwarta koperta, z której wychodzą karty (cel koperty — patrz src/envelope) ---------- */
  const names = h(
    "h1",
    { class: "hero__names" },
    h("span", { class: "hero__nm" }, firstName(cfg.couple.bride)),
    " ",   // spacje: czytnik ekranu czyta „Natalia & Piotr” (w bloku / flexie niewidoczne)
    h("span", { class: "hero__amp" }, "&"),
    " ",
    h("span", { class: "hero__nm" }, firstName(cfg.couple.groom)),
  );
  const greetScript = h("span", { class: "hero__greet-script" });
  const greetText = h("span", { class: "hero__greet-text" });
  const caps = h("span", { class: "hero__caps" }, bindOrphans(event ? copy.page.event.caps : heroText.caps));
  const date = h("div", { class: "hero__date" }, envelopeDate(cfg.date));
  // QR na stołach: bez koperty, miejsca i powitania — przycisk „Dodaj zdjęcia” ma się zmieścić na pierwszym ekranie telefonu
  const hero = event
    ? h("section", { class: "hero hero--event", "data-section": "welcome" }, caps, names, date)
    : h(
        "section",
        { class: "hero", "data-section": "welcome" },
        // otwarta koperta jak w zaproszeniu z TikToka: zdjęcie w łuku, karta w paski z imionami, serce z datą (wszystko w kieszeni)
        h(
          "div",
          { class: "hero__env" },
          h("div", { class: "hero__env-back", "data-env-pocket": "" }),
          h(
            "div",
            { class: "hero__photo", "data-env-intro": "rise", "aria-hidden": "true" },
            h("img", { src: `${IMG}roses-peach-600.webp`, alt: "", decoding: "async" }),
          ),
          h("div", { class: "hero__card", "data-env-intro": "rise" }, h("div", { class: "hero__card-in" }, caps, names)),
          h("div", { class: "hero__heart", "data-env-intro": "rise" }, date),
          h(
            "div",
            { class: "hero__env-front", "aria-hidden": "true" },
            h("img", { class: "hero__env-seal", src: `${IMG}envelope/seal.webp`, alt: "", decoding: "async" }),
          ),
        ),
        h(
          "div",
          { class: "hero__place", "data-env-intro": "fade" },
          h("span", { class: "hero__place-name" }, `${cfg.reception.name} · ${cfg.reception.address}`),
          h("small", {}, copy.page.hero.region),
        ),
        h("p", { class: "hero__greet", "data-env-intro": "fade" }, greetScript, " ", greetText),
        h("div", { class: "hero__cue", "aria-hidden": "true", "data-envelope-reveal": "" }, copy.page.hero.cue),
      );
  sections.set("welcome", hero);
  main.append(hero);

  function setGreeting(line: string | null, single: boolean): void {
    greetScript.textContent = bindOrphans(`${line ?? copy.page.hero.greetPublic},`);
    greetText.textContent = bindOrphans(single ? heroText.textSingle : heroText.textPlural);
  }
  setGreeting(null, false);

  /* ---------- Twoje miejsce / wyszukiwarka (moduł: src/page/day.ts) ---------- */
  const seatSlot = h("div", { class: "day-slot" });
  const seatSec = h(
    "section",
    { class: "pg-sec paper day-sec", "data-section": "seat", id: "miejsce" },
    photo("paper"),
    h("div", { class: "pg-in rv" }, seatSlot),   // nagłówek rysuje moduł (jak galeria)
  );
  sections.set("seat", seatSec);
  main.append(seatSec);

  /* ---------- Program: Ceremonia | Przyjęcie, pas z odliczaniem ---------- */
  const program = h("div", { class: "program" });

  if (!event && cfg.ceremony) {
    const c = cfg.ceremony;
    const sec = h(
      "section",
      { class: "pg-sec ceremony", "data-section": "ceremony", id: "ceremonia", "aria-labelledby": "ceremonia-h" },
      photo("foxglove", "50vw"),
      h(
        "div",
        { class: "garden-card rv" },
        sectionTitle("ceremonia-h", copy.page.ceremony.title, "garden-card__title"),
        h("p", { class: "caps-s" }, weekdayDate(cfg.date)),
        c.time && h("p", { class: "garden-card__big" }, c.time),
        h("p", { class: "garden-card__where" }, bindOrphans(c.name)),
        h("p", { class: "garden-card__addr" }, bindOrphans(c.address)),
        parkingLine(c.parking, "garden-card__addr"),
        mapLink(c.name, c.lat, c.lng),
      ),
    );
    sections.set("ceremony", sec);
    program.append(sec);
  }

  const target = weddingStart(cfg);
  if (!event && stage === "przed" && countdown(target, now())) {
    const cell = (label: string) => {
      const b = h("b");
      const small = h("small", {}, label);
      return { u: h("div", { class: "count__u" }, b, small), b, small };
    };
    const d = cell(""), hh = cell(copy.page.countdown.hours), mm = cell(copy.page.countdown.minutes), ss = cell(copy.page.countdown.seconds);
    const sep = () => h("i", { "aria-hidden": "true" }, ":");
    const band = h(
      "section",
      { class: "pg-sec band", "data-part": "countdown", "aria-labelledby": "odliczanie-h" },
      photo("roses-garden", "100vw", "pg-bg band__tex"),
      h("h2", { id: "odliczanie-h", class: "caps-s rv" }, copy.page.countdown.title),
      h(
        "div",
        { class: "count rv", role: "timer", "aria-label": copy.page.countdown.label },
        d.u, sep(), hh.u, sep(), mm.u, sep(), ss.u,
      ),
      h("p", { class: "band__script rv" }, bindOrphans(copy.page.countdown.script)),
      calendarLinks(cfg, now()),
    );
    const stopCountdown = runCountdown(
      { days: d.b, daysLabel: d.small, hours: hh.b, minutes: mm.b, seconds: ss.b },
      target,
      now,
      copy.page.countdown.days,
      () => {
        band.hidden = true;   // ślub się zaczął — pas z odliczaniem znika
      },
    );
    opts.signal?.addEventListener("abort", stopCountdown, { once: true });
    program.append(band);
  }

  if (!event) {
    const r = cfg.reception;
    const sec = h(
      "section",
      { class: "pg-sec reception", "data-section": "reception", id: "przyjecie", "aria-labelledby": "przyjecie-h" },
      photo("hollyhock", cfg.ceremony ? "50vw" : "100vw"),
      h(
        "div",
        { class: "reception__in rv" },
        sectionTitle("przyjecie-h", copy.page.reception.title, "reception__title"),
        r.time && h("p", { class: "caps-s" }, copy.page.reception.from(r.time)),
        h("p", { class: "reception__venue" }, r.name),
        h("p", { class: "reception__addr" }, `${r.address}, ${copy.page.hero.region}`),
        parkingLine(r.parking, "reception__addr"),
        mapLink(r.name, r.lat, r.lng),
      ),
    );
    sections.set("reception", sec);
    program.append(sec);
    main.append(program);
  }

  /* ---------- Plan dnia ---------- */
  if (cfg.schedule.length > 0) {
    const sec = h(
      "section",
      { class: "pg-sec paper schedule", "data-section": "schedule", id: "plan-dnia", "aria-labelledby": "plan-dnia-h" },
      photo("paper"),
      h(
        "div",
        { class: "pg-in rv" },
        sectionTitle("plan-dnia-h", copy.page.schedule.title),
        h("p", { class: "caps-s" }, weekdayDate(cfg.date)),
        h(
          "ol",
          { class: "timeline" },
          ...cfg.schedule.map((e) =>
            h("li", {}, h("span", { class: "timeline__time" }, e.time), h("span", { class: "timeline__label" }, bindOrphans(e.label))),
          ),
        ),
      ),
    );
    sections.set("schedule", sec);
    main.append(sec);
  }

  /* ---------- Prośba o piosenkę (moduł: src/page/day.ts) ---------- */
  const songsSlot = h("div", { class: "day-slot" });
  const songsSec = h(
    "section",
    { class: "pg-sec paper day-sec", "data-section": "songs", id: "piosenki" },
    photo("paper"),
    h("div", { class: "pg-in rv" }, songsSlot),
  );
  sections.set("songs", songsSec);
  main.append(songsSec);

  /* ---------- Autobus i nocleg (dwie karty obok siebie na komputerze) ---------- */
  const duo = h("div", { class: "duo" }, photo("meadow-lavender"));
  // przystanki: z configu, a po wczytaniu zaproszenia — z panelu (Transport)
  const configStops: StopOption[] = cfg.bus.stops.map((name) => ({ name, time: null }));
  const busStopsSub = h("p", { class: "caps-s garden-card__sub" }, copy.page.bus.stops);
  const busStopsList = h("ul", { class: "garden-card__list" });
  const busBackSub = h("p", { class: "caps-s garden-card__sub" }, copy.page.bus.back);
  const busBackList = h("ul", { class: "garden-card__list garden-card__list--back" });
  /** courses null — przystanki z configu; inaczej dojazd (przystanki kursów) i powroty (kurs: przystanki) */
  const setBusStops = (courses: GuestCourse[] | null) => {
    const there = courses ? courses.filter((c) => c.dir === "there").flatMap((c) => c.stops) : configStops;
    const back = (courses ?? []).filter((c) => c.dir === "back");
    busStopsSub.textContent = courses ? copy.page.bus.there : copy.page.bus.stops;
    busStopsList.replaceChildren(...there.map((s) => h("li", {}, stopLabel(s))));
    busStopsSub.hidden = busStopsList.hidden = there.length === 0;
    busBackList.replaceChildren(...back.map((c) => h("li", {}, `${busLabel(c, null)}: ${c.stops.map((s) => s.name).join(", ")}`)));
    busBackSub.hidden = busBackList.hidden = back.length === 0;
  };
  setBusStops(null);
  if (!event && cfg.bus.info) {
    const sec = h(
      "section",
      { class: "duo__sec", "data-section": "bus", id: "autobus", "aria-labelledby": "autobus-h" },
      h(
        "div",
        { class: "garden-card rv" },
        sectionTitle("autobus-h", copy.page.bus.title, "garden-card__title"),
        ...paragraphs(cfg.bus.info, "garden-card__text"),
        busStopsSub,
        busStopsList,
        busBackSub,
        busBackList,
      ),
    );
    sections.set("bus", sec);
    duo.append(sec);
  }
  if (!event && cfg.lodging.info) {
    const sec = h(
      "section",
      { class: "duo__sec", "data-section": "lodging", id: "nocleg", "aria-labelledby": "nocleg-h" },
      h(
        "div",
        { class: "garden-card rv" },
        sectionTitle("nocleg-h", copy.page.lodging.title, "garden-card__title"),
        ...paragraphs(cfg.lodging.info, "garden-card__text"),
      ),
    );
    sections.set("lodging", sec);
    duo.append(sec);
  }
  if (sections.has("bus") || sections.has("lodging")) main.append(duo);

  /* ---------- Poprawiny: zielona karta na łące; w etapie `poprawiny` przycisk Jamu (mountJam) ---------- */
  const jamSlot = h("div", { class: "after-party__jam" });
  if (cfg.afterParty) {
    const ap = cfg.afterParty;
    const place = ap.place ?? cfg.reception;
    const sec = h(
      "section",
      { class: "pg-sec after-party", "data-section": "afterParty", id: "poprawiny", "aria-labelledby": "poprawiny-h" },
      photo("roses-garden"),
      h(
        "div",
        { class: "garden-card rv" },
        sectionTitle("poprawiny-h", copy.page.afterParty.title, "garden-card__title"),
        h("p", { class: "caps-s" }, weekdayDate(addDays(cfg.date, 1))),
        ap.time && h("p", { class: "garden-card__big" }, ap.time),
        h("p", { class: "garden-card__where" }, bindOrphans(place.name)),
        h("p", { class: "garden-card__addr" }, bindOrphans(place.address)),
        parkingLine(place.parking, "garden-card__addr"),
        mapLink(place.name, place.lat, place.lng),
        ...(ap.info ? paragraphs(ap.info, "garden-card__text") : []),
        jamSlot,
      ),
    );
    sections.set("afterParty", sec);
    main.append(sec);
  }

  /* ---------- Prezenty ---------- */
  if (!event && cfg.gifts.text) {
    const sec = h(
      "section",
      { class: "pg-sec gifts", "data-section": "gifts", id: "prezenty", "aria-labelledby": "prezenty-h" },
      photo("peonies"),
      h(
        "div",
        { class: "pg-in rv" },
        sectionTitle("prezenty-h", copy.page.gifts.title),
        h("div", { class: "gifts__rule", "aria-hidden": "true" }),
        ...paragraphs(cfg.gifts.text, "gifts__text"),
      ),
    );
    sections.set("gifts", sec);
    main.append(sec);
  }

  /* ---------- Jak zmieni się strona (oś w stylu planu dnia; linia poprawin tylko z flagą) ---------- */
  const dayMonth = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;
  const step = (iso: string, label: string) =>
    h("li", {}, h("span", { class: "timeline__time" }, dayMonth(iso)), h("span", { class: "timeline__label" }, bindOrphans(label)));
  const tl = copy.page.timeline;
  const afterPartyStep = step(addDays(cfg.date, 1), tl.afterParty);
  afterPartyStep.hidden = true;
  if (!event) {
    const sec = h(
      "section",
      { class: "pg-sec paper schedule", "data-section": "timeline", id: "etapy", "aria-labelledby": "etapy-h" },
      photo("paper"),
      h(
        "div",
        { class: "pg-in rv" },
        sectionTitle("etapy-h", tl.title),
        h("ol", { class: "timeline" }, step(cfg.date, tl.wedding), afterPartyStep, step(addDays(cfg.date, 2), tl.after)),
      ),
    );
    sections.set("timeline", sec);
    main.append(sec);
  }

  /* ---------- RSVP (karta: src/rsvp; tu tło ze zdjęciem i komunikaty bez formularza) ---------- */
  const rsvpSlot = h("div", { class: "rsvp-slot rv" });
  if (!event) {
    // nazwa sekcji poza kartą: nagłówek karty zmienia się z widokiem (komunikat, formularz, podziękowanie)
    const sec = h(
      "section",
      { class: "pg-sec rsvp", "data-section": "rsvp", id: "rsvp", "aria-labelledby": "rsvp-h" },
      h("span", { id: "rsvp-h", hidden: true }, copy.rsvp.title),
      photo("daisies"),
      rsvpSlot,
    );
    sections.set("rsvp", sec);
    main.append(sec);
  }

  /* ---------- Podziękowania (etap po; wygląd jak prezenty) ---------- */
  const thanksSec = h(
    "section",
    { class: "pg-sec gifts", "data-section": "thanks", id: "podziekowania", "aria-labelledby": "podziekowania-h" },
    photo("peonies"),
    h(
      "div",
      { class: "pg-in rv" },
      sectionTitle("podziekowania-h", copy.page.thanks.title),
      h("div", { class: "gifts__rule", "aria-hidden": "true" }),
      ...paragraphs(cfg.thanks?.text ?? copy.page.thanks.text, "gifts__text"),
    ),
  );
  sections.set("thanks", thanksSec);
  main.append(thanksSec);

  /* ---------- Galeria (blok z nagłówkiem: src/gallery) ---------- */
  const gallerySlot = h("div", { class: "gallery-slot rv" });
  const gallerySec = h(
    "section",
    { class: "pg-sec paper gallery-sec", "data-section": "gallery", id: "galeria", hidden: true },
    photo("paper"),
    gallerySlot,
  );
  sections.set("gallery", gallerySec);
  main.append(gallerySec);

  /* ---------- Kontakt: karta w koronkowej ramce ---------- */
  if (!event && cfg.contact.length > 0) {
    const [left, right] = cfg.couple.initials.split("&").map((s) => s.trim());
    const ring = h("div", { class: "lace-ring", "aria-hidden": "true" });
    const sec = h(
      "section",
      { class: "pg-sec contact", "data-section": "contact", id: "kontakt", "aria-labelledby": "kontakt-h" },
      photo("linen", "100vw", "pg-bg contact__tex"),
      laceFilterDefs(),
      h(
        "div",
        { class: "lace-frame rv", "data-near": "" },
        ring,
        h(
          "div",
          { class: "lace-card" },
          photo("paper", "580px", "pg-bg lace-card__tex"),
          h("div", { class: "mono", "aria-hidden": "true" }, left ?? "", h("span", {}, "&"), right ?? ""),
          sectionTitle("kontakt-h", copy.page.contact.title, "lace-card__title"),
          h("p", { class: "lace-card__lead" }, bindOrphans(copy.page.contact.lead)),
          h(
            "ul",
            { class: "people" },
            ...cfg.contact.map((c) =>
              h("li", {}, h("span", { class: "people__who" }, c.name), h("a", { href: telHref(c.phone) }, c.phone)),
            ),
          ),
        ),
      ),
    );
    sections.set("contact", sec);
    main.append(sec);
    attachLaceRing(ring);
  }

  const footer = h(
    "footer",
    { class: "foot" },
    photo("paper"),
    h("p", { class: "foot__names" }, `${firstName(cfg.couple.bride)} & ${firstName(cfg.couple.groom)}`),
    h("p", { class: "foot__date" }, envelopeDate(cfg.date)),
  );

  root.append(main, footer);

  /* ---------- widoczność ---------- */
  function setVisible(ids: readonly SectionId[]): void {
    const on = new Set(ids);
    for (const [id, el] of sections) el.hidden = !on.has(id);
    const vis = (id: SectionId) => on.has(id) && sections.has(id);
    program.classList.toggle("program--pair", vis("ceremony") && vis("reception"));
    program.hidden = !vis("ceremony") && !vis("reception");   // od dnia wesela bez licznika — pusty program znika
    duo.hidden = !vis("bus") && !vis("lodging");
    duo.classList.toggle("duo--pair", vis("bus") && vis("lodging"));
  }

  /* ---------- RSVP ---------- */
  // Komunikaty bez formularza to jedna karta, w której zmienia się tekst (wczytywanie → „nie możemy…” → …):
  // akapit role="status" zostaje w dokumencie, więc czytnik ekranu ogłasza zmianę.
  let noteCard: { card: HTMLElement; until: HTMLElement; msg: HTMLElement } | null = null;
  function note(msg: string, extra: { deadline?: boolean; retry?: () => void; busy?: boolean } = {}): void {
    if (!noteCard || !rsvpSlot.contains(noteCard.card)) {
      const until = h("span", { class: "caps-s" });
      const text = h("p", { class: "rsvp-note__msg", role: "status" });
      const card = h("div", { class: "rsvp-card rsvp-note" }, h("header", {}, h("h2", { tabindex: -1 }, copy.rsvp.title), until), text);
      noteCard = { card, until, msg: text };
      rsvpSlot.replaceChildren(card);
    }
    const date = extra.deadline && cfg.rsvpDeadline ? longDate(cfg.rsvpDeadline).toLocaleUpperCase("pl") : null;
    noteCard.until.textContent = date ? copy.rsvp.until(date) : "";
    noteCard.until.hidden = !date;
    noteCard.msg.textContent = msg;
    noteCard.card.classList.toggle("rsvp-note--busy", extra.busy === true);
    noteCard.card.querySelector(".rsvp-change")?.remove();
    if (extra.retry) {
      const retry = extra.retry;
      const btn = h("button", { type: "button", class: "rsvp-change" }, copy.page.retry);
      btn.addEventListener("click", () => retry());
      noteCard.card.append(btn);
    }
  }

  function showRsvp(view: RsvpView): void {
    switch (view.kind) {
      case "public":
        return note(copy.publicRsvp, { deadline: true });
      case "unknown":
        return note(copy.unknownCode);
      case "loading":
        return note(copy.page.rsvpLoading, { busy: true });
      case "down":
        return note(copy.apiDown, { retry: view.retry });
      case "form": {
        const courses = view.invitation.transport?.courses ?? null;
        setBusStops(courses);
        try {
          mountRsvp(rsvpSlot, {
            // bez poprawin w configu nie pytamy o nie, choćby zaproszenie miało flagę
            invitation: cfg.afterParty ? view.invitation : { ...view.invitation, afterParty: false },
            api: view.api,
            stops: configStops,
            courses,
            deadline: cfg.rsvpDeadline,
            now: now(),
            contact: cfg.contact,
            date: cfg.date,
          });
        } catch (err) {
          // błąd formularza nie może zatrzymać strony (koperty, pojawiania się sekcji) — komunikat jak przy awarii API
          console.error("RSVP: nie udało się zbudować formularza", err);
          note(copy.apiDown);
        }
      }
    }
  }

  function setRsvp(view: RsvpView): void {
    const hadFocus = rsvpSlot.contains(document.activeElement);
    showRsvp(view);
    // przycisk „Spróbuj ponownie” znika razem z widokiem — fokus zostaje w sekcji (nagłówek karty), nie spada na <body>
    if (hadFocus && !rsvpSlot.contains(document.activeElement)) rsvpSlot.querySelector<HTMLElement>("h2")?.focus();
  }

  let galleryMounted = false;
  function showGallery(g: GalleryOptions): void {
    if (galleryMounted) return;
    galleryMounted = true;
    try {
      mountGallery(gallerySlot, g);
    } catch (err) {
      console.error("Galeria: nie udało się jej zbudować", err);
      gallerySlot.replaceChildren(h("p", { class: "gallery-slot__msg", role: "status" }, galleryCopy.loadError));
    }
  }

  let dayMounted = false;
  function showDay(o: { api: Api; code: string; mode: "personal" | "event"; stage: Stage; defaultFrom: string }): void {
    if (dayMounted) return;
    dayMounted = true;
    const { api, code, mode } = o;
    // moduły same łapią błędy API; tu siatka na błąd budowy — jak galeria, nie może zatrzymać strony
    const safe = (slot: HTMLElement, mount: () => void) => {
      try {
        mount();
      } catch (err) {
        console.error("Moduł dnia: nie udało się go zbudować", err);
        slot.replaceChildren(h("p", { class: "gallery-slot__msg", role: "status" }, copy.apiDown));
      }
    };
    if (o.stage === "wesele") {
      safe(seatSlot, () => mountSeat(seatSlot, { api, code, mode }));
      safe(songsSlot, () => mountSongs(songsSlot, { api, code, defaultFrom: o.defaultFrom }));
    } else if (o.stage === "poprawiny") {
      safe(jamSlot, () => mountJam(jamSlot, { api, code }));
    }
  }

  function setTimelineAfterParty(on: boolean): void {
    afterPartyStep.hidden = !on;
  }

  /* ---------- zasłona na czas pobierania zaproszenia ---------- */
  let curtain: HTMLElement | null = null;
  function setWaiting(on: boolean): void {
    if (on && !curtain) {
      curtain = h("div", { class: "page-curtain", role: "status" }, h("span", { class: "page-curtain__text" }, copy.page.opening));
      main.setAttribute("inert", "");
      footer.setAttribute("inert", "");
      html.classList.add("page-wait");
      root.append(curtain);
    } else if (!on && curtain) {
      curtain.remove();
      curtain = null;
      main.removeAttribute("inert");
      footer.removeAttribute("inert");
      html.classList.remove("page-wait");
    }
  }

  /* ---------- pojawianie się sekcji i leniwe tła CSS ---------- */
  let revealing = false;
  function startReveal(): void {
    if (revealing) return;
    revealing = true;
    const items = main.querySelectorAll<HTMLElement>(".rv");
    const near = main.querySelectorAll<HTMLElement>("[data-near]");
    if (!canReveal) {
      items.forEach((el) => el.classList.add("in"));
      near.forEach((el) => el.classList.add("is-near"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    items.forEach((el) => io.observe(el));
    // koronka ramki kontaktu (tło CSS) — pobierana ekran wcześniej, nie przy starcie strony
    const nio = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("is-near");
          nio.unobserve(e.target);
        }
      },
      { rootMargin: "100% 0px 100% 0px" },
    );
    near.forEach((el) => nio.observe(el));
  }

  return { hero, setGreeting, setVisible, setRsvp, showGallery, showDay, setTimelineAfterParty, setWaiting, startReveal };
}
