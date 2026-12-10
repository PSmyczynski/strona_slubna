import { describe, expect, it } from "vitest";
import { applyFlip, flipCss, flipTransform } from "./flip";

describe("flipTransform", () => {
  it("ten sam prostokąt → tożsamość", () => {
    const r = { x: 0, y: 0, width: 390, height: 844 };
    expect(flipTransform(r, r)).toEqual({ x: 0, y: 0, sx: 1, sy: 1 });
  });

  it("przesunięcie i skala liczone od lewego górnego rogu (transform-origin 0 0)", () => {
    const t = flipTransform({ x: 10, y: 20, width: 100, height: 200 }, { x: 50, y: 60, width: 300, height: 400 });
    expect(t).toEqual({ x: 40, y: 40, sx: 3, sy: 2 });
  });

  it("przekształcony prostokąt „from” leży dokładnie na „to”", () => {
    const from = { x: 0, y: 0, width: 1351, height: 768 };
    const to = { x: 312.4, y: 141.7, width: 488.1, height: 277.5 };
    const r = applyFlip(from, flipTransform(from, to));
    for (const k of ["x", "y", "width", "height"] as const) expect(r[k]).toBeCloseTo(to[k], 9);
  });

  it("karta w kopercie → pierwszy ekran: skala 1 i pozycja pierwszego ekranu", () => {
    const card = { x: 0, y: 0, width: 390, height: 844 };
    const hero = { x: 0, y: 0, width: 390, height: 844 };
    expect(flipTransform(card, hero)).toEqual({ x: 0, y: 0, sx: 1, sy: 1 });
    expect(flipTransform(card, { ...hero, y: 12 })).toEqual({ x: 0, y: 12, sx: 1, sy: 1 });
  });

  it("pusty prostokąt źródłowy nie daje NaN ani nieskończoności", () => {
    const t = flipTransform({ x: 0, y: 0, width: 0, height: 0 }, { x: 5, y: 6, width: 100, height: 100 });
    expect(Object.values(t).every(Number.isFinite)).toBe(true);
  });
});

describe("flipCss", () => {
  it("translate + scale (równa skala jako jedna liczba)", () => {
    expect(flipCss({ x: 40, y: 40, sx: 3, sy: 2 })).toBe("translate(40.00px,40.00px) scale(3.00000,2.00000)");
    expect(flipCss({ x: 1.5, y: 0, sx: 0.5, sy: 0.5 })).toBe("translate(1.50px,0.00px) scale(0.50000)");
  });
});
