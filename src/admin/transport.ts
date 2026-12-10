import { resolveBus } from "../lib/courses";
import type { AdminInvitation, Course, TransportDoc, TransportStop } from "./types";

export type GroupKind = "stop" | "unknown" | "none";
export interface Rider {
  code: string;
  name: string;
  seats: number;
}
export interface Group {
  kind: GroupKind;
  stop: TransportStop | null;
  /** null = bez przystanku */
  name: string | null;
  seats: number;
  who: Rider[];
}
/** course null — wybory spoza transportu (usunięty kurs, transport niezapisany); load — zajęte miejsca w kursie */
export interface CourseSection {
  course: Course | null;
  load: number;
  groups: Group[];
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
 * Kto jedzie którym kursem: sekcja na kurs (kolejność dokumentu) z przystankami (także pustymi), wyborami spoza listy
 * i „bez przystanku”; na końcu sekcja { course: null } dla wyborów spoza transportu.
 * Ta sama reguła co driverManifest w apps-script/Logic.js — panel i kierowca widzą te same liczby.
 */
export function courseGroups(doc: TransportDoc, invs: AdminInvitation[]): CourseSection[] {
  const entry = (kind: GroupKind, stop: TransportStop | null, name: string | null): Group => ({ kind, stop, name, seats: 0, who: [] });
  type Sec = { course: Course | null; stops: Group[]; unknown: Map<string, Group>; none: Group };
  const section = (course: Course | null): Sec =>
    ({ course, stops: (course?.stops ?? []).map((s) => entry("stop", s, s.name)), unknown: new Map(), none: entry("none", null, null) });
  const sections = (doc.courses ?? []).map(section);
  const extra = section(null);
  for (const inv of invs) {
    const r = inv.response;
    if (!r) continue;
    for (const [key, dir] of [["bus", "there"], ["busBack", "back"]] as const) {
      const b = r[key];
      if (!b || b.wanted !== true) continue;
      const res = resolveBus(b, doc.courses, dir);
      const sec = res ? sections.find((s) => s.course === res.course)! : extra;
      let g: Group;
      if (res?.stop) g = sec.stops[res.course.stops.indexOf(res.stop)];
      else if (res && !res.lost) g = sec.none;
      else {
        const name = b.label || b.stop || (dir === "there" ? "Dojazd" : "Powrót");
        g = sec.unknown.get(name) ?? entry("unknown", null, name);
        sec.unknown.set(name, g);
      }
      g.seats += b.seats;
      g.who.push({ code: inv.code, name: inv.envelopeName, seats: b.seats });
    }
  }
  const out = (s: Sec): CourseSection => {
    const groups = [...s.stops, ...[...s.unknown.values()].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "pl"))];
    if (s.none.seats > 0) groups.push(s.none);
    return { course: s.course, load: groups.reduce((n, g) => n + g.seats, 0), groups };
  };
  const result = sections.map(out);
  const rest = out(extra);
  if (rest.groups.length) result.push(rest);
  return result;
}

/** Jadą autobusem na ślub, a o powrót nie odpowiadali (odpowiedzi sprzed kursów) — tylko gdy są kursy powrotu. */
export function backUnknown(doc: TransportDoc, invs: AdminInvitation[]): Rider[] {
  if (!(doc.courses ?? []).some((c) => c.dir === "back")) return [];
  return invs.flatMap((i) => {
    const r = i.response;
    return r?.bus?.wanted && r.busBack == null ? [{ code: i.code, name: i.envelopeName, seats: r.bus.seats }] : [];
  });
}

/** Lista startowa: jeden kurs dojazdu z przystankami z wedding.json. */
export function starterCourses(names: string[], newId: () => string): Course[] {
  const id = newId();
  return [{ id, dir: "there", time: null, seats: null, place: null, stops: names.map((name) => ({ id: newId(), name, time: null, lat: null, lng: null })) }];
}

export function driverLink(base: string, key: string): string {
  return `${base}/kierowca/?k=${encodeURIComponent(key)}`;
}
