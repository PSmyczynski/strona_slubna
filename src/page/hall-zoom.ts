/**
 * Przybliżanie i przesuwanie planu sali przez viewBox — współrzędne stołów i znaczników zostają ułamkami rzutu.
 * Widok: powiększenie z (1×–4×) i lewy górny róg (x, y) w jednostkach viewBox planu w × h.
 */
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;

export interface View { z: number; x: number; y: number }

export const clampZoom = (z: number): number =>
  Number.isFinite(z) ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z)) : ZOOM_MIN;

/** Dosuwa widok do krawędzi, żeby nie wyjechał poza plan. */
export function clampView(v: View, w: number, h: number): View {
  const z = clampZoom(v.z);
  return { z, x: Math.min(w - w / z, Math.max(0, v.x)), y: Math.min(h - h / z, Math.max(0, v.y)) };
}

/** Powiększenie razy `f` wokół punktu (px, py) w jednostkach viewBox — punkt zostaje w tym samym miejscu ekranu. */
export function zoomAt(v: View, f: number, px: number, py: number, w: number, h: number): View {
  const z = clampZoom(v.z * f), k = v.z / z;
  return clampView({ z, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, w, h);
}

/** Przesunięcie widoku o (dx, dy) jednostek viewBox. */
export const panBy = (v: View, dx: number, dy: number, w: number, h: number): View =>
  clampView({ z: v.z, x: v.x + dx, y: v.y + dy }, w, h);

export const viewBox = (v: View, w: number, h: number): string => `${v.x} ${v.y} ${w / v.z} ${h / v.z}`;

export interface ZoomControl {
  view(): View;
  /** zapisuje viewBox (np. po przerysowaniu albo zmianie proporcji rzutu) */
  apply(): void;
  /** przyciski +/−: wokół środka widoku */
  zoomBy(f: number): void;
  fit(): void;
  /** dwa palce na planie — przeciąganie stołu ma wtedy czekać */
  pinching(): boolean;
}

/**
 * Kółko myszy (wokół kursora), dwa palce (pinch) i przeciąganie tła (przesuwanie) na <svg>.
 * `handles`: selektor elementów przeciąganych przez widok (stoły, znaczniki) — na nich jeden palec nie przesuwa planu.
 */
export function attachZoom(svg: SVGSVGElement, size: () => { w: number; h: number }, handles?: string): ZoomControl {
  let v: View = { z: 1, x: 0, y: 0 };
  const set = (n: View) => {
    const { w, h } = size();
    v = clampView(n, w, h);
    svg.setAttribute("viewBox", viewBox(v, w, h));
  };
  /** px ekranu → jednostki viewBox; s = px na jednostkę (z wyśrodkowaniem jak preserveAspectRatio „meet”) */
  const toUnits = (cx: number, cy: number) => {
    const { w, h } = size(), r = svg.getBoundingClientRect();
    const vw = w / v.z, vh = h / v.z, s = Math.min(r.width / vw, r.height / vh);
    if (!s) return null; // niewidoczny (jsdom, zwinięty)
    return { s, x: v.x + (cx - r.left - (r.width - vw * s) / 2) / s, y: v.y + (cy - r.top - (r.height - vh * s) / 2) / s };
  };
  const zoomAround = (f: number, cx: number, cy: number) => {
    const p = toUnits(cx, cy), { w, h } = size();
    if (p) set(zoomAt(v, f, p.x, p.y, w, h));
  };

  const pts = new Map<number, { x: number; y: number }>();
  let pan = false;
  let pinch: { d: number; mx: number; my: number } | null = null;
  const two = () => {
    const [a, b] = [...pts.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
  };
  svg.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) {
      pinch = two();
      pan = false;
    } else if (pts.size === 1) {
      pan = !(handles && (e.target as Element).closest(handles));
    }
    if (pan || pinch) try { svg.setPointerCapture(e.pointerId); } catch { /* jsdom */ }
  });
  svg.addEventListener("pointermove", (e) => {
    const old = pts.get(e.pointerId);
    if (!old) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const { w, h } = size();
    if (pinch && pts.size >= 2) {
      const now = two(), p = toUnits(now.mx, now.my);
      if (p && pinch.d) {
        const n = zoomAt(v, now.d / pinch.d, p.x, p.y, w, h);
        const s = (p.s * n.z) / v.z; // px na jednostkę po powiększeniu
        set(panBy(n, -(now.mx - pinch.mx) / s, -(now.my - pinch.my) / s, w, h));
      }
      pinch = now;
    } else if (pan) {
      const p = toUnits(e.clientX, e.clientY);
      if (p) set(panBy(v, -(e.clientX - old.x) / p.s, -(e.clientY - old.y) / p.s, w, h));
    }
  });
  const up = (e: PointerEvent) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size) pan = false;
  };
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", up);
  svg.addEventListener("wheel", (e) => {
    const z = v.z;
    zoomAround(e.deltaY < 0 ? 1.25 : 0.8, e.clientX, e.clientY);
    if (v.z !== z) e.preventDefault(); // na 1× przewijanie w dół zostaje przewijaniem strony
  }, { passive: false });

  return {
    view: () => v,
    apply: () => set(v),
    zoomBy(f) {
      const { w, h } = size();
      set(zoomAt(v, f, v.x + w / v.z / 2, v.y + h / v.z / 2, w, h));
    },
    fit: () => set({ z: 1, x: 0, y: 0 }),
    pinching: () => pinch !== null,
  };
}
