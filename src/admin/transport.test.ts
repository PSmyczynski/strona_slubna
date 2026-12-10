import { describe, expect, it } from "vitest";
import { driverLink, parsePlace, starterStops, stopGroups } from "./transport";
import type { AdminInvitation, TransportStop } from "./types";

describe("parsePlace", () => {
  it.each([
    ["51.0989, 17.0364", { lat: 51.0989, lng: 17.0364 }],
    ["51.0989,17.0364", { lat: 51.0989, lng: 17.0364 }],
    ["https://www.google.com/maps/@51.1,17.03,15z", { lat: 51.1, lng: 17.03 }],
    ["https://maps.google.com/?q=51.1,17.03", { lat: 51.1, lng: 17.03 }],
    ["https://www.google.com/maps/search/?api=1&query=51.1%2C17.03", { lat: 51.1, lng: 17.03 }],
    ["https://maps.app.goo.gl/abc", "short-link"],
    ["https://goo.gl/maps/abc", "short-link"],
    ["Rynek", "invalid"],
    ["95, 17", "invalid"],
    ["  ", null],
  ])("%s", (text, want) => expect(parsePlace(text)).toEqual(want));
});

const stop = (id: string, name: string): TransportStop => ({ id, name, time: null, lat: null, lng: null });
const invite = (envelopeName: string, bus: { wanted: boolean; seats: number; stop: string | null } | null): AdminInvitation =>
  ({ envelopeName, response: bus === undefined ? null : { attendance: {}, companion: null, bus, lodging: null, notes: "" } }) as unknown as AdminInvitation;

describe("stopGroups", () => {
  it("przystanki w kolejności, spoza listy, bez przystanku (jak driverManifest)", () => {
    const g = stopGroups([stop("a", "A"), stop("b", "B")], [
      invite("Kowalscy", { wanted: true, seats: 2, stop: "A" }),
      invite("Nowak", { wanted: true, seats: 1, stop: "Stary" }),
      invite("Zieliński", { wanted: true, seats: 3, stop: null }),
      invite("Nie jedzie", { wanted: false, seats: 0, stop: null }),
      { envelopeName: "Bez odpowiedzi", response: null } as unknown as AdminInvitation,
    ]);
    expect(g.map((x) => [x.kind, x.name, x.seats, x.who])).toEqual([
      ["stop", "A", 2, [{ name: "Kowalscy", seats: 2 }]],
      ["stop", "B", 0, []],
      ["unknown", "Stary", 1, [{ name: "Nowak", seats: 1 }]],
      ["none", null, 3, [{ name: "Zieliński", seats: 3 }]],
    ]);
    expect(g[0].stop?.id).toBe("a");
  });
  it("transport niezapisany (null) → wszystkie nazwy spoza listy", () =>
    expect(stopGroups(null, [invite("K", { wanted: true, seats: 1, stop: "A" })]).map((x) => x.kind)).toEqual(["unknown"]));
});

describe("starterStops i driverLink", () => {
  it("starterStops: nazwy z configu w kolejności, bez godzin i miejsc", () => {
    let i = 0;
    expect(starterStops(["A", "B"], () => "s" + ++i)).toEqual([stop("s1", "A"), stop("s2", "B")]);
  });
  it("driverLink koduje klucz", () =>
    expect(driverLink("https://wesele.example", "AB C")).toBe("https://wesele.example/kierowca/?k=AB%20C"));
});
