import { describe, expect, it } from "vitest";
import { eventLink, inviteLink, isLocalHost, siteBase } from "./links";

describe("siteBase", () => {
  it("bez siteUrl używa originu i rozpoznaje localhost", () => {
    expect(siteBase(null, { origin: "http://localhost:5173", hostname: "localhost" }))
      .toEqual({ base: "http://localhost:5173", local: true });
  });
  it("siteUrl ma pierwszeństwo i traci końcowy ukośnik", () => {
    expect(siteBase("https://nataliaipiotrek.pl/", { origin: "http://localhost:5173", hostname: "localhost" }))
      .toEqual({ base: "https://nataliaipiotrek.pl", local: false });
  });
  it("origin publiczny bez siteUrl nie jest lokalny", () => {
    expect(siteBase(null, { origin: "https://x.pl", hostname: "x.pl" })).toEqual({ base: "https://x.pl", local: false });
  });
});

describe("siteBase — ścieżka bazowa", () => {
  it("basePath /repo/ => origin + /repo", () => {
    expect(siteBase(null, { origin: "https://u.github.io", hostname: "u.github.io", basePath: "/repo/" }))
      .toEqual({ base: "https://u.github.io/repo", local: false });
  });
  it("basePath / bez zmian", () => {
    expect(siteBase(null, { origin: "https://x.pl", hostname: "x.pl", basePath: "/" })).toEqual({ base: "https://x.pl", local: false });
  });
});

describe("isLocalHost", () => {
  it.each(["localhost", "127.0.0.1", "[::1]", "::1", "komputer.local", "10.0.0.5", "192.168.1.20", "172.16.0.1", "172.31.255.1"])("%s jest lokalny", (h) => {
    expect(isLocalHost(h)).toBe(true);
  });
  it.each(["nataliaipiotrek.pl", "172.15.0.1", "172.32.0.1", "8.8.8.8", "localhost.pl"])("%s nie jest lokalny", (h) => {
    expect(isLocalHost(h)).toBe(false);
  });
});

describe("linki", () => {
  it("inviteLink i eventLink", () => {
    expect(inviteLink("https://x.pl", "K7M2PQX")).toBe("https://x.pl/?z=K7M2PQX");
    expect(eventLink("https://x.pl", "EV12345")).toBe("https://x.pl/?g=EV12345");
    expect(eventLink("https://x.pl", "A B&C")).toBe("https://x.pl/?g=A%20B%26C");
  });
});
