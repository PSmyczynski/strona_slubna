/**
 * Choreografia otwarcia (Web Animations API, tylko transform i opacity) — przeniesiona z makiety burgund.html v2.
 * Czasy w ms (telefon / komputer, gdy się różnią):
 *   0–150        nacisk na pieczęć (skala 0,96, cień maleje)
 *   150–710      pieczęć pęka: połówki rozchodzą się (−13° / +11°) i spadają z przyspieszeniem; 4 okruchy
 *   0–220        gaśnie „OTWÓRZ ZAPROSZENIE”; 250–750 powitanie
 *   450–1350     klapka otwiera się w 3D (rotateX 0→180°, perspektywa 1200 px z oka widza); w 900 ms (90°) schodzi
 *                pod kartę; równocześnie (400–1200) kamera cofa się (koperta → ×0,72–0,88 i w dół)
 *   1350–2050    karta wysuwa się z kieszeni (przeciągnięcie ~3,5 % i osiadanie)
 *   2100 →       koperta spada jak pod wpływem grawitacji; gdy kieszeń odsłoni kartę, karta rusza
 *   ~2400–3300   FLIP: karta płynnie przechodzi w pierwszy ekran strony; tło przenika w papier
 *   3300         koniec (strona pod spodem wygląda identycznie)
 */
import { flipCss, flipTransform } from "./flip";
import type { EnvelopeParts } from "./dom";
import { clamp, type Geometry } from "./layout";
import type { Rect } from "./flip";

export const T_END = 3300;

const FLAP = "cubic-bezier(.45,.05,.55,.95)";   // symetryczna: 90° dokładnie w połowie
const GRAVITY = "cubic-bezier(.11,0,.5,0)";     // ≈ t² (swobodny spadek)
const CAM = "cubic-bezier(.42,0,.25,1)";        // kamera wyprzedza klapkę

/** Krzywa cubic-bezier jak w CSS (do próbkowania ruchu karty złożonego z ruchem kamery). */
export function bezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const B = (u: number, a: number, b: number) => 3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0, hi = 1, u = t;
    for (let i = 0; i < 28; i++) {
      u = (lo + hi) / 2;
      if (B(u, x1, x2) < t) lo = u;
      else hi = u;
    }
    return B(u, y1, y2);
  };
}

const easeCam = bezier(0.42, 0, 0.25, 1);
const easeUp = bezier(0.25, 0.6, 0.3, 1);
const easeSettle = bezier(0.45, 0, 0.55, 1);
const easeGravity = bezier(0.11, 0, 0.5, 0);
const easeFlip = bezier(0.42, 0, 0.18, 1);

const T = (x: number, y: number, k: number) => flipCss({ x, y, sx: k, sy: k });

export interface Timeline {
  camA: number;
  camB: number;
  slideA: number;
  slideM: number;
  slideB: number;
  dropA: number;
  dropDur: number;
  dropTotal: number;
  tClear: number;
  flipA: number;
  flipB: number;
}

export function computeTimeline(G: Geometry): Timeline {
  const c = G.card, cam = G.cam;
  const camA = 400, camB = 1200;
  const slideA = 1350, slideB = 2050, slideM = slideA + (slideB - slideA) * 0.72;
  const dropA = slideB + 50, dropDur = 760, dropTotal = G.vh - cam.cy + 60;
  const clear = Math.max(0, cam.k * (c.yOut + c.ch - G.ey) + 24);   // o ile koperta musi opaść, by odsłonić kartę
  const tClear = dropDur * Math.sqrt(Math.min(1, clear / dropTotal));
  const flipA = Math.round(dropA + tClear * 0.7);
  return { camA, camB, slideA, slideM, slideB, dropA, dropDur, dropTotal, tClear, flipA, flipB: T_END };
}

/** Kamera w chwili p ∈ [0, 1]: skala i położenie środka górnej krawędzi koperty. */
function camAt(G: Geometry, p: number) {
  const cam = G.cam, k = 1 + (cam.k - 1) * p;
  return { k, x: cam.px + (cam.cx - cam.px) * p, y: cam.py + (cam.cy - cam.py) * p };
}

/** Przesunięcie i skala warstw koperty w chwili t (to samo co layerKeyframes, liczone w JS). */
export function layerAt(G: Geometry, tl: Timeline, t: number): { x: number; y: number; k: number } {
  const e1 = camAt(G, 1);
  const ex1 = e1.x + e1.k * (G.ex - G.cam.px) - G.ex, ey1 = e1.y - G.ey;
  const p = easeCam(clamp((t - tl.camA) / (tl.camB - tl.camA), 0, 1));
  const drop = tl.dropTotal * easeGravity(clamp((t - tl.dropA) / tl.dropDur, 0, 1));
  return { x: ex1 * p, y: ey1 * p + drop, k: 1 + (e1.k - 1) * p };
}

