import { h } from "../dom";
import { t, adminErrorText } from "../copy";
import { confirmModal, openModal } from "../modal";
import { AdminError } from "../types";
import type { AdminInvitation, BusMove, Course, TransportDoc, TransportStop } from "../types";
import { backUnknown, courseGroups, driverLink, parsePlace, starterCourses } from "../transport";
import type { CourseSection, Group, Rider } from "../transport";
import type { Dir } from "../../lib/courses";

type Saved = { version: number; courses: Course[] };

export interface TransportViewOptions {
  load(): Promise<{ doc: TransportDoc; driverKey: string | null }>;
  /** inna wersja na serwerze → AdminError("conflict") */
  save(doc: Saved): Promise<TransportDoc>;
  /** przeniesienie gościa (nowa odpowiedź na serwerze) */
  move(m: BusMove): Promise<void>;
  /** odświeża listę zaproszeń w panelu (po przeniesieniu) */
  reload(): Promise<void>;
  /** nowy klucz kierowcy (stary przestaje działać) */
  newKey(): Promise<string>;
  /** przystanki z wedding.json — lista startowa */
  starterNames: string[];
  /** domyślny cel dojazdu (kościół albo sala) */
  destination: string | null;
  /** domyślny start powrotu (sala) */
  receptionName: string | null;
  /** adres strony (link kierowcy) */
  base: string;
  onCopy(url: string): void;
  notify(msg: string): void;
}

const c = t.transport;
const MAX_NAME = 100;
const MAX_COURSES = 8;
const MAX_STOPS = 20;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Krótki losowy identyfikator; randomUUID działa tylko w https/localhost — po http w sieci domowej zapas z Math.random. */
const newId = (): string => {
  try {
    return crypto.randomUUID().slice(0, 8);
  } catch {
    return "x" + Math.random().toString(36).slice(2, 9);
  }
};
const isConflict = (e: unknown) => e instanceof AdminError && e.kind === "conflict";
const errorText = (e: unknown) => (isConflict(e) ? c.conflict : adminErrorText(e));
const small = (label: string, onclick: () => void, extra: Record<string, string | boolean> = {}) =>
  h("button", { type: "button", class: "adm-btn adm-btn--small", onclick, ...extra }, label);
const courseName = (k: Pick<Course, "dir" | "time">) => (k.dir === "there" ? c.courseThere(k.time) : c.courseBack(k.time));

