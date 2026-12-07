import { describe, expect, it } from "vitest";
import { qrFileName, qrSvg, qrZip, slug } from "./qr";

describe("qr", () => {
  it("slug usuwa polskie znaki", () => {
    expect(slug("Kochani Ania i Łukasz")).toBe("kochani-ania-i-lukasz");
    expect(slug("  Żółć, gęślą — jaźń!  ")).toBe("zolc-gesla-jazn");
  });
  it("qrFileName", () => {
    expect(qrFileName("K7M2PQX", "Kochani Anna i Tomek")).toBe("K7M2PQX_kochani-anna-i-tomek.svg");
  });
  it("qrSvg zawiera svg i kolor tuszu", async () => {
    const s = await qrSvg("https://x.pl/?z=K7M2PQX");
    expect(s).toContain("<svg");
    expect(s).toContain("#4a0e17");
  });
  it("qrZip daje niepusty Blob", () => {
    const b = qrZip([{ name: "a.svg", svg: "<svg/>" }, { name: "b.svg", svg: "<svg/>" }]);
    expect(b.size).toBeGreaterThan(0);
  });
});

describe("slug — limit", () => {
  it("ucina do 60 znaków bez końcowego myślnika", () => {
    const s = slug("a".repeat(59) + " bbbbbb");
    expect(s.length).toBeLessThanOrEqual(60);
    expect(s.endsWith("-")).toBe(false);
    expect(s).toBe("a".repeat(59));
  });
});
