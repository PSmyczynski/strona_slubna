/**
 * Geometria planu sali — wspólna dla strony gościa i panelu.
 * Współrzędne stołów i krzeseł: x jako ułamek szerokości rzutu, y jako ułamek wysokości; `size` i stałe poniżej
 * to ułamki szerokości (w osi y mnożone przez `aspect` = szer./wys., żeby okrąg był okręgiem).
 */
import type { Table } from "../api/types";

/** głębokość prostokątnego stołu względem jego długości */
export const TABLE_DEPTH = 0.35;
/** odstęp środka krzesła od krawędzi stołu */
export const CHAIR_GAP = 0.018;
/** promień krzesła */
export const CHAIR_R = 0.012;

type Pt = { x: number; y: number };

/** Wektory krzeseł względem środka stołu (jednostki: szerokość rzutu), zgodnie z ruchem wskazówek zegara. */
function offsets(t: Table): Pt[] {
  const n = Math.max(0, Math.floor(t.seats));
  if (t.shape === "round") {
    const r = t.size / 2 + CHAIR_GAP;
    return Array.from({ length: n }, (_, i) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;   // od „godziny 12”
      return { x: r * Math.cos(a), y: r * Math.sin(a) };
    });
  }
  const len = t.size, half = (t.size * TABLE_DEPTH) / 2 + CHAIR_GAP;
  const top = Math.ceil(n / 2), bottom = n - top;
  const along = (k: number, count: number) => -len / 2 + (len * (k + 0.5)) / count;
  const pts: Pt[] = [];
  for (let k = 0; k < top; k++) pts.push({ x: along(k, top), y: -half });                 // górny bok: od lewej
  for (let k = bottom - 1; k >= 0; k--) pts.push({ x: along(k, bottom), y: half });       // dolny bok: od prawej
  // obrót o 90° zgodnie z ruchem wskazówek: (x, y) → (−y, x)
  return t.rotated ? pts.map((p) => ({ x: -p.y, y: p.x })) : pts;
}

/** Środki krzeseł w ułamkach szerokości/wysokości rzutu; kolejność = numeracja (krzesło 1 = indeks 0). */
export function seatPositions(t: Table, aspect: number): Pt[] {
  return offsets(t).map((o) => ({ x: t.x + o.x, y: t.y + o.y * aspect }));
}

/** Rzut sali z Dysku (plik udostępniony jak zdjęcia galerii). */
export function hallImageUrl(imageId: string): string {
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(imageId)}&sz=w2000`;
}
