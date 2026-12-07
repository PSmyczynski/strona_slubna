/**
 * Choreografia otwarcia: wosk pęka jak w pierwotnej wersji (burgund), potem — jak w zaproszeniu z TikToka (blahaus) —
 * zamknięta koperta przechodzi ruchem i przenikaniem w otwartą kopertę na pierwszym ekranie strony, a z jej kieszeni
 * po kolei wychodzą karty. Web Animations API, tylko transform i opacity. Czasy w ms (spokojne tempo — prośba Piotra):
 *   0–150      nacisk na pieczęć (skala 0,96, cień maleje); gaśnie „OTWÓRZ ZAPROSZENIE” (i „Pomiń”)
 *   150–740    pieczęć pęka: połówki rozchodzą się (−13° / +11°) i spadają z przyspieszeniem; 4 okruchy; 250–750 powitanie gaśnie
 *   700–2000   koperta jedzie i maleje do kieszeni otwartej koperty na stronie (FLIP); gaśnie od 1000 ms
 *   650–1950   tło z różami przenika w papier strony
 *   950 →      elementy pierwszego ekranu z [data-env-intro] pojawiają się po kolei co 170 ms (każdy 1100 ms)
 *   koniec     gdy skończy się ostatni z nich (najwcześniej 2000)
 */
import { flipCss, type FlipTransform, type Rect } from "./flip";
import type { EnvelopeParts } from "./dom";
import type { Geometry } from "./layout";

export const MOVE = { a: 700, dur: 1300 };
export const INTRO = { a: 950, step: 170, dur: 1100 };
const EASE = "cubic-bezier(.45,0,.2,1)";
const EASE_OUT = "cubic-bezier(.2,.7,.25,1)";

/** Koniec animacji przy `n` elementach pierwszego ekranu. */
export const endTime = (n: number) => Math.max(MOVE.a + MOVE.dur, n > 0 ? INTRO.a + (n - 1) * INTRO.step + INTRO.dur : 0);

/**
 * Koperta (prostokąt w scenie) → kieszeń otwartej koperty na stronie: jednakowa skala według szerokości, dół koperty
 * na dole kieszeni (transform-origin: 0 0 kontenera leżącego w (0, 0) sceny).
 */
export function moveTransform(G: Pick<Geometry, "ex" | "ey" | "ew" | "eh">, to: Rect): FlipTransform {
  const k = to.width / G.ew;
  return { x: to.x - k * G.ex, y: to.y + to.height - k * (G.ey + G.eh), sx: k, sy: k };
}

/** Wejście elementu pierwszego ekranu według `data-env-intro`: rise (z kieszeni), pop (pieczęć), fade. */
export function introFrames(kind: string | undefined): Keyframe[] {
  if (kind === "rise") return [{ opacity: 0, transform: "translateY(38%)" }, { opacity: 1, transform: "none" }];
  if (kind === "pop") return [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }];
  return [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }];
}

export interface Player {
  anims: Animation[];
  /** koniec (ms) */
  end: number;
  /** rozwiązuje się po końcu (albo po cancel) */
  finished: Promise<void>;
  /** zatrzymana klatka (podgląd / zrzuty ekranu) */
  freeze(t: number): void;
  cancel(): void;
}

export interface Cast {
  /** kieszeń otwartej koperty na stronie (współrzędne sceny); null → koperta tylko gaśnie w miejscu */
  to: Rect | null;
  /** elementy pierwszego ekranu, które pojawiają się po kolei */
  intro: HTMLElement[];
  /** tło strony (pas paska przewijania) przechodzi w papier */
  onLit: () => void;
}

/** Uruchamia choreografię. Rzuca, gdy przeglądarka nie ma Web Animations API. */
export function playChoreography(p: EnvelopeParts, G: Geometry, cast: Cast): Player {
  if (typeof p.stage.animate !== "function") throw new Error("Brak Web Animations API");
  const anims: Animation[] = [];
  const cues: { ms: number; fn: () => void; id: number }[] = [];
  const run = (node: Element, frames: Keyframe[], delay: number, dur: number, easing = "linear") => {
    const a = node.animate(frames, { delay: Math.round(delay), duration: Math.round(dur), easing, fill: "both" });
    anims.push(a);
    return a;
  };
  const cue = (ms: number, fn: () => void) => cues.push({ ms, fn, id: window.setTimeout(fn, ms) });
  const end = endTime(cast.intro.length);

  try {
    // 1. nacisk; napisy pod pieczęcią gasną
    run(p.sealIn, [{ transform: "scale(1)" }, { transform: "scale(.96)" }], 0, 150, "cubic-bezier(.3,0,.4,1)");
    run(p.sShadow, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0.55, transform: "scale(.97)", offset: 0.4 }, { opacity: 0, transform: "scale(.97)" }], 0, 380, "ease-out");
    run(p.hint, [{ opacity: 1 }, { opacity: 0 }], 0, 264, "ease-out");
    if (p.skip) run(p.skip, [{ opacity: 0.72 }, { opacity: 0 }], 0, 264, "ease-out");
    // 2. pęknięcie (jak w pierwotnej wersji): całość znika w 150 ms, pod nią leżą już dwie połówki — spadają
    //    z przyspieszeniem poza dół ekranu; okruchy podskakują i lecą za nimi; powitanie gaśnie pod spadającym woskiem
    run(p.sWhole, [{ opacity: 1 }, { opacity: 1, offset: 0.999 }, { opacity: 0 }], 0, 150);
    const D = G.D, fall = Math.round(Math.max(G.vh * 0.5, G.vh - (G.seal.y + G.seal.iy) + 24));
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
    run(p.toText, [{ opacity: 1 }, { opacity: 0 }], 250, 500, "ease-in-out");
    // 3. koperta przechodzi w kieszeń na stronie i gaśnie, tło przenika w papier
    if (cast.to) {
      const t = flipCss(moveTransform(G, cast.to));
      run(p.obj, [{ transform: "translate(0px,0px) scale(1)" }, { transform: t }], MOVE.a, MOVE.dur, EASE);
    }
    run(p.obj, [{ opacity: 1 }, { opacity: 0 }], MOVE.a + 300, MOVE.dur - 300, "ease-in");
    run(p.bg, [{ opacity: 1 }, { opacity: 0 }], 650, 1300, "ease-in-out");
    cue(650, cast.onLit);
    // 4. pierwszy ekran: otwarta koperta i karty wychodzą z kieszeni po kolei
    cast.intro.forEach((el, i) => run(el, introFrames(el.dataset.envIntro), INTRO.a + i * INTRO.step, INTRO.dur, EASE_OUT));
  } catch (e) {
    // wyjątek w połowie przygotowań: nic nie może zostać uruchomione
    cues.forEach((q) => clearTimeout(q.id));
    anims.forEach((a) => a.cancel());
    throw e;
  }

  let resolveEnd!: () => void;
  const finished = new Promise<void>((r) => (resolveEnd = r));
  const endTimer = window.setTimeout(resolveEnd, end);
  const clearCues = () => cues.forEach((q) => clearTimeout(q.id));

  return {
    anims,
    end,
    finished,
    freeze(t) {
      clearTimeout(endTimer);
      anims.forEach((a) => {
        a.pause();
        a.currentTime = t;
      });
      clearCues();
      cues.filter((q) => q.ms <= t).forEach((q) => q.fn());
      if (t >= end) resolveEnd();
    },
    cancel() {
      clearTimeout(endTimer);
      clearCues();
      anims.forEach((a) => a.cancel());
      resolveEnd();
    },
  };
}
