/** Plan sali dla gościa: rzut z Dysku + SVG ze stołami i ponumerowanymi krzesłami; dotknięcie → pełny ekran. */
import type { Hall, HallMarker, SeatRef } from "../api/types";
import { CHAIR_R, TABLE_DEPTH, hallImageUrl, seatPositions } from "./hall";
import { attachZoom } from "./hall-zoom";
import { dayCopy as t } from "./day-copy";

const NS = "http://www.w3.org/2000/svg";
/** szerokość planu w jednostkach viewBox (wysokość = W / aspect) */
const W = 1000;

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  text?: string,
): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

/** ikonka znacznika (emoji — czytelne na telefonie bez dodatkowej czcionki) */
const GLYPH: Record<HallMarker["kind"], string> = { main: "🚪", side: "🚪", dj: "🎧", bar: "🍸", other: "📍" };

export const markerLabel = (m: HallMarker): string => m.label.trim() || t.hall.markers[m.kind];

/** Znacznik (kółko z ikonką i napis pod nim) w układzie viewBox planu w × h; wspólny dla strony i panelu. */
export function renderMarker(m: HallMarker, w: number, h: number): SVGGElement {
  const g = svgEl("g", { class: `hall-marker hall-marker--${m.kind}`, transform: `translate(${m.x * w} ${m.y * h})` });
  g.append(
    svgEl("circle", { class: "hall-marker__pin", r: 20 }),
    svgEl("text", { class: "hall-marker__glyph", "aria-hidden": "true" }, GLYPH[m.kind]),
    svgEl("text", { class: "hall-marker__label", y: 38 }, markerLabel(m)),
  );
  return g;
}

export function renderHall(hall: Hall, highlight: SeatRef[]): SVGSVGElement {
  const H = W / hall.aspect;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`, class: "hall", role: "button", tabindex: 0, "aria-label": t.hall.zoom,
  });
  if (hall.imageId) {
    // <img> w foreignObject zamiast <image>: tylko <img> ma referrerPolicy, a miniatury z Dysku ładujemy bez Referer (jak galeria)
    const fo = svgEl("foreignObject", { x: 0, y: 0, width: W, height: H });
    const img = document.createElement("img");
    img.className = "hall__img";
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    img.src = hallImageUrl(hall.imageId);
    fo.append(img);
    svg.append(fo);
  }
  const on = new Set(highlight.map((r) => `${r.table}:${r.seat}`));
  for (const tb of hall.tables) {
    const cx = tb.x * W, cy = tb.y * H;
    const g = svgEl("g", {});
    if (tb.shape === "round") {
      g.append(svgEl("circle", { class: "hall__table", cx, cy, r: (tb.size * W) / 2 }));
    } else {
      const len = tb.size * W, depth = len * TABLE_DEPTH;
      const [w, h] = tb.rotated ? [depth, len] : [len, depth];
      g.append(svgEl("rect", { class: "hall__table", x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: 4 }));
    }
    g.append(svgEl("text", { class: "hall__label", x: cx, y: cy }, tb.label));
    seatPositions(tb, hall.aspect).forEach((p, i) => {
      const chair = svgEl("g", { class: on.has(`${tb.id}:${i}`) ? "hall__chair hall__chair--on" : "hall__chair" });
      const x = p.x * W, y = p.y * H;
      chair.append(svgEl("circle", { cx: x, cy: y, r: CHAIR_R * W }), svgEl("text", { x, y }, String(i + 1)));
      g.append(chair);
    });
    svg.append(g);
  }
  for (const m of hall.markers ?? []) svg.append(renderMarker(m, W, H));
  svg.addEventListener("click", () => openFull(svg, H));
  svg.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openFull(svg, H);
    }
  });
  return svg;
}

/** Pełny ekran: kopia planu w <dialog> z przybliżaniem (+ / −, dwa palce, kółko) i przesuwaniem palcem. */
function openFull(svg: SVGSVGElement, H: number): void {
  const d = document.createElement("dialog");
  d.className = "hall-full";
  d.setAttribute("aria-label", t.hall.label);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "hall-full__close";
  close.textContent = "×";
  close.setAttribute("aria-label", t.hall.close);
  const box = document.createElement("div");
  box.className = "hall-full__scroll";
  const big = svg.cloneNode(true) as SVGSVGElement;
  for (const a of ["role", "tabindex", "aria-label"]) big.removeAttribute(a);
  big.classList.add("hall--full");
  box.append(big);
  const zoom = attachZoom(big, () => ({ w: W, h: H }));
  const tools = document.createElement("div");
  tools.className = "hall-full__tools";
  for (const [text, label, f] of [["+", t.hall.zoomIn, 1.5], ["−", t.hall.zoomOut, 1 / 1.5]] as const) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hall-full__zoom";
    b.textContent = text;
    b.setAttribute("aria-label", label);
    b.addEventListener("click", () => zoom.zoomBy(f));
    tools.append(b);
  }
  d.append(close, box, tools);
  const done = () => {
    d.remove();
    svg.focus();
  };
  close.addEventListener("click", done);
  d.addEventListener("close", done);   // Esc
  document.body.append(d);
  if (typeof d.showModal === "function") d.showModal();
  else d.setAttribute("open", "");
  close.focus();
}
