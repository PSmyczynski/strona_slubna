/**
 * Powitanie na kieszeni koperty dla dowolnych imion z arkusza. Wzór to „Kochani / ANNA I TOMEK”: gdy napis się mieści,
 * zostaje dokładnie w rozmiarach z CSS. Inaczej, po kolei:
 *  - odstęp między linią odręczną a wersalikami rośnie o tyle, o ile atrament schodzi niżej / sięga wyżej niż we wzorze
 *    (litery z laską w dół w „Zapraszamy”, akcenty w „ŚLUB”), żeby odstęp atramentu był taki jak we wzorze;
 *  - długie imiona: mniejsze wersaliki i ciaśniejsze rozstrzelenie w jednym wierszu (do 10,5 px), potem dwa wiersze
 *    (do 9,5 px), w ostateczności jeden wiersz 9,5 px.
 */
import type { EnvelopeParts } from "./dom";

const REF_SCRIPT = "Kochani";
const REF_CAPS = "ANNA I TOMEK";
/** najmniejsze wersaliki: w jednym wierszu (zanim przejdą na dwa) i w ogóle */
const MIN_FS_ONE = 10.5;
const MIN_FS = 9.5;

let ctx: CanvasRenderingContext2D | null | undefined;
const canvas = () => (ctx === undefined ? (ctx = document.createElement("canvas").getContext("2d")) : ctx);
const fontOf = (cs: CSSStyleDeclaration) => `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
const shown = (el: HTMLElement, cs: CSSStyleDeclaration) => {
  const t = el.textContent?.trim() ?? "";
  return cs.textTransform === "uppercase" ? t.toLocaleUpperCase("pl") : t;
};

/** O ile atrament linii odręcznej schodzi niżej, a wersalików sięga wyżej niż w „Kochani / ANNA I TOMEK”. */
function extraGap(script: HTMLElement, caps: HTMLElement): number {
  const c = canvas();
  if (!c || script.hidden || !script.textContent?.trim() || !caps.textContent?.trim()) return 0;
  const scs = getComputedStyle(script), ccs = getComputedStyle(caps);
  c.font = fontOf(scs);
  const down = c.measureText(shown(script, scs)).actualBoundingBoxDescent - c.measureText(REF_SCRIPT).actualBoundingBoxDescent;
  c.font = fontOf(ccs);
  const up = c.measureText(shown(caps, ccs)).actualBoundingBoxAscent - c.measureText(REF_CAPS).actualBoundingBoxAscent;
  return Math.max(0, down) + Math.max(0, up);
}

/** Szerokość wersalików (bez rozstrzelenia po ostatniej literze) i liczba wierszy. */
export const capsWidth = (caps: HTMLElement) => (caps.textContent?.trim() ? measure(caps).w : 0);

function measure(caps: HTMLElement): { w: number; lines: number } {
  const r = document.createRange();
  r.selectNodeContents(caps);
  const ls = parseFloat(getComputedStyle(caps).letterSpacing) || 0;
  const lines = new Set([...r.getClientRects()].map((q) => Math.round(q.top))).size;
  return { w: r.getBoundingClientRect().width - ls, lines };
}

const RESET = ["font-size", "letter-spacing", "text-indent", "white-space", "max-width", "margin-inline", "margin-top", "text-wrap", "line-height"];

/** Dopasowuje wersaliki powitania do szerokości `maxW` (px). */
export function fitGreeting(p: Pick<EnvelopeParts, "toScript" | "toCaps">, maxW: number): void {
  const { toScript: script, toCaps: caps } = p;
  for (const prop of RESET) caps.style.removeProperty(prop);
  if (!caps.textContent?.trim()) return;

  const cs0 = getComputedStyle(caps);
  const baseFs = parseFloat(cs0.fontSize) || 12;
  const baseLs = (parseFloat(cs0.letterSpacing) || 0) / baseFs;
  const mt0 = (parseFloat(cs0.marginTop) || 0) + extraGap(script, caps);
  caps.style.marginTop = `${mt0}px`;
  if (measure(caps).w <= maxW) return;

  const apply = (fs: number, ls: number, lines: number) => {
    caps.style.fontSize = `${fs}px`;
    caps.style.letterSpacing = `${ls}em`;
    caps.style.textIndent = `${ls}em`;
    caps.style.whiteSpace = "nowrap";
    caps.style.removeProperty("max-width");
    caps.style.removeProperty("text-wrap");
    caps.style.removeProperty("line-height");
    caps.style.marginTop = `${mt0}px`;
    if (lines === 2) {
      const w = measure(caps).w;
      // dwa wiersze: odstęp od linii odręcznej liczony od obrysu wiersza, nie od atramentu — dokładamy pustkę nad literami
      const c = canvas();
      if (c) {
        c.font = fontOf(getComputedStyle(caps));
        const m = c.measureText(shown(caps, getComputedStyle(caps)));
        caps.style.marginTop = `${mt0 + Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent)}px`;
      }
      caps.style.lineHeight = "1.3";
      caps.style.whiteSpace = "normal";
      caps.style.setProperty("text-wrap", "balance");
      caps.style.maxWidth = `${Math.min(Math.floor(maxW), Math.ceil(w * 0.6))}px`;
      caps.style.marginInline = "auto";
    }
  };
  const tight = Math.min(baseLs, 0.24);
  const plans: [ls: number, lines: number, min: number][] = [
    [baseLs, 1, MIN_FS_ONE], [tight, 1, MIN_FS_ONE], [baseLs, 2, MIN_FS], [tight, 2, MIN_FS], [tight, 1, MIN_FS],
  ];
  const words = /\s/.test(caps.textContent.trim());
  for (const [ls, lines, min] of plans) {
    if (lines === 2 && !words) continue;
    for (let fs = baseFs; ; fs = Math.max(min, fs * 0.96)) {
      apply(fs, ls, lines);
      const m = measure(caps);
      if (m.lines === lines && m.w <= maxW) return;
      if (fs <= min) break;
    }
  }
  // nic nie pasuje (skrajnie długi tekst) — zostaje najmniejszy wariant
}