/** Karta na ekranie (współrzędne sceny) w chwili t: przesunięcie lewego górnego rogu i skala. */
function cardOnScreen(G: Geometry, tl: Timeline, t: number, hero: Rect): { x: number; y: number; s: number } {
  const c = G.card, cam = G.cam;
  const { camA, camB, slideA, slideM, slideB, flipA, flipB } = tl;
  if (t > flipA) {
    const a = cardOnScreen(G, tl, flipA, hero);
    if (!c.flip) return a;
    // FLIP: z położenia nad kopertą w prostokąt pierwszego ekranu (jednakowa skala, gdy proporcje się zgadzają)
    const e = easeFlip(clamp((t - flipA) / (flipB - flipA), 0, 1));
    const f = flipTransform({ x: 0, y: 0, width: c.W, height: c.H }, hero);
    return { x: a.x + (f.x - a.x) * e, y: a.y + (f.y - a.y) * e, s: a.s + (f.sx - a.s) * e };
  }
  let y = c.yOut;
  if (t <= slideA) y = c.yIn;
  else if (t <= slideM) y = c.yIn + (c.yOut - c.over - c.yIn) * easeUp((t - slideA) / (slideM - slideA));
  else if (t <= slideB) y = c.yOut - c.over + c.over * easeSettle((t - slideM) / (slideB - slideM));
  const m = camAt(G, easeCam(clamp((t - camA) / (camB - camA), 0, 1)));
  return { x: m.x + m.k * (c.x - cam.px), y: m.y + m.k * (y - cam.py), s: m.k * c.s };
}

/**
 * Karta: ruch w kopercie złożony z ruchem kamery, potem FLIP do pierwszego ekranu (`hero`, domyślnie z geometrii);
 * próbkowane co 20 ms. Karta leży w pudełku przycinającym, które porusza się jak warstwy koperty — klatki są w jego
 * układzie (odwrotność layerAt), więc na ekranie karta jedzie dokładnie po tej samej drodze co dawniej.
 * Bez pierwszego ekranu (`card.flip = false`) karta zatrzymuje się w chwili flipA nad kopertą (potem gaśnie cała scena).
 */
export function cardKeyframes(G: Geometry, tl: Timeline, hero?: Rect): Keyframe[] {
  const c = G.card, { camA } = tl;
  const target = hero ?? { x: c.hx, y: c.hy, width: c.W, height: c.H };
  const set = new Set<number>();
  for (let t = camA; t < T_END; t += 20) set.add(t);
  for (const t of [tl.slideA, tl.slideM, tl.slideB, tl.camB, tl.flipA, tl.dropA, tl.dropA + tl.dropDur, T_END]) set.add(Math.round(t));
  const times = [...set].filter((t) => t >= camA && t <= T_END).sort((a, b) => a - b);
  return times.map((t) => {
    const s = cardOnScreen(G, tl, t, target), L = layerAt(G, tl, t);
    const local = { x: G.ex + (s.x - G.ex - L.x) / L.k, y: G.ey + (s.y - G.ey - L.y) / L.k, sx: s.s / L.k, sy: s.s / L.k };
    return { transform: flipCss(local), offset: (t - camA) / (T_END - camA) };
  });
}

/** Warstwy koperty: kamera (camA–camB), postój, spadek z grawitacją. */
export function layerKeyframes(G: Geometry, tl: Timeline): Keyframe[] {
  const { camA, camB, dropA, dropDur, dropTotal } = tl;
  const e1 = camAt(G, 1);
  const ex1 = e1.x + e1.k * (G.ex - G.cam.px) - G.ex, ey1 = e1.y - G.ey;
  const span = dropA + dropDur - camA;
  return [
    { transform: T(0, 0, 1), easing: CAM },
    { transform: T(ex1, ey1, e1.k), offset: (camB - camA) / span },
    { transform: T(ex1, ey1, e1.k), offset: (dropA - camA) / span, easing: GRAVITY },
    { transform: T(ex1, ey1 + dropTotal, e1.k) },
  ];
}

