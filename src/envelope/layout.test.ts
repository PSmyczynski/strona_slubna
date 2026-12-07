import { describe, expect, it } from "vitest";
import { CLIP_INSET, POCKET_INSET, SEAL, cardClipBox, computeGeometry, envelopeBox, pocketWidth } from "./layout";

// typowe zmierzone wysokości (px) — w testach wystarczą wiarygodne liczby, sprawdzamy niezmienniki
const M = { greetH: 56, hintT: 13, hintH: 44 };
const hero = (vw: number, vh: number) => ({ x: 0, y: 0, width: vw, height: vh });

describe("envelopeBox", () => {
  it.each([
    // ekran → koperta (szer. × wys.) i pieczęć D. Telefon i tablet pionowo: kwadrat, komputer: 3:2 (decyzja pary)
    [320, 568, 282, 282, 79],
    [360, 640, 317, 317, 89],
    [384, 832, 338, 338, 95],
    [390, 844, 343, 343, 96],
    [430, 932, 378, 378, 106],
    [768, 1024, 640, 640, 179],
    [1366, 768, 726, 484, 160],
    [1920, 1080, 900, 600, 196],
  ])("%i×%i → %i×%i, D=%i", (vw, vh, ew, eh, D) => {
    const b = envelopeBox(vw, vh);
    expect([b.ew, b.eh, b.D]).toEqual([ew, eh, D]);
  });

  it("telefon: kwadrat 88 % szerokości, wyśrodkowany — na każdym telefonie ta sama kompozycja, tylko w innej skali", () => {
    for (const [vw, vh] of [[320, 568], [360, 740], [375, 667], [390, 844], [412, 891], [414, 896], [430, 932]]) {
      const b = envelopeBox(vw, vh);
      expect(b.wide).toBe(false);
      expect(b.ew).toBe(b.eh);
      expect(b.ew).toBe(Math.round(vw * 0.88));
      expect(b.ex).toBe(Math.round((vw - b.ew) / 2));
      expect(b.ey).toBe(Math.round((vh - b.eh) / 2));
      expect(b.D / b.ew).toBeCloseTo(0.28, 2);
    }
  });

  it("niski albo poziomy telefon: kwadrat ograniczony wysokością (≤ 80 % ekranu)", () => {
    const b = envelopeBox(844, 390);
    expect(b.wide).toBe(false);
    expect([b.ew, b.eh]).toEqual([312, 312]);
  });

  it("komputer (≥ 960 px, poziomo): koperta 3:2", () => {
    for (const [vw, vh] of [[1024, 768], [1366, 768], [1920, 1080]]) {
      const b = envelopeBox(vw, vh);
      expect(b.wide).toBe(true);
      expect(b.ew / b.eh).toBeCloseTo(1.5, 2);
    }
    expect(envelopeBox(900, 600).wide).toBe(false);
    expect(envelopeBox(1024, 1366).wide).toBe(false);
  });
});

