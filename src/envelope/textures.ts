/**
 * Statyczne elementy rysowane raz przy układaniu koperty (bez żadnych żywych filtrów w czasie animacji):
 * szwy (SVG z gradientami), paski koronki wzdłuż krawędzi klapki, miękki cień klapki i postrzępiony brzeg karty
 * (maski z canvasu → obraz). Przeniesione z makiety burgund.html v2.
 */
import { LACE } from "./layout";

const NS = "http://www.w3.org/2000/svg";

function svgEl(name: string, attrs: Record<string, string | number>, parent: Element): SVGElement {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent.appendChild(n);
  return n;
}

export const poly = (pts: [number, number][]) =>
  `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(",")})`;

/** Szwy: cień dolnej klapki na skrzydełkach i krawędzie wycięcia kieszeni. */
export function drawSeams(svg: SVGSVGElement, w: number, h: number, apex: number, pocket: number, uid: string): void {
  svg.replaceChildren();
  svg.setAttribute("width", String(w));
  svg.setAttribute("height", String(h));
  const defs = svgEl("defs", {}, svg);
  const edges: [string, [number, number], [number, number], number][] = [
    [`${uid}L`, [0, h], [w / 2, apex], 1],
    [`${uid}R`, [w, h], [w / 2, apex], -1],
  ];
  for (const [id, a, b, sgn] of edges) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    let nx = (dy / len) * sgn, ny = (-dx / len) * sgn;
    if (ny > 0) { nx = -nx; ny = -ny; }   // normalna w górę (na skrzydełko)
    const d = 9;
    const g = svgEl("linearGradient", { id, gradientUnits: "userSpaceOnUse", x1: a[0], y1: a[1], x2: a[0] + nx * d, y2: a[1] + ny * d }, defs);
    svgEl("stop", { offset: 0, "stop-color": "#12000A", "stop-opacity": 0.5 }, g);
    svgEl("stop", { offset: 1, "stop-color": "#12000A", "stop-opacity": 0 }, g);
    svgEl("path", {
      d: `M${a} L${b} L${b[0] + nx * d},${b[1] + ny * d} L${a[0] + nx * d},${a[1] + ny * d}Z`,
      fill: `url(#${id})`,
    }, svg);
    svgEl("path", {
      d: `M${a} L${b}`, stroke: "rgba(255,220,210,.10)", "stroke-width": 1, fill: "none",
      transform: `translate(${-nx},${-ny})`,
    }, svg);
  }
  // krawędzie wycięcia kieszeni (cień na wnętrzu koperty — widać go po otwarciu)
  svgEl("path", { d: `M0,0 L${w / 2},${pocket} L${w},0`, stroke: "rgba(18,0,8,.55)", "stroke-width": 2, fill: "none" }, svg);
}

/** Koronka wzdłuż obu krawędzi klapki: pasek WebP obrócony wzdłuż krawędzi. */
export function laceStrips(host: HTMLElement, w: number, A: number, shadow: boolean): HTMLElement[] {
  host.querySelectorAll(".env-lace").forEach((n) => n.remove());
  const len = Math.hypot(w / 2, A);
  const ang = (Math.atan2(A, w / 2) * 180) / Math.PI;
  return ([[0, 0, ang], [w / 2, A, -ang]] as const).map(([x, y, a]) => {
    const d = document.createElement("div");
    d.className = "env-lace" + (shadow ? " env-lace--shadow" : "");
    d.style.width = `${Math.ceil(len + 2)}px`;
    d.style.left = `${x}px`;
    d.style.top = `${y - LACE.top}px`;
    d.style.transform = `rotate(${a}deg)`;
    host.appendChild(d);
    return d;
  });
}

/** Miękki cień podnoszonej klapki na kopercie — narysowany raz na canvasie. */
export function flapCast(el: HTMLElement, w: number, A: number): void {
  const pad = 30;
  el.style.height = `${A + pad}px`;
  const c = document.createElement("canvas");
  c.width = Math.round(w / 2);
  c.height = Math.round((A + pad) / 2);
  const g = c.getContext("2d", { willReadFrequently: true });   // programowo (CPU): brak kosztownego odczytu z GPU przy toDataURL
  if (!g) return;
  // rozmycie cieniem, nie `ctx.filter` (Safari < 18 go ignoruje — cień byłby ostrym trójkątem): trójkąt rysowany
  // poza płótnem, a jego cień (σ = 12 px płótna, jak dawne blur(12px)) przesunięty z powrotem na miejsce
  const off = c.width + 100;
  g.shadowColor = "rgba(12,0,4,.85)";
  g.shadowBlur = 24;
  g.shadowOffsetX = off;
  g.fillStyle = "#000";
  g.beginPath();
  g.moveTo(-off, 0);
  g.lineTo(w / 2 - off, 0);
  g.lineTo(w / 4 - off, A / 2);
  g.closePath();
  g.fill();
  el.style.backgroundImage = `url(${c.toDataURL()})`;
}

/** Postrzępiony brzeg papieru czerpanego: maska w rozdzielczości karty w kopercie (data URL albo null). */
export function deckleMask(W: number, H: number, s: number, dprIn: number): string | null {
  const dpr = Math.min(2, dprIn || 1);
  const cw = Math.round(W * s * dpr), ch = Math.round(H * s * dpr);
  if (cw < 4 || ch < 4) return null;
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const g = c.getContext("2d", { willReadFrequently: true });   // programowo (CPU): brak kosztownego odczytu z GPU przy toDataURL
  if (!g) return null;
  const amp = 1.6 * dpr, ins = 2.2 * dpr;
  let seed = 11;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const edge = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / (2.2 * dpr)));
    const w1 = r() * 6, w2 = r() * 6;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const o = ins + amp * (0.55 * Math.sin((t * len) / (9 * dpr) + w1) * Math.sin((t * len) / (23 * dpr) + w2) + 0.45 * (r() - 0.5) * 2);
      g.lineTo(x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o);
    }
  };
  g.fillStyle = "#000";
  g.beginPath();
  g.moveTo(ins, ins);
  edge(0, 0, cw, 0, 0, 1);
  edge(cw, 0, cw, ch, -1, 0);
  edge(cw, ch, 0, ch, 0, -1);
  edge(0, ch, 0, 0, 1, 0);
  g.closePath();
  g.fill();
  // włókna na brzegu: półprzezroczyste drobinki
  g.globalAlpha = 0.5;
  for (let i = 0; i < (cw + ch) * 0.25; i++) {
    const side = r(), t = r();
    let x: number, y: number;
    if (side < 0.25) { x = t * cw; y = r() * ins * 1.4; }
    else if (side < 0.5) { x = cw - r() * ins * 1.4; y = t * ch; }
    else if (side < 0.75) { x = t * cw; y = ch - r() * ins * 1.4; }
    else { x = r() * ins * 1.4; y = t * ch; }
    g.fillRect(x, y, dpr * (0.6 + r()), dpr * (0.6 + r()));
  }
  return c.toDataURL();
}
