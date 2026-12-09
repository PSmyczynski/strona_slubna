import { h, fold } from "../dom";
import { t, adminErrorText } from "../copy";
import { openModal, confirmModal } from "../modal";
import { assignSeat, dropSeats, seatablePeople, unseatedCount } from "../seating";
import type { SeatablePerson } from "../seating";
import { AdminError } from "../types";
import type { AdminInvitation, HallDoc } from "../types";
import type { Table } from "../../api/types";
import { CHAIR_R, TABLE_DEPTH, hallImageUrl, seatPositions } from "../../page/hall";
import { resizeToJpeg, UnsupportedImageError } from "../../gallery/resize";

export interface HallViewOptions {
  load(): Promise<HallDoc>;
  /** inna wersja na serwerze → AdminError("conflict") */
  save(doc: HallDoc): Promise<HallDoc>;
  uploadImage(base64: string): Promise<{ imageId: string }>;
  notify(msg: string): void;
}

/** Szerokość planu w jednostkach SVG; wysokość = W / aspect. */
const W = 1000;
const SVG_NS = "http://www.w3.org/2000/svg";

function s(tag: string, attrs: Record<string, string | number>, ...kids: (Node | string)[]): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  el.append(...kids);
  return el;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Wymiary obrazu z data URL (aspect rzutu). */
const imageSize = (src: string) => new Promise<{ w: number; h: number }>((res, rej) => {
  const img = new Image();
  img.onload = () => (img.naturalWidth && img.naturalHeight ? res({ w: img.naturalWidth, h: img.naturalHeight }) : rej(new UnsupportedImageError()));
  img.onerror = () => rej(new UnsupportedImageError());
  img.src = src;
});

/**
 * Edytor planu sali. Stan (także niezapisany) żyje w obiekcie widoku — main.ts trzyma go między przełączeniami zakładek.
 * Zapis tylko przyciskiem „Zapisz plan” (cały dokument z wersją; konflikt → komunikat i odświeżenie).
 */
