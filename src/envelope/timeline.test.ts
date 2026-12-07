import { describe, expect, it, vi } from "vitest";
import { buildEnvelope } from "./dom";
import { cardClipBox, computeGeometry, envelopeBox, type Geometry } from "./layout";
import { T_END, bezier, cardKeyframes, computeTimeline, layerAt, layerKeyframes, playChoreography, type Timeline } from "./timeline";

const M = { greetH: 56, hintT: 13, hintH: 44 };
const geo = (vw: number, vh: number, withHero = true) =>
  computeGeometry(envelopeBox(vw, vh), M, withHero ? { x: 0, y: 0, width: vw, height: vh } : null);

describe("bezier", () => {
  it("końce 0 i 1, symetryczna krzywa w połowie 0,5", () => {
    const f = bezier(0.45, 0.05, 0.55, 0.95);
    expect(f(0)).toBe(0);
    expect(f(1)).toBe(1);
    expect(f(0.5)).toBeCloseTo(0.5, 4);
  });
});

describe("computeTimeline", () => {
  it("pełna animacja ≤ 3,5 s, kolejność etapów jak w makiecie", () => {
    for (const g of [geo(390, 844), geo(1366, 768)]) {
      const t = computeTimeline(g);
      expect(t.flipB).toBe(T_END);
      expect(T_END).toBeLessThanOrEqual(3500);
      const order = [t.camA, t.camB, t.slideA, t.slideM, t.slideB, t.dropA, t.flipA, t.flipB];
      expect([...order].sort((a, b) => a - b)).toEqual(order);
    }
  });

  it("karta wysuwa się 1350–2050 ms (telefon: dłuższa droga szerszej karty, jak na komputerze)", () => {
    expect(computeTimeline(geo(390, 844))).toMatchObject({ slideA: 1350, slideB: 2050, dropA: 2100 });
    expect(computeTimeline(geo(1366, 768))).toMatchObject({ slideA: 1350, slideB: 2050, dropA: 2100 });
  });
});

describe("cardKeyframes", () => {
  // karta leży w pudełku przycinającym, które porusza się jak warstwy koperty: na ekranie = warstwa ∘ karta
  const parse = (k: Keyframe) => {
    const m = /translate\(([-\d.]+)px,([-\d.]+)px\) scale\(([-\d.]+)\)/.exec(String(k.transform))!;
    return { x: Number(m[1]), y: Number(m[2]), s: Number(m[3]) };
  };
  const onScreen = (g: Geometry, tl: Timeline, k: Keyframe) => {
    const l = parse(k), t = tl.camA + Number(k.offset) * (T_END - tl.camA), L = layerAt(g, tl, t);
    return { x: g.ex + L.x + L.k * (l.x - g.ex), y: g.ey + L.y + L.k * (l.y - g.ey), s: L.k * l.s, t };
  };

  it("start: karta w kopercie; koniec: na ekranie dokładnie pierwszy ekran (FLIP)", () => {
    for (const g of [geo(390, 844), geo(360, 640), geo(1366, 768)]) {
      const c = g.card, tl = computeTimeline(g), kf = cardKeyframes(g, tl);
      expect(kf[0].offset).toBe(0);
      expect(kf[kf.length - 1].offset).toBe(1);
      const first = onScreen(g, tl, kf[0]);
      expect(first.x).toBeCloseTo(c.x, 1);
      expect(first.y).toBeCloseTo(c.yIn, 1);
      expect(first.s).toBeCloseTo(c.s, 4);
      const last = onScreen(g, tl, kf[kf.length - 1]);
      expect(last.x).toBeCloseTo(c.hx, 1);
      expect(last.y).toBeCloseTo(c.hy, 1);
      expect(last.s).toBeCloseTo(1, 4);
      const offsets = kf.map((k: Keyframe) => Number(k.offset));
      expect(offsets.every((o: number, i: number) => i === 0 || o > offsets[i - 1])).toBe(true);
    }
  });

  it("karta nie wychodzi poza pudełko przycinające z boków i z góry; po wysunięciu nic jej nie przycina", () => {
    for (const g of [geo(320, 568), geo(390, 844), geo(768, 1024), geo(844, 390), geo(1366, 768), geo(1920, 1080)]) {
      const tl = computeTimeline(g), kf = cardKeyframes(g, tl), b = cardClipBox(g);
      for (const k of kf) {
        const l = parse(k), t = tl.camA + Number(k.offset) * (T_END - tl.camA);
        const x0 = l.x, y0 = l.y, x1 = l.x + g.card.W * l.s, y1 = l.y + g.card.H * l.s;
        expect(x0).toBeGreaterThanOrEqual(b.left);
        expect(x1).toBeLessThanOrEqual(b.left + b.width);
        expect(y0).toBeGreaterThanOrEqual(b.top);
        if (t >= tl.slideB) expect(y1).toBeLessThanOrEqual(g.ey + g.eh + 0.5);
      }
    }
  });

  it("inny prostokąt pierwszego ekranu (np. przewinięta strona) → koniec FLIP w nowym miejscu", () => {
    const g = geo(390, 844), tl = computeTimeline(g);
    const kf = cardKeyframes(g, tl, { x: 0, y: -40, width: 390, height: 844 });
    const last = onScreen(g, tl, kf[kf.length - 1]);
    expect(last.y).toBeCloseTo(-40, 1);
    expect(onScreen(g, tl, kf[0]).y).toBeCloseTo(g.card.yIn, 1);
  });

  it("bez pierwszego ekranu: karta zatrzymuje się nad kopertą i nie spada z nią (bez skalowania do 1)", () => {
    const g = geo(390, 844, false), tl = computeTimeline(g), kf = cardKeyframes(g, tl);
    const atFlip = kf.find((k: Keyframe) => Math.abs(Number(k.offset) * (T_END - tl.camA) + tl.camA - tl.flipA) < 1)!;
    const a = onScreen(g, tl, atFlip), z = onScreen(g, tl, kf[kf.length - 1]);
    expect(z.y).toBeCloseTo(a.y, 1);
    expect(z.s).toBeCloseTo(a.s, 4);
    expect(z.s).toBeLessThan(0.99);
  });
});

