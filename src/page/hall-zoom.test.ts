import { describe, expect, it } from "vitest";
import { ZOOM_MAX, attachZoom, clampView, clampZoom, panBy, viewBox, zoomAt } from "./hall-zoom";

describe("przybliżanie planu", () => {
  it("clampZoom: 1×–4×, śmieci → 1", () => {
    expect(clampZoom(0.5)).toBe(1);
    expect(clampZoom(2.5)).toBe(2.5);
    expect(clampZoom(9)).toBe(ZOOM_MAX);
    expect(clampZoom(NaN)).toBe(1);
  });

  it("zoomAt: punkt pod kursorem zostaje w miejscu", () => {
    const v = zoomAt({ z: 1, x: 0, y: 0 }, 2, 250, 100, 1000, 500);
    expect(v.z).toBe(2);
    // 250 było na 1/4 szerokości widoku i zostaje na 1/4: x + 0.25 · 500 = 250
    expect(v.x).toBeCloseTo(125);
    expect(v.y).toBeCloseTo(50);
  });

  it("zoomAt nie przekracza 4× ani nie schodzi poniżej 1×", () => {
    expect(zoomAt({ z: 3, x: 0, y: 0 }, 2, 0, 0, 1000, 500).z).toBe(4);
    expect(zoomAt({ z: 1.5, x: 100, y: 50 }, 0.1, 0, 0, 1000, 500)).toEqual({ z: 1, x: 0, y: 0 });
  });

  it("clampView / panBy: widok nie wyjeżdża poza plan", () => {
    expect(clampView({ z: 2, x: -50, y: 900 }, 1000, 500)).toEqual({ z: 2, x: 0, y: 250 });
    expect(panBy({ z: 2, x: 100, y: 100 }, 1000, 50, 1000, 500)).toEqual({ z: 2, x: 500, y: 150 });
    expect(viewBox({ z: 2, x: 10, y: 20 }, 1000, 500)).toBe("10 20 500 250");
  });

  it("attachZoom: przyciski zmieniają viewBox, „dopasuj” wraca do całości", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const z = attachZoom(svg, () => ({ w: 1000, h: 500 }));
    z.apply();
    expect(svg.getAttribute("viewBox")).toBe("0 0 1000 500");
    z.zoomBy(2);
    expect(svg.getAttribute("viewBox")).toBe("250 125 500 250");
    for (let i = 0; i < 5; i++) z.zoomBy(2);
    expect(z.view().z).toBe(4);
    z.fit();
    expect(svg.getAttribute("viewBox")).toBe("0 0 1000 500");
  });
});