export function createHallView(o: HallViewOptions): { el: HTMLElement; update(invs: AdminInvitation[]): void } {
  const c = t.hall;
  let doc: HallDoc | null = null;
  let people: SeatablePerson[] = [];
  let dirty = false;
  let busy = false;
  let selected: string | null = null;
  let localImage: string | null = null; // podgląd świeżo wgranego rzutu (miniatura z Dysku bywa gotowa dopiero po chwili)

  const el = h("div", { class: "adm-view adm-hall" });
  const err = h("p", { class: "adm-error", role: "alert" });
  const reloadBtn = h("button", { type: "button", class: "adm-btn", hidden: true, onclick: () => void load() }, c.reload);
  const status = h("span", { class: "adm-muted" });
  const saveBtn = h("button", { type: "button", class: "adm-btn adm-btn--primary", onclick: () => void save() }, c.save);
  const file = h("input", { type: "file", accept: "image/*", hidden: true });
  const imageBtn = h("button", { type: "button", class: "adm-btn", onclick: () => file.click() }, c.imageAdd);
  const hint = h("p", { class: "adm-muted" });
  const unseated = h("details", { class: "adm-hall__unseated", "data-unseated": true });
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "adm-hall__svg");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", t.nav.plan);
  const side = h("aside", { class: "adm-card adm-hall__side" });
  let chairsBox = h("ul");

  const byKey = () => new Map(people.map((p) => [p.key, p]));
  const seatKey = (table: string, seat: number) =>
    doc ? Object.keys(doc.assignments).find((k) => doc!.assignments[k].table === table && doc!.assignments[k].seat === seat) ?? null : null;
  const tableOf = (id: string | null) => doc?.hall.tables.find((x) => x.id === id) ?? null;
  const touch = () => { dirty = true; };

  /** Stan krzesła: osoba (lub brak), klasa i opis do panelu. */
  function chairState(table: string, seat: number, map: Map<string, SeatablePerson>) {
    const key = seatKey(table, seat);
    if (!key) return { key, cls: "is-free", text: c.free };
    const p = map.get(key);
    if (!p) return { key, cls: "is-orphan", text: c.orphan };
    if (p.status === "no") return { key, cls: "is-declined", text: `${p.name} — ${c.declined}` };
    return { key, cls: "is-taken", text: p.name };
  }

  function drawSvg() {
    if (!doc) return;
    const { aspect, imageId, tables } = doc.hall;
    const H = W / aspect;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const map = byKey();
    const src = localImage ?? (imageId ? hallImageUrl(imageId) : null);
    const layers: SVGElement[] = [src
      ? s("image", { href: src, x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none" })
      : s("rect", { x: 0, y: 0, width: W, height: H, class: "adm-hall__floor" })];
    for (const tb of tables) {
      const cx = tb.x * W, cy = tb.y * H;
      const g = s("g", { class: `adm-hall__table${tb.id === selected ? " is-selected" : ""}`, "data-table": tb.id });
      if (tb.shape === "round") g.append(s("circle", { cx, cy, r: (tb.size / 2) * W }));
      else {
        let w = tb.size * W, d = tb.size * TABLE_DEPTH * W;
        if (tb.rotated) [w, d] = [d, w];
        g.append(s("rect", { x: cx - w / 2, y: cy - d / 2, width: w, height: d, rx: 6 }));
      }
      g.append(s("text", { x: cx, y: cy, class: "adm-hall__label", "font-size": Math.max(16, Math.min(30, tb.size * W / 5)) }, tb.label));
      seatPositions(tb, aspect).forEach((p, i) => {
        const st = chairState(tb.id, i, map);
        g.append(s("g", { class: `adm-hall__chair ${st.cls}`, "data-seat": i },
          s("title", {}, `${c.chair(i + 1)}: ${st.text}`),
          s("circle", { cx: p.x * W, cy: p.y * H, r: CHAIR_R * W * 1.9, class: "adm-hall__hit" }),
          s("circle", { cx: p.x * W, cy: p.y * H, r: CHAIR_R * W }),
          s("text", { x: p.x * W, y: p.y * H, "font-size": CHAIR_R * W * 1.2 }, String(i + 1))));
      });
      layers.push(g);
    }
    svg.replaceChildren(...layers);
  }

  function drawBar() {
    if (!doc) return;
    const n = unseatedCount(people, doc.assignments);
    const missing = people.filter((p) => p.status !== "no" && !doc!.assignments[p.key]);
    unseated.replaceChildren(h("summary", {}, c.unseated(n)),
      n ? h("ul", { class: "adm-list adm-list--tight" }, ...missing.map((p) =>
        h("li", {}, h("strong", {}, p.name), " ", h("span", { class: "adm-muted" }, `· ${p.envelopeName}${p.status === "pending" ? ` · ${c.pending}` : ""}`))))
        : h("p", { class: "adm-muted" }, c.unseatedNone));
    saveBtn.disabled = busy || !dirty;
    saveBtn.textContent = busy ? c.saving : c.save;
    status.textContent = dirty ? c.unsaved : "";
    imageBtn.textContent = doc.hall.imageId ? c.imageChange : c.imageAdd;
    hint.textContent = doc.hall.imageId ? c.hint : `${c.noImage} ${c.hint}`;
  }

  function drawChairs() {
    const tb = tableOf(selected);
    if (!tb) return;
    const map = byKey();
    chairsBox.replaceChildren(...Array.from({ length: tb.seats }, (_, i) => {
      const st = chairState(tb.id, i, map);
      return h("li", {}, h("button", { type: "button", class: `adm-hall__chairbtn ${st.cls}`, "data-chair": i, onclick: () => pick(tb, i) },
        `${i + 1}. ${st.text}`));
    }));
  }

  /** Zmiana pola stołu: przerysuj plan, licznik i krzesła, ale nie panel (fokus zostaje w polu). */
  const changed = () => { touch(); drawSvg(); drawBar(); drawChairs(); };

  function drawSide() {
    if (!doc) return;
    const tb = tableOf(selected);
    if (!tb) {
      side.replaceChildren(h("h2", { class: "adm-h2" }, c.tables),
        doc.hall.tables.length
          ? h("ul", { class: "adm-hall__tables" }, ...doc.hall.tables.map((x) =>
            h("li", {}, h("button", { type: "button", class: "adm-btn adm-btn--small", onclick: () => select(x.id) }, c.table(x.label)))))
          : h("p", { class: "adm-muted" }, c.noTables));
      return;
    }
    const label = h("input", { type: "text", id: "hl-label", class: "adm-input", maxlength: 20, "data-field": "label", autocomplete: "off" });
    label.value = tb.label;
    label.addEventListener("input", () => { tb.label = label.value; changed(); });
    const seats = h("input", { type: "number", id: "hl-seats", class: "adm-input", min: 1, max: 30, inputmode: "numeric", "data-field": "seats" });
    seats.value = String(tb.seats);
    seats.addEventListener("change", () => {
      const n = Math.min(30, Math.max(1, Math.floor(Number(seats.value)) || 1));
      seats.value = String(n);
      tb.seats = n;
      doc!.assignments = dropSeats(doc!.assignments, tb.id, n);
      changed();
    });
    const size = h("input", { type: "range", id: "hl-size", class: "adm-hall__range", min: 0.05, max: 0.5, step: 0.005, "data-field": "size" });
    size.value = String(tb.size);
    size.addEventListener("input", () => { tb.size = Number(size.value); changed(); });
    let rotate: HTMLElement | null = null;
    if (tb.shape === "rect") {
      const box = h("input", { type: "checkbox", id: "hl-rot", class: "adm-switch" });
      box.checked = tb.rotated;
      box.addEventListener("change", () => { tb.rotated = box.checked; changed(); });
      rotate = h("label", { class: "adm-toggle", for: "hl-rot" }, box, h("span", {}, c.rotated));
    }
    chairsBox = h("ul", { class: "adm-list adm-list--tight adm-hall__chairs" });
    side.replaceChildren(
      h("h2", { class: "adm-h2" }, c.table(tb.label || "?")),
      h("label", { for: "hl-label", class: "adm-label" }, c.label), label,
      h("label", { for: "hl-seats", class: "adm-label" }, c.seats), seats,
      h("label", { for: "hl-size", class: "adm-label" }, c.size), size,
      rotate ?? "",
      chairsBox,
      h("div", { class: "adm-actions" },
        h("button", { type: "button", class: "adm-btn", onclick: () => select(null) }, c.done),
        h("button", { type: "button", class: "adm-btn adm-btn--danger-text", onclick: () => void removeTable(tb) }, c.remove)));
    drawChairs();
  }

  function render() {
    drawSvg();
    drawBar();
    drawSide();
  }

  function select(id: string | null) {
    selected = id;
    render();
  }

  function addTable(shape: Table["shape"]) {
    if (!doc) return;
    const next = Math.max(0, ...doc.hall.tables.map((x) => Number(x.label)).filter(Number.isFinite)) + 1;
    const id = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    doc.hall.tables.push({ id, label: String(next), shape, x: 0.5, y: 0.5, size: shape === "round" ? 0.14 : 0.3, rotated: false, seats: shape === "round" ? 8 : 10 });
    touch();
    select(id);
  }

  async function removeTable(tb: Table) {
    if (!(await confirmModal(c.confirmRemove(tb.label), t.confirm)) || !doc) return;
    doc.hall.tables = doc.hall.tables.filter((x) => x.id !== tb.id);
    doc.assignments = dropSeats(doc.assignments, tb.id);
    touch();
    select(null);
  }

  function pick(tb: Table, seat: number) {
    if (!doc) return;
    const current = seatKey(tb.id, seat);
    const labelOf = (id: string) => tableOf(id)?.label ?? "?";
    const sorted = [...people].sort((a, b) =>
      Number(!!doc!.assignments[a.key] || a.status === "no") - Number(!!doc!.assignments[b.key] || b.status === "no")
      || a.name.localeCompare(b.name, "pl"));
    const search = h("input", { type: "search", class: "adm-input", placeholder: c.search, "aria-label": c.search, autocomplete: "off" });
    const list = h("ul", { class: "adm-list adm-list--tight adm-hall__people" });
    const choose = (key: string | null) => {
      doc!.assignments = assignSeat(doc!.assignments, key, { table: tb.id, seat });
      touch();
      modal.close();
      render();
    };
    const fill = () => {
      const q = fold(search.value.trim());
      const shown = sorted.filter((p) => fold(`${p.name} ${p.envelopeName}`).includes(q));
      list.replaceChildren(...(shown.length ? shown.map((p) => {
        const at = doc!.assignments[p.key];
        return h("li", {}, h("button", { type: "button", class: `adm-hall__person${p.key === current ? " is-current" : ""}`, "data-person": p.key, onclick: () => choose(p.key) },
          h("strong", {}, p.name), " ",
          h("span", { class: "adm-muted" }, [p.envelopeName,
            p.status === "no" ? c.declined : p.status === "pending" ? c.pending : "",
            at ? c.seatedAt(labelOf(at.table), at.seat + 1) : ""].filter(Boolean).join(" · "))));
      }) : [h("li", { class: "adm-muted" }, c.noPeople)]));
    };
    search.addEventListener("input", fill);
    fill();
    const box = h("div", { class: "adm-stack" }, search, list,
      h("div", { class: "adm-actions" },
        current ? h("button", { type: "button", class: "adm-btn adm-btn--danger-text", onclick: () => choose(null) }, c.clear) : null,
        h("button", { type: "button", class: "adm-btn", onclick: () => modal.close() }, t.close)));
    const modal = openModal(box, c.pickTitle(tb.label, seat + 1));
  }

  // przeciąganie stołów: Pointer Events (mysz, dotyk, rysik); przechwycenie na całym SVG, bo grupy są przerysowywane
  let drag: { id: string; seat: number | null; x0: number; y0: number; tx: number; ty: number; moved: boolean } | null = null;
  svg.addEventListener("pointerdown", (e) => {
    const target = e.target as Element;
    const tb = tableOf(target.closest("[data-table]")?.getAttribute("data-table") ?? null);
    if (!tb || e.button > 0) return;
    const seat = target.closest("[data-seat]")?.getAttribute("data-seat");
    drag = { id: tb.id, seat: seat == null ? null : Number(seat), x0: e.clientX, y0: e.clientY, tx: tb.x, ty: tb.y, moved: false };
    try { svg.setPointerCapture(e.pointerId); } catch { /* jsdom / stare przeglądarki */ }
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    const tb = drag && tableOf(drag.id);
    if (!drag || !tb) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return; // drżenie palca to jeszcze kliknięcie
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return;
    drag.moved = true;
    tb.x = clamp01(drag.tx + dx / r.width);
    tb.y = clamp01(drag.ty + dy / r.height);
    touch();
    drawSvg();
  });
  svg.addEventListener("pointerup", () => {
    const d = drag;
    drag = null;
    const tb = d && tableOf(d.id);
    if (!d || !tb) return;
    if (d.moved) { drawBar(); return; }
    select(tb.id);
    if (d.seat !== null) pick(tb, d.seat);
  });
  svg.addEventListener("pointercancel", () => { drag = null; });

  file.addEventListener("change", async () => {
    const f = file.files?.[0];
    file.value = "";
    if (!f || !doc || busy) return;
    busy = true;
    err.textContent = "";
    imageBtn.disabled = true;
    imageBtn.textContent = c.imageBusy;
    try {
      const base64 = await resizeToJpeg(f, 2000);
      const src = `data:image/jpeg;base64,${base64}`;
      const size = await imageSize(src);
      const { imageId } = await o.uploadImage(base64);
      doc.hall.imageId = imageId;
      doc.hall.aspect = size.w / size.h;
      localImage = src;
      touch();
      o.notify(c.imageDone);
    } catch (x) {
      err.textContent = x instanceof UnsupportedImageError ? c.imageError : adminErrorText(x);
    } finally {
      busy = false;
      imageBtn.disabled = false;
      render();
    }
  });

  async function save() {
    if (!doc || busy) return;
    busy = true;
    err.textContent = "";
    drawBar();
    try {
      const sent = JSON.stringify(doc);
      const saved = await o.save(doc);
      if (JSON.stringify(doc) === sent) {
        doc = structuredClone(saved);
        dirty = false;
      } else {
        doc.version = saved.version;   // przesunięcia w trakcie zapisu zostają do następnego „Zapisz plan”
      }
      o.notify(c.saved);
    } catch (x) {
      err.textContent = adminErrorText(x);
      reloadBtn.hidden = !(x instanceof AdminError && x.kind === "conflict");
    } finally {
      busy = false;
      if (doc && !tableOf(selected)) selected = null;
      render();
    }
  }

  async function load() {
    el.replaceChildren(h("p", { class: "adm-loading", role: "status" }, t.loading));
    try {
      doc = structuredClone(await o.load()); // edytujemy własną kopię
    } catch (x) {
      el.replaceChildren(h("div", { class: "adm-card" },
        h("p", { class: "adm-error", role: "alert" }, t.loadError, " ", adminErrorText(x)),
        h("button", { type: "button", class: "adm-btn", onclick: () => void load() }, t.retry)));
      return;
    }
    dirty = false;
    localImage = null;
    selected = null;
    err.textContent = "";
    reloadBtn.hidden = true;
    el.replaceChildren(
      h("div", { class: "adm-card adm-hall__bar" },
        h("div", { class: "adm-actions" },
          imageBtn, file,
          h("button", { type: "button", class: "adm-btn", onclick: () => addTable("round") }, c.addRound),
          h("button", { type: "button", class: "adm-btn", onclick: () => addTable("rect") }, c.addRect),
          saveBtn, status),
        err, reloadBtn, unseated),
      hint,
      h("div", { class: "adm-hall__grid" }, h("div", { class: "adm-hall__stage" }, svg), side));
    render();
  }

  window.addEventListener("beforeunload", (e) => {
    if (dirty && el.isConnected) e.preventDefault(); // przeglądarka zapyta, czy porzucić niezapisany plan
  });

  void load();
  return {
    el,
    update(invs) {
      people = seatablePeople(invs);
      if (doc) render();
    },
  };
}
