import { describe, expect, it, vi } from "vitest";
import { buildEnvelope } from "./dom";
import { applyFlip } from "./flip";
import { computeGeometry, envelopeBox } from "./layout";
import { INTRO, MOVE, endTime, introFrames, moveTransform, playChoreography } from "./timeline";

const M = { greetH: 56, hintT: 13, hintH: 44 };
const geo = (vw: number, vh: number) => computeGeometry(envelopeBox(vw, vh), M);

describe("moveTransform", () => {
  it("koperta ląduje w kieszeni na stronie: ta sama szerokość, dół do dołu, bez zniekształceń", () => {
    for (const g of [geo(390, 844), geo(1366, 768)]) {
      const to = { x: 40, y: 120, width: 300, height: 190 };
      const t = moveTransform(g, to);
      expect(t.sx).toBe(t.sy);
      const r = applyFlip({ x: 0, y: 0, width: g.vw, height: g.vh }, t);   // kontener koperty = cała scena
      const left = r.x + g.ex * t.sx, bottom = r.y + (g.ey + g.eh) * t.sy;
      expect(left).toBeCloseTo(to.x, 6);
      expect(g.ew * t.sx).toBeCloseTo(to.width, 6);
      expect(bottom).toBeCloseTo(to.y + to.height, 6);
    }
  });
});

describe("endTime / introFrames", () => {
  it("koniec: po ostatnim elemencie pierwszego ekranu, nigdy przed końcem ruchu koperty; pierwszy ekran (5 elementów) ≤ 3 s", () => {
    expect(endTime(0)).toBe(MOVE.a + MOVE.dur);
    expect(endTime(8)).toBe(INTRO.a + 7 * INTRO.step + INTRO.dur);
    expect(endTime(5)).toBeLessThanOrEqual(3000);
  });

  it("każde wejście zaczyna się niewidoczne i kończy w naturalnym stanie elementu", () => {
    for (const kind of ["rise", "pop", "fade", undefined]) {
      const f = introFrames(kind);
      expect(f[0].opacity).toBe(0);
      expect(f[f.length - 1]).toMatchObject({ opacity: 1, transform: "none" });
    }
  });
});

describe("playChoreography", () => {
  const parts = () => buildEnvelope({ greeting: { script: "Kochani", caps: "Anna i Tomek" }, initials: "N & P", showSkip: false, assets: "/" });

  it("elementy pierwszego ekranu ruszają po kolei, co INTRO.step", () => {
    const calls: { el: Element; delay: number }[] = [];
    const orig = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = function (this: HTMLElement, _f: unknown, o?: number | KeyframeAnimationOptions) {
      calls.push({ el: this, delay: typeof o === "object" ? Number(o.delay) : 0 });
      return { cancel() {}, pause() {}, currentTime: 0 } as unknown as Animation;
    } as typeof HTMLElement.prototype.animate;
    try {
      const intro = [0, 1, 2].map(() => document.createElement("div"));
      const pl = playChoreography(parts(), geo(390, 844), { to: { x: 0, y: 0, width: 200, height: 130 }, intro, onLit() {} });
      expect(intro.map((el) => calls.find((c) => c.el === el)?.delay)).toEqual([0, 1, 2].map((i) => INTRO.a + i * INTRO.step));
      expect(pl.end).toBe(endTime(3));
      pl.cancel();
    } finally {
      HTMLElement.prototype.animate = orig;
    }
  });

  it("wyjątek w połowie przygotowań → wszystko, co zdążyło ruszyć, jest anulowane, a sygnały nie wystrzelą", () => {
    vi.useFakeTimers();
    const fakes: { cancel: ReturnType<typeof vi.fn> }[] = [];
    const orig = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = function (this: HTMLElement) {
      if (this.classList.contains("env-bg")) throw new Error("animacja tła się nie udała");
      const a = { cancel: vi.fn(), pause: vi.fn(), currentTime: 0, effect: null, finished: Promise.resolve() };
      fakes.push(a);
      return a as unknown as Animation;
    } as typeof HTMLElement.prototype.animate;
    try {
      const onLit = vi.fn();
      const cast = { to: { x: 0, y: 0, width: 200, height: 130 }, intro: [], onLit };
      expect(() => playChoreography(parts(), geo(390, 844), cast)).toThrow("animacja tła");
      expect(fakes.length).toBeGreaterThan(3);
      expect(fakes.every((a) => a.cancel.mock.calls.length === 1)).toBe(true);
      vi.advanceTimersByTime(endTime(0) + 100);
      expect(onLit).not.toHaveBeenCalled();
    } finally {
      HTMLElement.prototype.animate = orig;
      vi.useRealTimers();
    }
  });
});
