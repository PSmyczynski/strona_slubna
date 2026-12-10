import type { AdminInvitation, TransportStop } from "./types";

export type GroupKind = "stop" | "unknown" | "none";
export interface Group {
  kind: GroupKind;
  stop: TransportStop | null;
  /** null = bez przystanku */
  name: string | null;
  seats: number;
  who: { name: string; seats: number }[];
}

const NUM = String.raw`(-?\d{1,3}(?:\.\d+)?)`;

/** Miejsce przystanku z tekstu: współrzędne „lat, lng” albo link Google Maps z @lat,lng / q=lat,lng. */
export function parsePlace(text: string): { lat: number; lng: number } | null | "short-link" | "invalid" {
  const t = text.trim();
  if (!t) return null;
  if (/^(https?:\/\/)?(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(t)) return "short-link";
  let m = new RegExp(`^${NUM}\\s*,\\s*${NUM}$`).exec(t);
  if (!m && /^https?:\/\//i.test(t)) {
    let url = t;
    try {
      url = decodeURIComponent(t);
    } catch {
      // zostaje surowy tekst
    }
    m = new RegExp(`@${NUM},${NUM}`).exec(url) ?? new RegExp(`[?&](?:q|query)=${NUM},\\s*${NUM}`).exec(url);
  }
  if (!m) return "invalid";
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : "invalid";
}

/**
 * Kto wsiada gdzie: przystanki w kolejności (także puste), potem nazwy spoza listy, na końcu „bez przystanku”.
 * Ta sama reguła co driverManifest w apps-script/Logic.js — panel i kierowca widzą te same liczby.
 */
export function stopGroups(stops: TransportStop[] | null, invs: AdminInvitation[]): Group[] {
  const entry = (kind: GroupKind, stop: TransportStop | null, name: string | null): Group => ({ kind, stop, name, seats: 0, who: [] });
  const byName = new Map<string, Group>();
  const out = (stops ?? []).map((s) => {
    const g = entry("stop", s, s.name);
    byName.set(s.name, g);
    return g;
  });
  const unknown = new Map<string, Group>();
  const none = entry("none", null, null);
  for (const inv of invs) {
    const b = inv.response?.bus;
    if (!b || b.wanted !== true) continue;
    let g = none;
    if (b.stop) {
      g = byName.get(b.stop) ?? unknown.get(b.stop) ?? entry("unknown", null, b.stop);
      if (g.kind === "unknown") unknown.set(b.stop, g);
    }
    g.seats += b.seats;
    g.who.push({ name: inv.envelopeName, seats: b.seats });
  }
  out.push(...[...unknown.values()].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "pl")));
  if (none.seats > 0) out.push(none);
  return out;
}

export function starterStops(names: string[], newId: () => string): TransportStop[] {
  return names.map((name) => ({ id: newId(), name, time: null, lat: null, lng: null }));
}

export function driverLink(base: string, key: string): string {
  return `${base}/kierowca/?k=${encodeURIComponent(key)}`;
}
