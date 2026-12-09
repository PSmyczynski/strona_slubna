import { describe, it, expect } from "vitest";
import { plural, nInvitations, nPersons, nSeats, adminErrorText, t } from "./copy";
import { AdminError } from "./types";

describe("plural", () => {
  it("zaproszenia", () => {
    const f = (n: number) => nInvitations(n);
    expect([0, 1, 2, 5, 12, 22, 25].map(f)).toEqual([
      "0 zaproszeń", "1 zaproszenie", "2 zaproszenia", "5 zaproszeń", "12 zaproszeń", "22 zaproszenia", "25 zaproszeń"]);
    expect(f(14)).toBe("14 zaproszeń");
    expect(f(112)).toBe("112 zaproszeń");
  });
  it("osoby i miejsca", () => {
    expect(nPersons(22)).toBe("22 osoby");
    expect(nPersons(1)).toBe("1 osoba");
    expect(nPersons(5)).toBe("5 osób");
    expect(nSeats(0)).toBe("0 miejsc");
    expect(nSeats(22)).toBe("22 miejsca");
    expect(nSeats(1)).toBe("1 miejsce");
    expect(plural(3, "a", "b", "c")).toBe("b");
  });
});

describe("adminErrorText", () => {
  it("polskie teksty, nigdy surowe kody", () => {
    expect(adminErrorText(new AdminError("network"))).toBe(t.errors.network);
    expect(adminErrorText(new AdminError("server", "HTTP 502"))).toBe("Spróbuj ponownie za chwilę");
    expect(adminErrorText(new AdminError("server", "invalid JSON"))).not.toMatch(/JSON|HTTP/);
    expect(adminErrorText(new AdminError("not_found"))).toBe("To zaproszenie już nie istnieje — odśwież listę");
    expect(adminErrorText(new AdminError("rate_limited"))).toBe("Za dużo prób — spróbuj za kwadrans");
    expect(adminErrorText(new AdminError("unauthorized"))).toBe(t.errors.unauthorized);
    expect(adminErrorText(new AdminError("unauthorized"), { login: true })).toBe("Nieprawidłowe hasło");
    expect(adminErrorText(new Error("coś"))).toBe(t.errors.server);
    expect(adminErrorText(new AdminError("conflict"))).toMatch(/odśwież/);
  });
  it("invalid: komunikat serwera albo ogólny", () => {
    expect(adminErrorText(new AdminError("invalid", "Imię jest za długie"))).toBe("Imię jest za długie");
    expect(adminErrorText(new AdminError("invalid"))).toBe(t.errors.invalid);
  });
});
