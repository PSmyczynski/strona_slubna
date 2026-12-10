import { describe, it, expect } from "vitest";
import { parseEntry, normalizeCode, normalizeEventCode, isValidEventCode } from "./mode";

describe("parseEntry", () => {
  const personal = { kind: "personal", code: "K7M2PQX" };
  it("pusty -> public", () => expect(parseEntry("")).toEqual({ kind: "public" }));
  it("z=", () => expect(parseEntry("?z=K7M2PQX")).toEqual(personal));
  it("małe litery", () => expect(parseEntry("?z=k7m2pqx")).toEqual(personal));
  it("kropka na końcu", () => expect(parseEntry("?z=K7M2PQX.")).toEqual(personal));
  it("spacja na końcu", () => expect(parseEntry("?z=K7M2PQX%20")).toEqual(personal));
  it("zły kod", () => expect(parseEntry("?z=ABC")).toEqual({ kind: "public", invalidCode: true }));
  it("kod wydarzenia", () => expect(parseEntry("?g=WESELE28")).toEqual({ kind: "event", code: "WESELE28" }));
  it("kod wydarzenia: 8–20 znaków A–Z/0–9, małe litery i spacje normalizowane", () => {
    expect(parseEntry("?g=%20wesele28%20")).toEqual({ kind: "event", code: "WESELE28" });
    for (const bad of ["ABC", "ABCDEFG", "A".repeat(21), "WESELE-28", "WESELE 28"]) expect(parseEntry("?g=" + encodeURIComponent(bad))).toEqual({ kind: "public" });
  });
  it("normalizeEventCode i isValidEventCode współdzielone z panelem", () => {
    expect(normalizeEventCode(" wesele28 ")).toBe("WESELE28");
    expect(normalizeEventCode("abc")).toBeNull();
    expect(isValidEventCode("WESELE28")).toBe(true);
    expect(isValidEventCode("STÓŁ12345")).toBe(false);
  });
  it("z ma pierwszeństwo", () => expect(parseEntry("?z=K7M2PQX&g=X")).toEqual(personal));
});

describe("normalizeCode", () => {
  it("odrzuca znaki spoza alfabetu (0, O, 1, I)", () => {
    expect(normalizeCode("K7M2PQ0")).toBeNull();
    expect(normalizeCode("K7M2PQ1")).toBeNull();
  });
  it("akceptuje poprawny", () => expect(normalizeCode(" k7m-2pqx ")).toBe("K7M2PQX"));
});
