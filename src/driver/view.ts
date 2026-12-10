import { h } from "../admin/dom";
import type { WeddingConfig } from "../config/types";
import { navUrl, routeUrl } from "../lib/maps";
import type { MapPoint } from "../lib/maps";
import type { DriverEntry } from "./api";

export type DriverConfig = Pick<WeddingConfig, "date" | "ceremony" | "reception" | "bus">;

const persons = (n: number) => `${n} os.`;
const nav = (p: MapPoint) => h("a", { class: "drv-nav", href: navUrl(p), target: "_blank", rel: "noopener" }, "Nawiguj");
const who = (e: DriverEntry) =>
  (e.who.length ? h("p", { class: "drv-who" }, e.who.map((w) => `${w.name} — ${w.seats}`).join(" · ")) : null);

function row(attrs: Record<string, string | boolean>, time: string | null, title: string, extra: (Node | null)[], point: MapPoint | null) {
  return h("li", { class: "drv-row", ...attrs },
    h("div", { class: "drv-row__main" },
      h("p", { class: "drv-row__title" }, time ? h("span", { class: "drv-time" }, time) : null, title),
      ...extra),
    point ? nav(point) : null);
}

/** Trasa kierowcy: przystanki, przypadki do sprawdzenia, kościół i sala, powroty. */
export function renderRoute(el: HTMLElement, entries: DriverEntry[], cfg: DriverConfig, onRefresh: () => void): void {
  const stops = entries.filter((e) => e.kind === "stop");
  const end = cfg.ceremony ?? cfg.reception;
  const route = routeUrl([...stops.map((s) => ({ name: s.name ?? "", lat: s.lat, lng: s.lng })), end]);
  const items = entries.map((e) =>
    e.kind === "stop"
      ? row({ "data-stop": e.id ?? "" }, e.time, e.name ?? "", [h("p", { class: "drv-count" }, persons(e.seats)), who(e)],
        { name: e.name ?? "", lat: e.lat, lng: e.lng })
      : e.kind === "unknown"
        ? row({ "data-unknown": true, class: "drv-row is-warn" }, null, `⚠ Stary przystanek „${e.name}”`,
          [h("p", { class: "drv-count" }, persons(e.seats)), who(e)], null)
        : row({ "data-none": true, class: "drv-row is-warn" }, null, `Bez przystanku: ${persons(e.seats)}`, [who(e)], null));
  if (cfg.ceremony) {
    items.push(row({ "data-place": "ceremony" }, cfg.ceremony.time, cfg.ceremony.name, [h("p", { class: "drv-addr" }, cfg.ceremony.address)], cfg.ceremony));
    items.push(row({ "data-place": "reception" }, null, "Po ceremonii: kościół → sala",
      [h("p", { class: "drv-addr" }, `${cfg.reception.name}, ${cfg.reception.address}`)], cfg.reception));
  } else {
    items.push(row({ "data-place": "reception" }, cfg.reception.time, cfg.reception.name, [h("p", { class: "drv-addr" }, cfg.reception.address)], cfg.reception));
  }
  el.replaceChildren(
    h("ol", { class: "drv-route" }, ...items),
    ...(cfg.bus.info ? [h("section", { class: "drv-info" }, h("h2", {}, "Powroty"), ...cfg.bus.info.split("\n").filter(Boolean).map((l) => h("p", {}, l)))] : []),
    h("div", { class: "drv-actions" },
      route ? h("a", { class: "drv-btn drv-btn--primary", href: route, target: "_blank", rel: "noopener" }, "Cała trasa w Google Maps") : null,
      h("button", { type: "button", class: "drv-btn", onclick: onRefresh }, "Odśwież")));
}