export interface Player {
  anims: Animation[];
  timeline: Timeline;
  /** rozwiązuje się po T_END (albo po cancel) */
  finished: Promise<void>;
  /** zatrzymana klatka (podgląd / zrzuty ekranu) */
  freeze(t: number): void;
  cancel(): void;
}

/** Uruchamia całą choreografię na warstwach koperty. Rzuca, gdy przeglądarka nie ma Web Animations API. */
export function playChoreography(p: EnvelopeParts, G: Geometry, onLit: () => void, heroNow?: () => Rect | null): Player {
  if (typeof p.stage.animate !== "function") throw new Error("Brak Web Animations API");
  const anims: Animation[] = [];
  const cues: { ms: number; fn: () => void; id: number }[] = [];
  try {
    return choreograph(p, G, onLit, heroNow, anims, cues);
  } catch (e) {
    // wyjątek w połowie przygotowań: nic nie może zostać uruchomione
    cues.forEach((q) => clearTimeout(q.id));
    anims.forEach((a) => a.cancel());
    throw e;
  }
}

function choreograph(
  p: EnvelopeParts, G: Geometry, onLit: () => void, heroNow: (() => Rect | null) | undefined,
  anims: Animation[], cues: { ms: number; fn: () => void; id: number }[],
): Player {
  const tl = computeTimeline(G);
  const run = (node: Element, frames: Keyframe[], delay: number, dur: number, easing = "linear") => {
    const a = node.animate(frames, { delay: Math.round(delay), duration: Math.round(dur), easing, fill: "both" });
    anims.push(a);
    return a;
  };
  const cue = (ms: number, fn: () => void) => cues.push({ ms, fn, id: window.setTimeout(fn, ms) });

  const D = G.D, vh = G.vh;
  // 1. nacisk
  run(p.sealIn, [{ transform: "scale(1)" }, { transform: "scale(.96)" }], 0, 150, "cubic-bezier(.3,0,.4,1)");
  run(p.sShadow, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0.55, transform: "scale(.97)", offset: 0.4 }, { opacity: 0, transform: "scale(.97)" }], 0, 380, "ease-out");
  run(p.hint, [{ opacity: 1 }, { opacity: 0 }], 0, 220, "ease-out");
  if (p.skip) run(p.skip, [{ opacity: 0.72 }, { opacity: 0 }], 0, 220, "ease-out");
  // 2. pęknięcie: całość znika w 150 ms, pod nią leżą już dwie połówki — spadają z przyspieszeniem poza dół ekranu
  run(p.sWhole, [{ opacity: 1 }, { opacity: 1, offset: 0.999 }, { opacity: 0 }], 0, 150);
  const sTop = G.seal.y + G.seal.iy;
  const fall = Math.round(Math.max(vh * 0.5, vh - sTop + 24));
  for (const [node, sgn, rot, lag] of [[p.sLeft, -1, -13, 0], [p.sRight, 1, 11, 25]] as const) {
    const dx = sgn * D * 0.24;
    run(node, [{ opacity: 1 }, { opacity: 1, offset: 0.86 }, { opacity: 0 }], 150 + lag, 560 - lag);
    run(node, [
      { transform: "translate(0px,0px) rotate(0deg)", easing: "cubic-bezier(.2,.7,.4,1)" },
      { transform: `translate(${sgn * 5}px,1px) rotate(${rot * 0.2}deg)`, offset: 0.16, easing: "cubic-bezier(.4,0,.85,.5)" },
      { transform: `translate(${dx}px,${fall}px) rotate(${rot}deg)` },
    ], 150 + lag, 560 - lag);
  }
  p.crumbs.forEach((cr, i) => {
    const sx = [-1, 1, -0.6, 0.8][i], up = [14, 22, 10, 18][i], dx = sx * D * (0.18 + 0.06 * i);
    run(cr, [{ opacity: 0 }, { opacity: 1, offset: 0.04 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], 160 + i * 18, 580);
    run(cr, [
      { transform: "translate(0px,0px) rotate(0deg)", easing: "cubic-bezier(.2,.7,.4,1)" },
      { transform: `translate(${dx * 0.35}px,${-up}px) rotate(${sx * 60}deg)`, offset: 0.25, easing: "cubic-bezier(.5,0,.9,.5)" },
      { transform: `translate(${dx}px,${Math.round(fall * 0.9)}px) rotate(${sx * 220}deg)` },
    ], 160 + i * 18, 580);
  });
  // 3. klapka; napisy gasną; cień koronki odrywa się i gaśnie; cień podnoszonej klapki
  run(p.flap, [{ transform: "rotateX(0deg)" }, { transform: "rotateX(180deg)" }], 450, 900, FLAP);
  run(p.flapWrap, [{ zIndex: 6 }, { zIndex: 6, offset: 0.5 }, { zIndex: 2, offset: 0.5 }, { zIndex: 2 }], 450, 900);
  run(p.shadeFront, [{ opacity: 0 }, { opacity: 0.5 }], 450, 420, "ease-in");
  run(p.shadeBack, [{ opacity: 0.6 }, { opacity: 0 }], 830, 520, "ease-out");
  run(p.toText, [{ opacity: 1 }, { opacity: 0 }], 250, 500, "ease-in-out");   // powitanie gaśnie, gdy spadają po nim połówki pieczęci
  p.flapShadow.querySelectorAll(".env-lace").forEach((s) => run(s, [{ opacity: 1 }, { opacity: 0 }], 450, 420, "ease-in"));
  run(p.cast, [
    { opacity: 0, transform: "translateY(0px) scaleY(1)" },
    { opacity: 0.5, transform: `translateY(${Math.round(G.A * 0.06)}px) scaleY(1.14)`, offset: 0.4 },
    { opacity: 0, transform: "translateY(0px) scaleY(.35)" },
  ], 450, 700, "ease-in-out");

  // 4–6. karta: wysuwa się z kieszeni razem z ruchem kamery, potem FLIP do pierwszego ekranu. Pudełko przycinające
  // (dół koperty) jedzie razem z warstwami koperty, ale nie gaśnie.
  const lk = layerKeyframes(G, tl), span = tl.dropA + tl.dropDur - tl.camA;
  run(p.cardClip, lk, tl.camA, span);
  const cardAnim = run(p.card, cardKeyframes(G, tl), tl.camA, T_END - tl.camA);
  if (G.card.flip) {
    // tuż przed FLIP: pierwszy ekran zmierzony jeszcze raz (np. przewinięcie na iOS, zmiana paska adresu)
    cue(tl.flipA, () => {
      const r = heroNow?.();
      const c = G.card;
      if (!r || (Math.abs(r.x - c.hx) < 0.5 && Math.abs(r.y - c.hy) < 0.5 && Math.abs(r.width - c.W) < 0.5 && Math.abs(r.height - c.H) < 0.5)) return;
      const effect = cardAnim.effect as KeyframeEffect | null;
      if (effect && typeof effect.setKeyframes === "function") effect.setKeyframes(cardKeyframes(G, tl, r));
    });
    run(p.cardShadow, [{ opacity: 1 }, { opacity: 0 }], tl.flipB - 650, 600, "ease-in");
    const under = p.card.querySelector(".env-card__under");
    if (under) run(under, [{ opacity: 0 }, { opacity: 1 }], tl.flipB - 520, 470, "ease-in-out");
    // tło: z burgundu w papier pierwszego ekranu (także pas paska przewijania)
    run(p.light, [{ opacity: 0 }, { opacity: 1 }], tl.flipA, 800, "ease-in-out");
    cue(tl.flipA, onLit);
  } else {
    // bez pierwszego ekranu: karta gaśnie razem z całą sceną
    run(p.stage, [{ opacity: 1 }, { opacity: 0 }], tl.flipA, tl.flipB - tl.flipA, "ease-in-out");
  }
  // warstwy koperty: kamera, postój, spadek z grawitacją; gasną dopiero po odsłonięciu karty
  const fadeA = Math.max(tl.tClear, tl.dropDur * 0.6);
  for (const layer of p.layers) {
    run(layer, lk, tl.camA, span);
    run(layer, [{ opacity: 1 }, { opacity: 0 }], tl.dropA + fadeA, Math.max(80, tl.dropDur - fadeA), "ease-in");
  }

  let endTimer = 0;
  let resolveEnd!: () => void;
  const finished = new Promise<void>((r) => (resolveEnd = r));
  endTimer = window.setTimeout(resolveEnd, T_END);
  const clearCues = () => cues.forEach((q) => clearTimeout(q.id));

  return {
    anims,
    timeline: tl,
    finished,
    freeze(t) {
      clearTimeout(endTimer);
      anims.forEach((a) => {
        a.pause();
        a.currentTime = t;
      });
      clearCues();
      cues.filter((q) => q.ms <= t).forEach((q) => q.fn());
      if (t >= T_END) resolveEnd();
    },
    cancel() {
      clearTimeout(endTimer);
      clearCues();
      anims.forEach((a) => a.cancel());
      resolveEnd();
    },
  };
}
