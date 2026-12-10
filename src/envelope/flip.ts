/** FLIP: przekształcenie, które kładzie element o prostokącie `from` dokładnie na prostokącie `to`. */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** translate(x, y) scale(sx, sy) przy transform-origin: 0 0 */
export interface FlipTransform {
  x: number;
  y: number;
  sx: number;
  sy: number;
}

export function flipTransform(from: Rect, to: Rect): FlipTransform {
  return {
    x: to.x - from.x,
    y: to.y - from.y,
    sx: from.width > 0 ? to.width / from.width : 1,
    sy: from.height > 0 ? to.height / from.height : 1,
  };
}

/** Prostokąt `r` po przekształceniu `t` (origin w lewym górnym rogu `r`). */
export function applyFlip(r: Rect, t: FlipTransform): Rect {
  return { x: r.x + t.x, y: r.y + t.y, width: r.width * t.sx, height: r.height * t.sy };
}

export function flipCss(t: FlipTransform): string {
  const scale = t.sx === t.sy ? t.sx.toFixed(5) : `${t.sx.toFixed(5)},${t.sy.toFixed(5)}`;
  return `translate(${t.x.toFixed(2)}px,${t.y.toFixed(2)}px) scale(${scale})`;
}
