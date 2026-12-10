/**
 * Kursy autobusu (dojazd / powrót) — lustro reguł z apps-script/Logic.js (normalizeTransportDoc, busLabel,
 * resolveBus, courseLoad). Panel i formularz gościa liczą tak samo jak serwer.
 */
export type Dir = "there" | "back";
export interface CourseStop {
  id: string;
  name: string;
  /** "HH:MM" albo null */
  time: string | null;
  lat: number | null;
  lng: number | null;
}
export interface CoursePlace {
  name: string;
  lat: number | null;
  lng: number | null;
}
export interface Course {
  id: string;
  dir: Dir;
  time: string | null;
  /** limit miejsc; null = bez limitu */
  seats: number | null;
  /** dojazd: cel, powrót: start; null = z wedding.json */
  place: CoursePlace | null;
  stops: CourseStop[];
}
export interface TransportDoc {
  version: number;
  /** null — transport jeszcze niezapisany */
  courses: Course[] | null;
}
/** Wybór gościa w jednym kierunku; stara odpowiedź (sprzed kursów) nie ma `course`, a `stop` to nazwa. */
export interface BusChoice {
  wanted: boolean;
  seats: number;
  course?: string | null;
  stop: string | null;
  label?: string;
}

type CourseLike = { id: string; dir: Dir; time: string | null; stops: { id: string; name: string; time: string | null }[] };

/** Stary zapis { version, stops } czytany jako jeden kurs dojazdu. */
export function normalizeTransportDoc(doc: { version: number; courses?: Course[] | null; stops?: CourseStop[] | null }): TransportDoc {
  if (doc.courses !== undefined) return doc as TransportDoc;
  if (!Array.isArray(doc.stops)) return { version: doc.version, courses: null };
  return { version: doc.version, courses: [{ id: "dojazd", dir: "there", time: null, seats: null, place: null, stops: doc.stops }] };
}

/** „14:00 · Wrocław” (dojazd), „Kurs 01:00 · Kąty” (powrót). */
export function busLabel(course: Pick<CourseLike, "dir" | "time">, stop: { name: string; time: string | null } | null): string {
  const head = course.dir === "back" ? (course.time ? `Kurs ${course.time}` : "Powrót") : "Dojazd";
  if (!stop) return course.dir === "there" && course.time ? `${head} ${course.time}` : head;
  if (course.dir === "back") return `${head} · ${stop.name}`;
  return stop.time ? `${stop.time} · ${stop.name}` : stop.name;
}

/** Kurs i przystanek wyboru: po id; stara odpowiedź po nazwie w kursach dojazdu. lost — przystanku już nie ma. */
export function resolveBus<C extends CourseLike>(b: BusChoice | null | undefined, courses: C[] | null, dir: Dir):
  { course: C; stop: C["stops"][number] | null; lost: boolean } | null {
  if (!b || b.wanted !== true) return null;
  const list = (courses ?? []).filter((c) => c.dir === dir);
  if (b.course != null) {
    const course = list.find((c) => c.id === b.course);
    if (!course) return null;
    const stop = b.stop == null ? null : course.stops.find((s) => s.id === b.stop) ?? null;
    return { course, stop, lost: b.stop != null && !stop };
  }
  if (dir !== "there" || !list.length) return null;
  if (b.stop == null) return { course: list[0], stop: null, lost: false };
  for (const course of list) {
    const stop = course.stops.find((s) => s.name === b.stop);
    if (stop) return { course, stop, lost: false };
  }
  return null;
}

type WithResponse = { code: string; response: { bus?: BusChoice | null; busBack?: BusChoice | null } | null };

/** Zajęte miejsca { courseId: seats } z bieżących odpowiedzi, bez zaproszenia exceptCode. */
export function courseLoad(courses: CourseLike[] | null, invs: WithResponse[], exceptCode: string | null): Record<string, number> {
  const load: Record<string, number> = {};
  for (const c of courses ?? []) load[c.id] = 0;
  for (const inv of invs) {
    if (inv.code === exceptCode || !inv.response) continue;
    for (const [key, dir] of [["bus", "there"], ["busBack", "back"]] as const) {
      const b = inv.response[key];
      const r = resolveBus(b, courses, dir);
      if (r && b) load[r.course.id] += b.seats;
    }
  }
  return load;
}