describe("computeGeometry", () => {
  const VIEWS = [[320, 568], [360, 640], [390, 844], [430, 932], [768, 1024], [844, 390], [1366, 768], [1920, 1080]];

  it("środek odcisku pieczęci trafia w czubek klapki", () => {
    const g = computeGeometry(envelopeBox(390, 844), M, hero(390, 844));
    expect(g.seal.x + g.seal.ix + SEAL.stamp[0] * g.seal.is).toBeCloseTo(g.ex + g.ew / 2, 6);
    expect(g.seal.y + g.seal.iy + SEAL.stamp[1] * g.seal.is).toBeCloseTo(g.ey + g.A, 6);
  });

  it("pion: wosk → powitanie (na kieszeni) → „Otwórz zaproszenie” przy dolnej krawędzi; nic się nie styka", () => {
    for (const [vw, vh] of VIEWS) {
      const g = computeGeometry(envelopeBox(vw, vh), M, hero(vw, vh));
      const waxTop = g.A - g.D * SEAL.waxT, waxBottom = g.A + g.waxLow;
      const hintTextTop = g.hint.y - g.ey + (M.hintH - M.hintT) / 2;
      expect(waxTop).toBeGreaterThan(8);
      expect(g.greetTop - waxBottom).toBeGreaterThanOrEqual(g.gapTop - 0.5);
      expect(g.gapTop).toBeGreaterThan(g.gap);
      expect(hintTextTop - (g.greetTop + M.greetH)).toBeGreaterThanOrEqual(g.gap - 0.5);
      expect(Math.abs(hintTextTop + M.hintT - (g.eh - g.padB))).toBeLessThanOrEqual(1);
    }
  });

  it("klapka sięga ok. 42 % wysokości koperty, gdy jest miejsce; nigdy poniżej 30 %", () => {
    expect(computeGeometry(envelopeBox(390, 844), M, hero(390, 844)).A).toBe(Math.round(343 * 0.42));
    const tight = computeGeometry(envelopeBox(390, 844), { ...M, greetH: 160 }, hero(390, 844));
    expect(tight.A).toBeLessThan(Math.round(343 * 0.42));
    expect(tight.A).toBeGreaterThanOrEqual(Math.round(343 * 0.3));
  });

  it("dolna klapka sięga pod górną (czubek ukryty) — powitanie mieści się między jej zagięciami", () => {
    for (const [vw, vh] of VIEWS) {
      const g = computeGeometry(envelopeBox(vw, vh), M, hero(vw, vh));
      expect(g.apex).toBeGreaterThan(g.pocket);
      expect(g.apex).toBeLessThan(g.A);
      // połowa szerokości trójkąta dolnej klapki na wysokości powitania
      expect(((g.greetTop - g.apex) / (g.eh - g.apex)) * (g.ew / 2)).toBeGreaterThanOrEqual(0.24 * g.ew);
    }
  });

  it("karta w kopercie: proporcje pierwszego ekranu (jednakowa skala), ≤ 86 % szerokości, wyśrodkowana", () => {
    for (const [vw, vh] of VIEWS) {
      const g = computeGeometry(envelopeBox(vw, vh), M, hero(vw, vh));
      const c = g.card;
      expect(c.W * c.s).toBeLessThanOrEqual(0.86 * g.ew + 1e-9);
      if (g.wide) expect(c.H * c.s).toBeLessThanOrEqual(g.eh - 24 + 1e-9);
      expect(c.x + (c.W * c.s) / 2).toBeCloseTo(g.ex + g.ew / 2, 6);
      expect(c.flip).toBe(true);
      expect(c.yOut).toBeLessThan(g.ey);                    // wysuwa się nad kopertę
    }
  });

  it("telefon (pionowy pierwszy ekran): karta szeroka jak zaproszenie — ok. 70 % szerokości koperty", () => {
    for (const [vw, vh] of [[320, 568], [360, 640], [375, 667], [384, 832], [390, 844], [430, 932]]) {
      const g = computeGeometry(envelopeBox(vw, vh), M, hero(vw, vh));
      expect(g.card.W * g.card.s).toBeGreaterThanOrEqual(0.68 * g.ew);
      // wysunięta: dół zostaje w kieszeni (poniżej wycięcia, nad dolną krawędzią), większa część karty nad kopertą
      const bottom = g.card.yOut + g.card.ch - g.ey;
      expect(bottom).toBeGreaterThan(g.pocket + 20);
      expect(bottom).toBeLessThanOrEqual(g.eh * 0.7 + 1);
      expect(g.ey - g.card.yOut).toBeGreaterThan(g.card.ch * 0.4);
    }
  });

  it("pudełko przycinające kartę: dolna krawędź tuż nad dołem koperty, początek układu = lewy górny róg sceny", () => {
    const g = computeGeometry(envelopeBox(390, 844), M, hero(390, 844)), b = cardClipBox(g);
    expect(b.top + b.height).toBe(g.ey + g.eh - CLIP_INSET);
    expect(CLIP_INSET).toBeGreaterThan(0);
    expect(b.left).toBeLessThanOrEqual(-g.vw);
    expect(b.left + b.width).toBeGreaterThanOrEqual(2 * g.vw);
    expect(b.top).toBeLessThanOrEqual(-2 * g.vh);
    expect([b.originX, b.originY]).toEqual([g.ex - b.left, g.ey - b.top]);
  });

  it("bez pierwszego ekranu: karta w proporcjach okna, bez FLIP", () => {
    const g = computeGeometry(envelopeBox(390, 844), M, null);
    expect(g.card).toMatchObject({ W: 390, H: 844, flip: false });
  });

  it("kamera: k w [0,72; 0,88], otwarta klapka, wysunięta karta i dół koperty w kadrze", () => {
    for (const [vw, vh] of VIEWS.filter(([, h]) => h > 500)) {
      const g = computeGeometry(envelopeBox(vw, vh), M, hero(vw, vh));
      const { k, cy } = g.cam;
      expect(k).toBeGreaterThanOrEqual(0.72);
      expect(k).toBeLessThanOrEqual(0.88);
      expect(cy - k * ((g.A + 30) * 1.13 + 12)).toBeGreaterThanOrEqual(15.5);
      expect(cy - k * (g.ey - g.card.yOut + g.card.over)).toBeGreaterThanOrEqual(15.5);
      expect(cy + k * g.eh).toBeLessThanOrEqual(vh - 15.5);
    }
  });
});

describe("pocketWidth", () => {
  const g = computeGeometry(envelopeBox(390, 844), M, hero(390, 844));

  it("szerokość między zagięciami dolnej klapki rośnie w dół, z marginesem od zagięć", () => {
    expect(pocketWidth(g, g.apex)).toBe(0);
    expect(pocketWidth(g, g.eh)).toBeCloseTo(g.ew - 2 * POCKET_INSET(g.ew), 6);
    const mid = (g.apex + g.eh) / 2;
    expect(pocketWidth(g, mid)).toBeCloseTo(g.ew / 2 - 2 * POCKET_INSET(g.ew), 6);
    expect(pocketWidth(g, mid + 10)).toBeGreaterThan(pocketWidth(g, mid));
  });
});
