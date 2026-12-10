import { h } from "../admin/dom";
import type { WeddingConfig } from "../config/types";
import { navUrl, routeUrl } from "../lib/maps";
import type { MapPoint } from "../lib/maps";
import type { DriverCourse, DriverEntry } from "./api";

export type DriverConfig = Pick<WeddingConfig, "date" | "ceremony" | "reception" | "bus">;
type Course = NonNullable<DriverCourse["course"]>;

const persons = (n: number) => `${n} os.`;
const nav = (p: MapPoint) => h("a", { class: "drv-nav", href: navUrl(p), target: "_blank", rel: "noopener" }, "Nawiguj");
const who = (e: DriverEntry) =>
  (e.who.length ? h("p", { class: "drv-who" }, e.who.map((w) => `${w.name} — ${w.seats}`).join(" · ")) : null);
const point = (e: DriverEntry): MapPoint => ({ name: e.name ?? "", lat: e.lat, lng: e.lng });

function row(attrs: Record<string, string | boolean>, time: string | null, title: string, extra: (Node | null)[], p: MapPoint | null) {
  return h("li", { class: "drv-row", ...attrs },
    h("div", { class: "drv-row__main" },
      h("p", { class: "drv-row__title" }, time ? h("span", { class: "drv-time" }, time) : null, title),
      ...extra),
    p ? nav(p) : null);
}

function entryRow(e: DriverEntry, verb: string, unknownTitle: (name: string) => string) {
  if (e.kind === "stop") {
    return row({ "data-stop": e.id ?? "" }, e.time, e.name ?? "",
      [h("p", { class: "drv-count" }, `${verb}${persons(e.seats)}`), who(e)], point(e));
  }
  if (e.kind === "unknown") {
    return row({ "data-unknown": true, class: "drv-row is-warn" }, null, unknownTitle(e.name ?? ""),
      [h("p", { class: "drv-count" }, persons(e.seats)), who(e)], null);
  }
  return row({ "data-none": true, class: "drv-row is-warn" }, null, `Bez przystanku: ${persons(e.seats)}`, [who(e)], null);
}

const placeRow = (attr: string, time: string | null, p: MapPoint, address: string | null) =>
  row({ "data-place": attr }, time, p.name, [address ? h("p", { class: "drv-addr" }, address) : null], p);

/** Jeden kurs: dojazd = przystanki → cel; powrót = start → przystanki. */
function courseSection(c: Course, entries: DriverEntry[], cfg: DriverConfig) {
  const there = c.dir === "there";
  const fallback = there ? (cfg.ceremony ?? cfg.reception) : cfg.reception;
  const place: MapPoint = c.place ?? fallback;
  const address = c.place ? null : fallback.address;
  const stops = entries.filter((e) => e.kind === "stop").map(point);
  const title = there
    ? `Dojazd${c.time ? ` · ${c.time}` : ""} → ${place.name}`
    : `Powrót${c.time ? ` · ${c.time}` : ""} z ${place.name}`;
  const rows = entries.map((e) => entryRow(e, there ? "wsiada " : "wysiada ", (n) => `⚠ Stary przystanek „${n}”`));
  const items = there
    ? [...rows, placeRow("end", c.place ? null : fallback.time, place, address),
      // Dojazd do kościoła: autobus wiezie gości dalej na salę.
      ...(!c.place && cfg.ceremony
        ? [row({ "data-place": "reception" }, null, "Po ceremonii: kościół → sala",
          [h("p", { class: "drv-addr" }, `${cfg.reception.name}, ${cfg.reception.address}`)], cfg.reception)]
        : [])]
    : [placeRow("start", c.time, place, address), ...rows];
  const route = routeUrl(there ? [...stops, place] : [place, ...stops]);
  return h("section", { class: "drv-course", "data-course": c.id },
    h("h2", { class: "drv-course__title" }, title),
    h("ol", { class: "drv-route" }, ...items),
    route ? h("a", { class: "drv-btn drv-btn--primary drv-course__route", href: route, target: "_blank", rel: "noopener" }, "Cała trasa w Google Maps") : null);
}

/** Trasa kierowcy: sekcja na każdy kurs, odpowiedzi spoza kursów, bus.info. */
export function renderRoute(el: HTMLElement, courses: DriverCourse[], cfg: DriverConfig, onRefresh: () => void): void {
  const sections = courses.map((k) => k.course
    ? courseSection(k.course, k.entries, cfg)
    : h("section", { class: "drv-course", "data-course": "" },
      h("h2", { class: "drv-course__title" }, "Spoza listy kursów"),
      h("ol", { class: "drv-route" }, ...k.entries.map((e) => entryRow(e, "", (n) => `⚠ „${n}”`)))));
  el.replaceChildren(
    ...(sections.length ? sections : [h("p", { class: "drv-message" }, "Brak kursów — para jeszcze ich nie ustaliła.")]),
    ...(cfg.bus.info ? [h("section", { class: "drv-info" }, h("h2", {}, "Informacje"), ...cfg.bus.info.split("\n").filter(Boolean).map((l) => h("p", {}, l)))] : []),
    h("div", { class: "drv-actions" }, h("button", { type: "button", class: "drv-btn", onclick: onRefresh }, "Odśwież")));
}
