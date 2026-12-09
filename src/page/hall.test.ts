import { describe, expect, it } from "vitest";
import type { Table } from "../api/types";
import { CHAIR_GAP, TABLE_DEPTH, hallImageUrl, seatPositions } from "./hall";

const t = (over: Partial<Table> = {}): Table => ({
  id: "t1", label: "1", shape: "round", x: 0.5, y: 0.5, size: 0.2, rotated: false, seats: 4, ...over,
});

describe("seatPositions", () => {
  it("okrągły: krzesło 1 na „godzinie 12”, krzesło 2 na prawo (zgodnie z ruchem wskazówek)", () => {
    const p = seatPositions(t(), 1);
    expect(p).toHaveLength(4);
    expect(p[0].x).toBeCloseTo(0.5);
    expect(p[0].y).toBeCloseTo(0.5 - (0.1 + CHAIR_GAP));
    expect(p[1].x).toBeGreaterThan(0.5);
    expect(p[1].y).toBeCloseTo(0.5);
  });

  it("prostokątny 5 krzeseł: 3 na górze rosnąco, 2 na dole malejąco", () => {
    const p = seatPositions(t({ shape: "rect", seats: 5 }), 1);
    const top = p.slice(0, 3), bottom = p.slice(3);
    expect(top.every((q) => q.y < 0.5)).toBe(true);
    expect(bottom.every((q) => q.y > 0.5)).toBe(true);
    expect(top[0].x).toBeLessThan(top[1].x);
    expect(top[1].x).toBeLessThan(top[2].x);
    expect(bottom[0].x).toBeGreaterThan(bottom[1].x);
    expect(top[0].y).toBeCloseTo(0.5 - ((0.2 * TABLE_DEPTH) / 2 + CHAIR_GAP));
  });

  it("obrócony prostokątny: krzesła po prawej i lewej stronie", () => {
    const p = seatPositions(t({ shape: "rect", seats: 4, rotated: true }), 1);
    expect(p.slice(0, 2).every((q) => q.x > 0.5)).toBe(true);
    expect(p.slice(2).every((q) => q.x < 0.5)).toBe(true);
  });

  it("aspect 2 skaluje odległość w osi y", () => {
    const a1 = seatPositions(t(), 1)[0], a2 = seatPositions(t(), 2)[0];
    expect(0.5 - a2.y).toBeCloseTo(2 * (0.5 - a1.y));
  });

  it("0 krzeseł → pusta lista", () => {
    expect(seatPositions(t({ seats: 0 }), 1)).toEqual([]);
  });
});

it("hallImageUrl", () => {
  expect(hallImageUrl("a b")).toBe("https://drive.google.com/thumbnail?id=a%20b&sz=w2000");
});
