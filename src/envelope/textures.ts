/**
 * Statyczne elementy rysowane raz przy układaniu koperty (bez żadnych żywych filtrów w czasie animacji):
 * szwy (SVG z gradientami) i paski koronki wzdłuż krawędzi klapki. Przeniesione z makiety burgund.html v2.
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
    svgEl("stop", { offset: 0, "stop-color": "#1E2012", "stop-opacity": 0.5 }, g);
    svgEl("stop", { offset: 1, "stop-color": "#1E2012", "stop-opacity": 0 }, g);
    svgEl("path", {
      d: `M${a} L${b} L${b[0] + nx * d},${b[1] + ny * d} L${a[0] + nx * d},${a[1] + ny * d}Z`,
      fill: `url(#${id})`,
    }, svg);
    svgEl("path", {
      d: `M${a} L${b}`, stroke: "rgba(250,248,230,.12)", "stroke-width": 1, fill: "none",
      transform: `translate(${-nx},${-ny})`,
    }, svg);
  }
  // krawędzie wycięcia kieszeni (cień na wnętrzu koperty — widać go po otwarciu)
  svgEl("path", { d: `M0,0 L${w / 2},${pocket} L${w},0`, stroke: "rgba(26,28,14,.5)", "stroke-width": 2, fill: "none" }, svg);
}

/**
 * Koronka wzdłuż obu krawędzi klapki: pasek WebP obrócony wzdłuż krawędzi. Na czubku paski łączą się na ukos jak
 * w ramce: każdy sięga za czubek, a połówka hosta przycina go w osi koperty (bez tego pod czubkiem zostaje wcięcie,
 * widoczne po pęknięciu pieczęci).
 */
export function laceStrips(host: HTMLElement, w: number, A: number, shadow: boolean): HTMLElement[] {
  host.querySelectorAll(".env-lace-half").forEach((n) => n.remove());
  const len = Math.hypot(w / 2, A);
  const rad = Math.atan2(A, w / 2), ang = (rad * 180) / Math.PI;
  const over = LACE.height * 2;   // zakładka za czubkiem: więcej niż głębokość wzoru × tg kąta klapki
  return ([
    [0, 0, ang, "inset(0 50% 0 0)"],
    [w / 2 - over * Math.cos(rad), A + over * Math.sin(rad), -ang, "inset(0 0 0 50%)"],
  ] as const).map(([x, y, a, clip]) => {
    const half = document.createElement("div");
    half.className = "env-lace-half";
    half.style.clipPath = clip;
    const d = document.createElement("div");
    d.className = "env-lace" + (shadow ? " env-lace--shadow" : "");
    d.style.width = `${Math.ceil(len + over + 2)}px`;
    d.style.left = `${x}px`;
    d.style.top = `${y - LACE.top}px`;
    d.style.transform = `rotate(${a}deg)`;
    half.appendChild(d);
    host.appendChild(half);
    return d;
  });
}
