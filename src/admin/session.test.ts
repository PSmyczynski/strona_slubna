import { describe, it, expect, vi, beforeEach } from "vitest";
import { loadSession, saveSession, clearSession } from "./session";

beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

describe("sesja", () => {
  it("zapis i odczyt ważnego tokenu", () => {
    saveSession("tok", 2000);
    expect(loadSession(1000)).toBe("tok");
    expect(localStorage.getItem("np-admin-session")).toContain("tok");
  });
  it("wygasły token -> null i czyszczenie", () => {
    saveSession("tok", 2000);
    expect(loadSession(2000)).toBeNull();
    expect(localStorage.getItem("np-admin-session")).toBeNull();
  });
  it("uszkodzony wpis -> null", () => {
    localStorage.setItem("np-admin-session", "{zepsute");
    expect(loadSession(1)).toBeNull();
  });
  it("clearSession usuwa", () => {
    saveSession("tok", 2000);
    clearSession();
    expect(loadSession(1)).toBeNull();
  });
  it("setItem rzuca -> saveSession nie rzuca", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
    expect(() => saveSession("t", 5)).not.toThrow();
  });
});