describe("layerKeyframes", () => {
  it("kamera: górna krawędź koperty (środek) trafia w punkt kamery, potem spadek w dół", () => {
    const g = geo(390, 844), t = computeTimeline(g), kf = layerKeyframes(g, t);
    expect(kf[0].transform).toBe("translate(0.00px,0.00px) scale(1.00000)");
    const m = /translate\(([-\d.]+)px,([-\d.]+)px\) scale\(([\d.]+)\)/.exec(String(kf[1].transform))!;
    const [x, y, k] = [Number(m[1]), Number(m[2]), Number(m[3])];
    expect(g.ex + x + (k * g.ew) / 2).toBeCloseTo(g.cam.cx, 1);
    expect(g.ey + y).toBeCloseTo(g.cam.cy, 1);
    const last = /translate\(([-\d.]+)px,([-\d.]+)px\)/.exec(String(kf[3].transform))!;
    expect(Number(last[2])).toBeGreaterThan(y + g.vh / 4);
  });
});

describe("layerAt", () => {
  it("zgadza się z klatkami warstw: start, koniec kamery, koniec spadku", () => {
    const g = geo(390, 844), tl = computeTimeline(g), kf = layerKeyframes(g, tl);
    const parse = (k: Keyframe) => /translate\(([-\d.]+)px,([-\d.]+)px\) scale\(([\d.]+)\)/.exec(String(k.transform))!.slice(1).map(Number);
    const near = (a: number[], b: { x: number; y: number; k: number }) => {
      expect(b.x).toBeCloseTo(a[0], 1);
      expect(b.y).toBeCloseTo(a[1], 1);
      expect(b.k).toBeCloseTo(a[2], 4);
    };
    near(parse(kf[0]), layerAt(g, tl, 0));
    near(parse(kf[1]), layerAt(g, tl, tl.camB));
    near(parse(kf[2]), layerAt(g, tl, tl.dropA));
    near(parse(kf[3]), layerAt(g, tl, tl.dropA + tl.dropDur));
    near(parse(kf[3]), layerAt(g, tl, T_END));
  });
});

describe("playChoreography", () => {
  it("wyjątek w połowie przygotowań → wszystko, co zdążyło ruszyć, jest anulowane, a sygnały nie wystrzelą", () => {
    vi.useFakeTimers();
    const fakes: { cancel: ReturnType<typeof vi.fn> }[] = [];
    const orig = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = function (this: HTMLElement) {
      if (this.classList.contains("env-layer")) throw new Error("animacja warstwy się nie udała");
      const a = { cancel: vi.fn(), pause: vi.fn(), currentTime: 0, effect: null, finished: Promise.resolve() };
      fakes.push(a);
      return a as unknown as Animation;
    } as typeof HTMLElement.prototype.animate;
    try {
      const p = buildEnvelope({ greeting: { script: "Kochani", caps: "Anna i Tomek" }, initials: "N & P", showSkip: false, assets: "/" });
      const onLit = vi.fn();
      expect(() => playChoreography(p, geo(390, 844), onLit)).toThrow("animacja warstwy");
      expect(fakes.length).toBeGreaterThan(5);
      expect(fakes.every((a) => a.cancel.mock.calls.length === 1)).toBe(true);
      vi.advanceTimersByTime(T_END + 100);
      expect(onLit).not.toHaveBeenCalled();
    } finally {
      HTMLElement.prototype.animate = orig;
      vi.useRealTimers();
    }
  });
});
