/**
 * Koronkowa ramka karty kontaktowej (port makiety burgund.html v2): zdjęcie koronki przefarbowane filtrem SVG na nici
 * w kości słoniowej, przycięte maską — ząbkowany (pikotki) brzeg zewnętrzny i prostokątne okno na kartę.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

/** Ścieżka maski ramki w×h: brzeg z łuków o promieniu ≈ r, okno wcięte o `inset` (reguła evenodd). */
export function laceMaskPath(w: number, h: number, r = 7, inset = 24): string {
  const f = (n: number) => n.toFixed(2);
  const side = (x0: number, y0: number, x1: number, y1: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(len / (2 * r)));
    const st = len / n, tx = (x1 - x0) / len, ty = (y1 - y0) / len;
    let s = "";
    for (let i = 1; i <= n; i++) s += ` A${f(st / 2)} ${f(st / 2)} 0 0 1 ${f(x0 + tx * st * i)} ${f(y0 + ty * st * i)}`;
    return s;
  };
  const m = r;
  return (
    `M${m} ${m}` + side(m, m, w - m, m) + side(w - m, m, w - m, h - m) + side(w - m, h - m, m, h - m) + side(m, h - m, m, m) + " Z" +
    ` M${inset} ${inset} V${h - inset} H${w - inset} V${inset} Z`
  );
}

function applyMask(ring: HTMLElement): void {
  const w = ring.offsetWidth, h = ring.offsetHeight;
  if (!w || !h) return;
  const svg = `<svg xmlns="${SVG_NS}" width="${w}" height="${h}"><path fill-rule="evenodd" fill="#000" d="${laceMaskPath(w, h)}"/></svg>`;
  const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  ring.style.setProperty("-webkit-mask-image", url);
  ring.style.setProperty("mask-image", url);
}

/** Filtr SVG „nici w kości słoniowej” (definicja raz na stronę). */
export function laceFilterDefs(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.style.position = "absolute";
  svg.innerHTML =
    '<defs><filter id="laceIvory" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">' +
    '<feColorMatrix type="matrix" values="0 0 0 0 0.99  0 0 0 0 0.97  0 0 0 0 0.93  0.9 3.0 0.3 0 -2.75"/>' +
    "</filter></defs>";
  return svg;
}

/** Maska liczona z rozmiaru ramki; przeliczana przy zmianie rozmiaru. */
export function attachLaceRing(ring: HTMLElement): void {
  const update = () => applyMask(ring);
  if (typeof ResizeObserver === "function") new ResizeObserver(update).observe(ring);
  else window.addEventListener("resize", update);
  update();
}
