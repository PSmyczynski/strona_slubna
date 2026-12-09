import { describe, expect, it } from "vitest";
import { addDays, stageFor } from "./stage";

describe("stageFor", () => {
  const D = "2028-08-18";
  it("zmienia etap o północy czasu polskiego (CEST = UTC+2)", () => {
    expect(stageFor(D, new Date("2028-08-17T21:59:59Z"))).toBe("przed");
    expect(stageFor(D, new Date("2028-08-17T22:00:00Z"))).toBe("wesele");
    expect(stageFor(D, new Date("2028-08-18T21:59:59Z"))).toBe("wesele");
    expect(stageFor(D, new Date("2028-08-18T22:00:00Z"))).toBe("poprawiny");
    expect(stageFor(D, new Date("2028-08-19T22:00:00Z"))).toBe("po");
    expect(stageFor(D, new Date("2029-01-01T12:00:00Z"))).toBe("po");
  });
});

describe("addDays", () => {
  it("przechodzi przez koniec miesiąca i roku", () => {
    expect(addDays("2028-08-31", 1)).toBe("2028-09-01");
    expect(addDays("2028-12-31", 1)).toBe("2029-01-01");
    expect(addDays("2028-08-18", 0)).toBe("2028-08-18");
  });
});