export function createTransportView(o: TransportViewOptions): { el: HTMLElement; update(invs: AdminInvitation[]): void } {
  const el = h("div", { class: "adm-view adm-transport" });
  const status = h("div", { class: "adm-error", role: "alert" });
  let doc: TransportDoc | null = null;
  let driverKey: string | null = null;
  let invs: AdminInvitation[] = [];
  let sections: CourseSection[] = [];
  let busy = false;

  const showError = (e: unknown) => {
    status.replaceChildren(errorText(e), " ",
      ...(isConflict(e) ? [h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => void load() }, c.reload)] : []));
  };

  const lock = () => {
    busy = true;
    for (const x of el.querySelectorAll<HTMLInputElement | HTMLButtonElement>("button, input")) x.disabled = true;
  };

  /** Zapis wszystkich kursów po zmianie `mutate`; w trakcie zapisu kontrolki są zablokowane. Błąd idzie do wywołującego. */
  async function commit(mutate: (courses: Course[]) => Course[]): Promise<void> {
    if (!doc || busy) return;
    const next = { version: doc.version, courses: mutate(structuredClone(doc.courses ?? [])) };
    lock();
    try {
      doc = await o.save(next);
      status.replaceChildren();
      o.notify(c.saved);
    } finally {
      busy = false;
      render();
    }
  }
  const inline = (mutate: (courses: Course[]) => Course[]) => { commit(mutate).catch(showError); };
  /** zmiana jednego kursu */
  const inCourse = (id: string, fn: (k: Course) => Course) => (list: Course[]) => list.map((k) => (k.id === id ? fn(k) : k));
  const loadOf = (courseId: string) => sections.find((s) => s.course?.id === courseId)?.load ?? 0;

  async function load() {
    el.replaceChildren(h("p", { class: "adm-loading", role: "status" }, t.loading));
    try {
      ({ doc, driverKey } = await o.load());
      status.replaceChildren();
      render();
    } catch (e) {
      el.replaceChildren(h("div", { class: "adm-card" },
        h("p", { class: "adm-error", role: "alert" }, t.loadError, " ", adminErrorText(e)),
        h("button", { type: "button", class: "adm-btn", onclick: () => void load() }, t.retry)));
    }
  }

  function render() {
    if (!doc) return;
    const d = doc;
    sections = courseGroups(d, invs);
    const ordered = [...sections.filter((s) => s.course?.dir === "there"), ...sections.filter((s) => s.course?.dir === "back")];
    const outside = sections.find((s) => !s.course);
    const full = (d.courses?.length ?? 0) >= MAX_COURSES;
    el.replaceChildren(
      status,
      h("section", { class: "adm-card" },
        h("h2", { class: "adm-h2" }, c.courses),
        h("p", { class: "adm-muted" }, c.coursesHint),
        d.courses === null
          ? h("div", { class: "adm-transport__start" },
            h("p", { class: "adm-muted" }, c.startHint),
            o.starterNames.length
              ? h("button", { type: "button", class: "adm-btn adm-btn--primary",
                onclick: () => inline(() => starterCourses(o.starterNames, newId)) }, c.starter)
              : null)
          : null,
        h("div", { class: "adm-actions" },
          h("button", { type: "button", class: "adm-btn", disabled: full, onclick: () => courseForm(null, "there") }, c.addThere),
          h("button", { type: "button", class: "adm-btn", disabled: full, onclick: () => courseForm(null, "back") }, c.addBack))),
      ...ordered.map(courseCard),
      ...[backUnknownCard(d), outside ? outsideCard(outside) : null].filter((x): x is HTMLElement => x !== null),
      driverCard());
  }

  const riderList = (g: Group, dir: Dir) => (g.who.length
    ? h("details", {}, h("summary", {}, c.who), h("ul", { class: "adm-list" }, ...g.who.map((w) =>
      h("li", { class: "adm-transport__rider", "data-rider": w.code },
        h("span", {}, c.rider(w.name, w.seats)), small(c.move, () => moveForm(w, dir))))))
    : null);

  function courseCard(sec: CourseSection) {
    const k = sec.course as Course;
    const over = k.seats !== null && sec.load > k.seats;
    const stops = sec.groups.filter((g) => g.kind === "stop");
    const place = k.place?.name ?? (k.dir === "there" ? o.destination : o.receptionName);
    const placeLine = place ? h("p", { class: "adm-transport__dest" }, k.dir === "there" ? c.destination(place) : c.start(place)) : null;
    return h("section", { class: `adm-card adm-transport__course${over ? " is-over" : ""}`, "data-course": k.id },
      h("div", { class: "adm-transport__head" },
        h("h2", { class: "adm-h2" }, courseName(k)),
        h("span", { class: "adm-transport__load" }, c.load(sec.load, k.seats))),
      over ? h("p", { class: "adm-transport__warn" }, c.overWarn) : null,
      k.dir === "back" ? placeLine : null,
      stops.length ? h("ol", { class: "adm-transport__stops" }, ...stops.map((g, i) => stopRow(k, g, i, stops.length))) : null,
      k.dir === "there" ? placeLine : null,
      ...sec.groups.filter((g) => g.kind === "unknown").map((g) => h("div", { class: "adm-transport__row is-warn", "data-unknown": true },
        h("div", {},
          h("strong", {}, c.unknown(g.name ?? "")), h("span", { class: "adm-muted" }, ` · ${c.persons(g.seats)}`),
          h("p", { class: "adm-transport__warn" }, c.unknownHint),
          riderList(g, k.dir)))),
      ...sec.groups.filter((g) => g.kind === "none").map((g) => h("div", { class: "adm-transport__row", "data-none": true },
        h("div", {}, h("strong", {}, c.none(g.seats)), riderList(g, k.dir)))),
      h("div", { class: "adm-actions" },
        h("button", { type: "button", class: "adm-btn", disabled: k.stops.length >= MAX_STOPS, onclick: () => stopForm(k, null) }, c.add),
        h("button", { type: "button", class: "adm-btn", onclick: () => courseForm(k, k.dir) }, c.editCourse),
        h("button", { type: "button", class: "adm-btn", onclick: async () => {
          if (await confirmModal(c.confirmRemoveCourse(sec.load), t.confirm)) inline((list) => list.filter((x) => x.id !== k.id));
        } }, c.removeCourse)));
  }

  function stopRow(k: Course, g: Group, i: number, count: number) {
    const s = g.stop as TransportStop;
    const move = (dir: -1 | 1) => inline(inCourse(k.id, (x) => {
      const list = x.stops;
      const j = list.findIndex((y) => y.id === s.id);
      const n = j + dir;
      if (j >= 0 && n >= 0 && n < list.length) [list[j], list[n]] = [list[n], list[j]];
      return x;
    }));
    return h("li", { class: "adm-transport__row", "data-stop": s.id },
      h("div", {},
        h("strong", {}, s.time ? `${s.time} · ${s.name}` : s.name),
        h("span", { class: "adm-muted" }, ` · ${c.persons(g.seats)}`),
        riderList(g, k.dir)),
      h("div", { class: "adm-actions adm-transport__acts" },
        small(c.edit, () => stopForm(k, s)),
        small("↑", () => move(-1), { "aria-label": c.up, disabled: i === 0 }),
        small("↓", () => move(1), { "aria-label": c.down, disabled: i === count - 1 }),
        small(c.remove, async () => {
          if (await confirmModal(c.confirmRemove(s.name, g.seats), t.confirm)) {
            inline(inCourse(k.id, (x) => ({ ...x, stops: x.stops.filter((y) => y.id !== s.id) })));
          }
        })));
  }

  function backUnknownCard(d: TransportDoc) {
    const list = backUnknown(d, invs);
    if (!list.length) return null;
    return h("section", { class: "adm-card", "data-back-unknown": true },
      h("h2", { class: "adm-h2" }, c.backUnknown(list.reduce((n, r) => n + r.seats, 0))),
      h("p", { class: "adm-muted" }, c.backUnknownHint),
      h("ul", { class: "adm-list" }, ...list.map((r) =>
        h("li", { class: "adm-transport__rider", "data-rider": r.code },
          h("span", {}, c.rider(r.name, r.seats)), small(c.assignBack, () => moveForm(r, "back"))))));
  }

  function outsideCard(sec: CourseSection) {
    return h("section", { class: "adm-card", "data-outside": true },
      h("h2", { class: "adm-h2" }, c.outside),
      h("p", { class: "adm-muted" }, c.outsideHint),
      ...sec.groups.map((g) => h("div", { class: "adm-transport__row is-warn", "data-unknown": true },
        h("div", {}, h("strong", {}, `${g.name ?? ""} · ${c.persons(g.seats)}`),
          // etykiety powrotów zaczynają się od „Kurs”/„Powrót” (busLabel); reszta to dojazd, w tym stare nazwy przystanków
          riderList(g, /^(Kurs|Powrót)\b/.test(g.name ?? "") ? "back" : "there")))));
  }

  function driverCard() {
    const actions = driverKey
      ? [
        h("p", { class: "adm-code adm-qr__url" }, driverLink(o.base, driverKey)),
        h("div", { class: "adm-actions" },
          h("button", { type: "button", class: "adm-btn", onclick: () => o.onCopy(driverLink(o.base, driverKey as string)) }, c.copy),
          h("button", { type: "button", class: "adm-btn", onclick: async () => {
            if (await confirmModal(c.driverNewConfirm, c.driverNew)) void newKey();
          } }, c.driverNew)),
      ]
      : [h("div", { class: "adm-actions" }, h("button", { type: "button", class: "adm-btn adm-btn--primary", onclick: () => void newKey() }, c.driverCreate))];
    return h("section", { class: "adm-card" }, h("h2", { class: "adm-h2" }, c.driver), h("p", { class: "adm-muted" }, c.driverHint), ...actions);
  }

  async function newKey() {
    if (busy) return;
    lock();
    try {
      driverKey = await o.newKey();
      status.replaceChildren();
      o.notify(c.driverCreated);
    } catch (e) {
      showError(e);
    } finally {
      busy = false;
      render();
    }
  }

  const field = (id: string, label: string, input: HTMLElement, hint?: string) =>
    [h("label", { for: id, class: "adm-label" }, label), input, hint ? h("p", { class: "adm-muted" }, hint) : null];

  /**
   * Formularz w oknie: `check` (komunikat błędu albo null), potem `run`. Błąd zostawia okno z wpisaną treścią;
   * run zwracające false (np. anulowane potwierdzenie) też zostawia okno.
   */
  function modalForm(title: string, body: (HTMLElement | null)[], submitLabel: string,
    check: () => string | null, run: () => Promise<void | false>) {
    const err = h("p", { class: "adm-error", role: "alert" });
    const reload = h("button", { type: "button", class: "adm-btn", hidden: true, onclick: () => { modal.close(); void load(); } }, c.reload);
    const save = h("button", { type: "submit", class: "adm-btn adm-btn--primary" }, submitLabel);
    const form = h("form", { class: "adm-form", novalidate: true },
      h("h2", { class: "adm-h2" }, title), ...body, err,
      h("div", { class: "adm-actions" }, save, reload, h("button", { type: "button", class: "adm-btn", onclick: () => modal.close() }, t.form.cancel)));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const problem = check();
      if (problem) { err.textContent = problem; return; }
      save.disabled = true;
      save.textContent = c.saving;
      try {
        if ((await run()) !== false) modal.close();
      } catch (x) {
        err.textContent = errorText(x);
        reload.hidden = !isConflict(x);
      } finally {
        save.disabled = false;
        save.textContent = submitLabel;
      }
    });
    const modal = openModal(form, title, { dismissible: false });
  }

  function courseForm(k: Course | null, dir: Dir) {
    const id = k?.id ?? newId(); // raz na formularz: ponowienie po zgubionej odpowiedzi nie dubluje kursu
    const time = h("input", { type: "time", id: "cf-time", class: "adm-input" });
    time.value = k?.time ?? "";
    const seats = h("input", { type: "number", id: "cf-seats", class: "adm-input", min: "1", max: "100", inputmode: "numeric" });
    seats.value = k?.seats != null ? String(k.seats) : "";
    const placeName = h("input", { type: "text", id: "cf-place-name", class: "adm-input", maxlength: MAX_NAME, autocomplete: "off" });
    placeName.value = k?.place?.name ?? "";
    const place = h("input", { type: "text", id: "cf-place", class: "adm-input", autocomplete: "off" });
    place.value = k?.place && k.place.lat !== null ? `${k.place.lat}, ${k.place.lng}` : "";
    let next: Course | null = null;
    modalForm(k ? c.courseTitle : dir === "there" ? c.newCourseThere : c.newCourseBack, [
      ...field("cf-time", c.courseTime, time),
      ...field("cf-seats", c.courseSeats, seats),
      ...field("cf-place-name", dir === "there" ? c.placeThere : c.placeBack, placeName),
      ...field("cf-place", c.placeCoords, place, c.placeHint),
    ], c.save, () => {
      const tm = time.value.trim();
      if (tm && !TIME_RE.test(tm)) return c.timeInvalid;
      const st = seats.value.trim();
      const n = Number(st);
      if (st && !(Number.isInteger(n) && n >= 1 && n <= 100)) return c.seatsInvalid;
      const p = parsePlace(place.value);
      if (p === "short-link") return c.shortLink;
      if (p === "invalid") return c.placeInvalid;
      const pn = placeName.value.trim();
      if ((p && !pn) || pn.length > MAX_NAME) return c.placeNameRequired;
      next = { id, dir, time: tm || null, seats: st ? n : null,
        place: pn ? { name: pn, lat: p?.lat ?? null, lng: p?.lng ?? null } : null, stops: [] };
      return null;
    }, () => commit((list) => {
      const x = next as Course;
      // przystanki kursu zostają takie, jakie są teraz w dokumencie
      return list.some((y) => y.id === id) ? list.map((y) => (y.id === id ? { ...x, stops: y.stops } : y)) : [...list, x];
    }));
  }

  function stopForm(k: Course, s: TransportStop | null) {
    const id = s?.id ?? newId(); // raz na formularz: ponowienie po zgubionej odpowiedzi nie dubluje przystanku
    const name = h("input", { type: "text", id: "tf-name", class: "adm-input", maxlength: MAX_NAME, autocomplete: "off" });
    name.value = s?.name ?? "";
    const time = h("input", { type: "time", id: "tf-time", class: "adm-input" });
    time.value = s?.time ?? "";
    const place = h("input", { type: "text", id: "tf-place", class: "adm-input", autocomplete: "off", inputmode: "text" });
    place.value = s && s.lat !== null ? `${s.lat}, ${s.lng}` : "";
    let next: TransportStop | null = null;
    modalForm(s ? c.editTitle : c.addTitle, [
      ...field("tf-name", c.name, name),
      ...field("tf-time", c.time, time),
      ...field("tf-place", c.place, place, c.placeHint),
    ], c.save, () => {
      const n = name.value.trim();
      if (!n || n.length > MAX_NAME) return c.nameRequired;
      const cur = doc?.courses?.find((x) => x.id === k.id) ?? k;
      if (cur.stops.some((x) => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) return c.nameTaken;
      const tm = time.value.trim();
      if (tm && !TIME_RE.test(tm)) return c.timeInvalid;
      const p = parsePlace(place.value);
      if (p === "short-link") return c.shortLink;
      if (p === "invalid") return c.placeInvalid;
      next = { id, name: n, time: tm || null, lat: p?.lat ?? null, lng: p?.lng ?? null };
      return null;
    }, async () => {
      // Stare odpowiedzi (sprzed kursów) wiążą się z przystankiem po nazwie — zmiana nazwy je odpina.
      const legacy = s && next && next.name !== s.name ? legacySeats(k, s) : 0;
      if (legacy > 0 && !(await confirmModal(c.renameLegacy(legacy), c.rename))) return false;
      return commit(inCourse(k.id, (x) => {
      const st = next as TransportStop;
      return { ...x, stops: x.stops.some((y) => y.id === id) ? x.stops.map((y) => (y.id === id ? st : y)) : [...x.stops, st] };
      }));
    });
  }

  /** Miejsca na przystanku z odpowiedzi bez id kursu (dopasowanych po nazwie). */
  function legacySeats(k: Course, s: TransportStop): number {
    const key = k.dir === "there" ? "bus" : "busBack";
    const g = sections.find((x) => x.course?.id === k.id)?.groups.find((x) => x.stop?.id === s.id);
    return (g?.who ?? []).filter((r) => {
      const b = invs.find((i) => i.code === r.code)?.response?.[key];
      return b != null && !b.course;
    }).reduce((n, r) => n + r.seats, 0);
  }

  /** Przeniesienie gościa na kurs i przystanek w kierunku `dir` (albo przypisanie powrotu). Limit tylko ostrzega. */
  function moveForm(r: Rider, dir: Dir) {
    const list = (doc?.courses ?? []).filter((k) => k.dir === dir);
    const courseSel = h("select", { id: "mv-course", class: "adm-input" },
      ...list.map((k) => h("option", { value: k.id }, `${courseName(k)}${k.seats !== null ? ` (${c.load(loadOf(k.id), k.seats)})` : ""}`)));
    const stopSel = h("select", { id: "mv-stop", class: "adm-input" });
    const stopRow = h("div", {}, ...field("mv-stop", c.moveStop, stopSel));
    const fillStops = () => {
      const k = list.find((x) => x.id === courseSel.value);
      stopSel.replaceChildren(...(k?.stops ?? []).map((s) => h("option", { value: s.id }, s.time ? `${s.time} · ${s.name}` : s.name)));
      stopRow.hidden = !k || k.stops.length === 0;
    };
    courseSel.addEventListener("change", fillStops);
    fillStops();
    modalForm(c.moveTitle(r.name), list.length ? [...field("mv-course", c.moveCourse, courseSel), stopRow] : [h("p", {}, c.moveNoCourses)],
      c.move, () => (list.length ? null : c.moveNoCourses), async () => {
        const k = list.find((x) => x.id === courseSel.value) as Course;
        const already = sections.find((s) => s.course?.id === k.id)?.groups.some((g) => g.who.some((w) => w.code === r.code)) ?? false;
        const after = loadOf(k.id) + (already ? 0 : r.seats);
        if (k.seats !== null && after > k.seats && !(await confirmModal(c.overConfirm(after, k.seats), c.move))) return false;
        await o.move({ code: r.code, dir, course: k.id, stop: k.stops.length ? stopSel.value : null });
        o.notify(c.moved);
        await o.reload();
      });
  }

  void load();
  return {
    el,
    update(next) {
      invs = next;
      if (!busy) render();
    },
  };
}
