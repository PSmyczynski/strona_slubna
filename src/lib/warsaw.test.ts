import { describe, it, expect } from "vitest";
import { warsawDay } from "./warsaw";

describe("warsawDay", () => {
  it("23:30 UTC (lato) to już następny dzień w Warszawie", () => {
    expect(warsawDay(new Date("2028-08-17T23:30:00Z"))).toBe("2028-08-18");
  });
  it("zimą: 23:30 UTC to 00:30 następnego dnia, 22:30 UTC to jeszcze ten sam dzień", () => {
    expect(warsawDay(new Date("2028-01-10T23:30:00Z"))).toBe("2028-01-11");
    expect(warsawDay(new Date("2028-01-10T22:30:00Z"))).toBe("2028-01-10");
  });
  it("lato: 21:59 UTC = 23:59 w Warszawie, 22:00 UTC = północ", () => {
    expect(warsawDay(new Date("2028-08-17T21:59:00Z"))).toBe("2028-08-17");
    expect(warsawDay(new Date("2028-08-17T22:00:00Z"))).toBe("2028-08-18");
  });
});
