import { h } from "../dom";
import { t, adminErrorText } from "../copy";
import { confirmModal, openModal } from "../modal";
import { AdminError } from "../types";
import type { AdminInvitation, TransportDoc, TransportStop } from "../types";
import { driverLink, parsePlace, starterStops, stopGroups } from "../transport";
import type { Group } from "../transport";

type Saved = { version: number; stops: TransportStop[] };

export interface TransportViewOptions {
  load(): Promise<{ doc: TransportDoc; driverKey: string | null }>;
  /** inna wersja na serwerze → AdminError("conflict") */
  save(doc: Saved): Promise<TransportDoc>;
  /** nowy klucz kierowcy (stary przestaje działać) */
  newKey(): Promise<string>;
  /** przystanki z wedding.json — lista startowa */
  starterNames: string[];
  /** cel trasy (kościół albo sala) */
  destination: string | null;
  /** adres strony (link kierowcy) */
  base: string;
  onCopy(url: string): void;
  notify(msg: string): void;
}

const c = t.transport;
const MAX_NAME = 100;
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

export function createTransportView(o: TransportViewOptions): { el: HTMLElement; update(invs: AdminInvitation[]): void } {
  const el = h("div", { class: "adm-view adm-transport" });
  const status = h("div", { class: "adm-error", role: "alert" });
  let doc: TransportDoc | null = null;
  let driverKey: string | null = null;
  let invs: AdminInvitation[] = [];
  let busy = false;

  const showError = (e: unknown) => {
    status.replaceChildren(errorText(e), " ",
      ...(isConflict(e) ? [h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => void load() }, c.reload)] : []));
  };

  const lock = () => {
    busy = true;
    for (const x of el.querySelectorAll<HTMLInputElement | HTMLButtonElement>("button, input")) x.disabled = true;
  };

  /** Zapis całej listy po zmianie `mutate`; w trakcie zapisu kontrolki są zablokowane. Błąd idzie do wywołującego. */
  async function commit(mutate: (stops: TransportStop[]) => TransportStop[]): Promise<void> {
    if (!doc || busy) return;
    const next = { version: doc.version, stops: mutate(structuredClone(doc.stops ?? [])) };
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
  const inline = (mutate: (stops: TransportStop[]) => TransportStop[]) => { commit(mutate).catch(showError); };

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
    el.replaceChildren(status, stopsCard(doc), driverCard());
  }

  const whoList = (g: Group) => (g.who.length
    ? h("details", {}, h("summary", {}, c.who), h("ul", { class: "adm-list" }, ...g.who.map((w) => h("li", {}, c.rider(w.name, w.seats)))))
    : null);

  function stopRow(g: Group, i: number, count: number) {
    const s = g.stop as TransportStop;
    const move = (dir: -1 | 1) => inline((list) => {
      const j = list.findIndex((x) => x.id === s.id);
      const k = j + dir;
      if (j < 0 || k < 0 || k >= list.length) return list;
      [list[j], list[k]] = [list[k], list[j]];
      return list;
    });
    return h("li", { class: "adm-transport__row", "data-stop": s.id },
      h("div", {},
        h("strong", {}, s.time ? `${s.time} · ${s.name}` : s.name),
        h("span", { class: "adm-muted" }, ` · ${c.persons(g.seats)}`),
        whoList(g)),
      h("div", { class: "adm-actions adm-transport__acts" },
        h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => stopForm(s, g.seats) }, c.edit),
        h("button", { type: "button", class: "adm-btn adm-btn--small", "aria-label": c.up, disabled: i === 0, onclick: () => move(-1) }, "↑"),
        h("button", { type: "button", class: "adm-btn adm-btn--small", "aria-label": c.down, disabled: i === count - 1, onclick: () => move(1) }, "↓"),
        h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: async () => {
          if (await confirmModal(c.confirmRemove(s.name, g.seats), t.confirm)) inline((list) => list.filter((x) => x.id !== s.id));
        } }, c.remove)));
  }

  function stopsCard(d: TransportDoc) {
    const groups = stopGroups(d.stops, invs);
    const stops = groups.filter((g) => g.kind === "stop");
    const unknown = groups.filter((g) => g.kind === "unknown");
    const none = groups.find((g) => g.kind === "none");
    const start = d.stops === null
      ? h("div", { class: "adm-transport__start" },
        h("p", { class: "adm-muted" }, c.startHint),
        o.starterNames.length
          ? h("button", { type: "button", class: "adm-btn adm-btn--primary",
            onclick: () => inline(() => starterStops(o.starterNames, newId)) }, c.starter)
          : null)
      : null;
    return h("section", { class: "adm-card" },
      h("h2", { class: "adm-h2" }, c.stops),
      h("p", { class: "adm-muted" }, c.stopsHint),
      start,
      stops.length ? h("ol", { class: "adm-transport__stops" }, ...stops.map((g, i) => stopRow(g, i, stops.length))) : null,
      o.destination ? h("p", { class: "adm-transport__dest" }, c.destination(o.destination)) : null,
      ...unknown.map((g) => h("div", { class: "adm-transport__row is-warn", "data-unknown": true },
        h("div", {},
          h("strong", {}, c.unknown(g.name ?? "")), h("span", { class: "adm-muted" }, ` · ${c.persons(g.seats)}`),
          d.stops === null ? null : h("p", { class: "adm-transport__warn" }, c.unknownHint),
          whoList(g)))),
      none ? h("div", { class: "adm-transport__row", "data-none": true }, h("div", {}, h("strong", {}, c.none(none.seats)), whoList(none))) : null,
      h("div", { class: "adm-actions" }, h("button", { type: "button", class: "adm-btn", onclick: () => stopForm(null, 0) }, c.add)));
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

  function stopForm(s: TransportStop | null, riders: number) {
    const id = s?.id ?? newId(); // raz na formularz: ponowienie po zgubionej odpowiedzi nie dubluje przystanku
    const name = h("input", { type: "text", id: "tf-name", class: "adm-input", maxlength: MAX_NAME, autocomplete: "off" });
    name.value = s?.name ?? "";
    const time = h("input", { type: "time", id: "tf-time", class: "adm-input" });
    time.value = s?.time ?? "";
    const place = h("input", { type: "text", id: "tf-place", class: "adm-input", autocomplete: "off", inputmode: "text" });
    place.value = s && s.lat !== null ? `${s.lat}, ${s.lng}` : "";
    const warn = h("p", { class: "adm-transport__warn", role: "status" });
    if (s && riders) name.addEventListener("input", () => { warn.textContent = name.value.trim() !== s.name ? c.renameWarn(riders) : ""; });

    const err = h("p", { class: "adm-error", role: "alert" });
    const reload = h("button", { type: "button", class: "adm-btn", hidden: true, onclick: () => { modal.close(); void load(); } }, c.reload);
    const save = h("button", { type: "submit", class: "adm-btn adm-btn--primary" }, c.save);
    const title = s ? c.editTitle : c.addTitle;
    const form = h("form", { class: "adm-form", novalidate: true },
      h("h2", { class: "adm-h2" }, title),
      ...field("tf-name", c.name, name), warn,
      ...field("tf-time", c.time, time),
      ...field("tf-place", c.place, place, c.placeHint),
      err,
      h("div", { class: "adm-actions" }, save, reload, h("button", { type: "button", class: "adm-btn", onclick: () => modal.close() }, t.form.cancel)));

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const n = name.value.trim();
      if (!n || n.length > MAX_NAME) { err.textContent = c.nameRequired; return; }
      if ((doc?.stops ?? []).some((x) => x.id !== id && x.name.toLowerCase() === n.toLowerCase())) { err.textContent = c.nameTaken; return; }
      const tm = time.value.trim();
      if (tm && !/^([01]\d|2[0-3]):[0-5]\d$/.test(tm)) { err.textContent = c.timeInvalid; return; }
      const p = parsePlace(place.value);
      if (p === "short-link") { err.textContent = c.shortLink; return; }
      if (p === "invalid") { err.textContent = c.placeInvalid; return; }
      const next: TransportStop = { id, name: n, time: tm || null, lat: p?.lat ?? null, lng: p?.lng ?? null };
      save.disabled = true;
      save.textContent = c.saving;
      try {
        await commit((list) => (list.some((x) => x.id === id) ? list.map((x) => (x.id === id ? next : x)) : [...list, next]));
        modal.close();
      } catch (x) {
        err.textContent = errorText(x);
        reload.hidden = !isConflict(x);
      } finally {
        save.disabled = false;
        save.textContent = c.save;
      }
    });
    const modal = openModal(form, title, { dismissible: false });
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
