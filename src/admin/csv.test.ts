import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";
import type { AdminInvitation } from "./types";

const inv = (p: Partial<AdminInvitation>): AdminInvitation => ({
  code: "K7M2PQX", envelopeName: "Kochani", slots: ["Anna", "Łukasz", "", "", "", "", "", ""],
  plusOne: false, bus: false, lodging: false, notes: "", response: null, respondedAt: null, ...p,
});

describe("toCsv", () => {
  it("zaczyna się od BOM, nagłówek rozdzielony średnikami, wiersze CRLF", () => {
    const c = toCsv([inv({})]);
    expect(c.startsWith("﻿")).toBe(true);
    expect(c.slice(1).split("\r\n")[0]).toBe(
      "Kod;Na kopercie;Osoby;Status;Będą;Nie będą;Osoba towarzysząca;Autobus;Miejsca;Przystanek;Powrót;Miejsca powrót;Kurs powrotny;Nocleg;Osoby nocleg;Uwagi nocleg;Poprawiny;Osoby poprawiny;Uwagi;Data odpowiedzi;Link");
    expect(c.slice(1).split("\r\n")).toHaveLength(2);
  });
  it("cudzysłowy i średniki w nazwie", () => {
    expect(toCsv([inv({ envelopeName: 'Kochani "Ania"; Łukasz' })])).toContain(';"Kochani ""Ania""; Łukasz";');
  });
  it("nowa linia w uwagach jest w cudzysłowie", () => {
    const c = toCsv([inv({ response: { attendance: { p1: true, p2: false }, companion: null, bus: null, lodging: null, notes: "linia1\nlinia2; x" } })]);
    expect(c).toContain('"linia1\nlinia2; x"');
  });
  it("bez odpowiedzi => Status", () => {
    expect(toCsv([inv({})]).split("\r\n")[1]).toContain(";Bez odpowiedzi;");
  });
  it("będą / nie będą / autobus / nocleg / link", () => {
    const row = toCsv([inv({ plusOne: true, response: {
      attendance: { p1: true, p2: false }, companion: "Kasia", bus: { wanted: true, seats: 3, stop: "Oleśnica" },
      lodging: { wanted: true, persons: 2, notes: "dostawka" }, afterParty: { wanted: true, persons: 3 }, notes: "", submittedAt: "2027-03-14T18:20:00Z" } })], { base: "https://x.pl" }).split("\r\n")[1];
    const f = row.split(";");
    expect(f.slice(0, 10)).toEqual(["K7M2PQX", "Kochani", "2", "Będą", "Anna", "Łukasz", "Kasia", "Tak", "3", "Oleśnica"]);
    expect(f.slice(10, 15)).toEqual(["", "", "", "Tak", "2"]);
    expect(f.slice(15, 18)).toEqual(["dostawka", "Tak", "3"]);
    expect(f[20]).toBe("https://x.pl/?z=K7M2PQX");
  });
  it("kursy: etykieta dojazdu i powrót", () => {
    const f = toCsv([inv({ response: { attendance: { p1: true, p2: false }, companion: null,
      bus: { wanted: true, seats: 2, course: "d1", stop: "w", label: "14:00 · Wrocław" },
      busBack: { wanted: true, seats: 1, course: "r1", stop: "rk", label: "Kurs 01:00 · Kąty" }, lodging: null, notes: "" } })]).split("\r\n")[1].split(";");
    expect(f.slice(9, 13)).toEqual(["14:00 · Wrocław", "Tak", "1", "Kurs 01:00 · Kąty"]);
  });
  it("Osoby poprawiny: imiona z who (stare odpowiedzi — liczba)", () => {
    const row = toCsv([inv({ plusOne: true, response: {
      attendance: { p1: false, p2: true }, companion: "Kasia", bus: null, lodging: null,
      afterParty: { wanted: true, persons: 2, who: { p1: true, p2: false, "+1": true } }, notes: "" } })]).split("\r\n")[1];
    expect(row.split(";").slice(16, 18)).toEqual(["Tak", "Anna, Kasia"]);
  });
  it("neutralizuje formuły arkusza", () => {
    expect(toCsv([inv({ envelopeName: "=HYPERLINK(1)" })])).toContain(";'=HYPERLINK(1);");
  });
});

describe("neutralizacja formuł (wąska)", () => {
  const cell = (name: string) => toCsv([inv({ envelopeName: name })]).split("\r\n")[1].split(";")[1];
  it("numery telefonu i liczby ujemne bez zmian", () => {
    expect(cell("+48 600 100 200")).toBe("+48 600 100 200");
    expect(cell("-5")).toBe("-5");
  });
  it("formuły dostają apostrof", () => {
    expect(cell("=SUMA(A1)")).toBe("'=SUMA(A1)");
    expect(cell("@cmd")).toBe("'@cmd");
    expect(cell("+A1+1")).toBe("'+A1+1");
    expect(cell("-2+3*cmd|' /C calc'!A0")).toBe("'-2+3*cmd|' /C calc'!A0");
  });
});
