import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasSeenEnvelope, markEnvelopeSeen } from "./seen";

describe("seen", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("na początku false, po markEnvelopeSeen() true (klucz np-envelope-seen)", () => {
    expect(hasSeenEnvelope()).toBe(false);
    markEnvelopeSeen();
    expect(hasSeenEnvelope()).toBe(true);
    expect(localStorage.getItem("np-envelope-seen")).not.toBeNull();
  });

  it("setItem rzuca (tryb prywatny) → markEnvelopeSeen() nie rzuca, hasSeenEnvelope() false", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    expect(() => markEnvelopeSeen()).not.toThrow();
    expect(hasSeenEnvelope()).toBe(false);
  });

  it("getItem rzuca → hasSeenEnvelope() false", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(hasSeenEnvelope()).toBe(false);
  });

  it("sam dostęp do localStorage rzuca → oba bez wyjątku", () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
    expect(() => markEnvelopeSeen()).not.toThrow();
    expect(hasSeenEnvelope()).toBe(false);
  });
});
