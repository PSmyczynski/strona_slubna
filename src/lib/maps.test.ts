import { describe, expect, it } from "vitest";
import { MAX_WAYPOINTS, navUrl, routeUrl } from "./maps";

const pt = (name: string, lat: number | null = null, lng: number | null = null) => ({ name, lat, lng });

describe("navUrl", () => {
  it("ze współrzędnymi → destination=lat,lng", () =>
    expect(navUrl(pt("A", 51.1, 17.03))).toBe("https://www.google.com/maps/dir/?api=1&destination=51.1%2C17.03"));
  it("bez współrzędnych → zakodowana nazwa", () =>
    expect(navUrl(pt("Kąty, Rynek"))).toBe("https://www.google.com/maps/dir/?api=1&destination=K%C4%85ty%2C+Rynek"));
});

describe("routeUrl", () => {
  it("2 punkty: origin i destination bez waypoints", () =>
    expect(routeUrl([pt("A", 1, 2), pt("B")])).toBe("https://www.google.com/maps/dir/?api=1&origin=1%2C2&destination=B"));
  it("5 punktów = 3 punkty pośrednie rozdzielone |", () => {
    const u = new URL(routeUrl([pt("A"), pt("B"), pt("C"), pt("D", 3, 4), pt("E")])!);
    expect(u.searchParams.get("waypoints")).toBe("B|C|3,4");
    expect(MAX_WAYPOINTS).toBe(3);
  });
  it("6 punktów → null (limit Google Maps na telefonie)", () =>
    expect(routeUrl([pt("A"), pt("B"), pt("C"), pt("D"), pt("E"), pt("F")])).toBeNull());
  it("1 punkt → null", () => expect(routeUrl([pt("A")])).toBeNull());
});
