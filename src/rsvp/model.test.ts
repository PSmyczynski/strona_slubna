import { describe, expect, it } from "vitest";
import type { Invitation } from "../api/types";
import { initialState, isClosed, normalize, validate } from "./model";
import { copy } from "../copy";

const inv = (o: Partial<Invitation> = {}): Invitation => ({
  code: "K7M2PQX",
  envelopeName: "Anna i Marek",
  people: [{ id: "p1", name: "Anna" }, { id: "p2", name: "Marek" }],
  plusOne: true,
  bus: true,
  lodging: true,
  response: null,
  ...o,
});
const base = () => ({ ...initialState(inv()), attendance: { p1: true, p2: true } });

describe("validate", () => {
  it("brak obecności dla osoby → błąd z imieniem", () => {
    const e = validate({ ...base(), attendance: { p1: true } }, inv(), []);
    expect(e["attendance.p2"]).toContain("Marek");
    expect(e["attendance.p1"]).toBeUndefined();
  });
  it("autobus z 0 miejsc → błąd", () => {
    const e = validate({ ...base(), bus: { wanted: true, seats: 0, stop: null } }, inv(), []);
    expect(e["bus.seats"]).toBeTruthy();
  });
  it("miejsc więcej niż osób → błąd (nigdy luźniej niż serwer)", () => {
    const e = validate({ ...base(), bus: { wanted: true, seats: 3, stop: null } }, inv(), []);
    expect(e["bus.seats"]).toBeTruthy();
    const ok = validate({ ...base(), companion: "Ola", bus: { wanted: true, seats: 3, stop: null } }, inv(), []);
    expect(ok["bus.seats"]).toBeUndefined();
  });
  it("przystanek wymagany tylko, gdy są przystanki", () => {
    const s = { ...base(), bus: { wanted: true, seats: 2, stop: null } };
    expect(validate(s, inv(), ["Oleśnica"])["bus.stop"]).toBeTruthy();
    expect(validate(s, inv(), [])["bus.stop"]).toBeUndefined();
  });
  it("companion zaznaczony, ale pusty → błąd", () => {
    expect(validate({ ...base(), companion: "  " }, inv(), []).companion).toBeTruthy();
  });
  it("za długie pola → błąd", () => {
    expect(validate({ ...base(), companion: "x".repeat(101) }, inv(), []).companion).toBeTruthy();
    expect(validate({ ...base(), notes: "x".repeat(2001) }, inv(), []).notes).toBeTruthy();
  });
  it("nikt nie przychodzi → autobus/nocleg nie są wymagane", () => {
    const s = { attendance: { p1: false, p2: false }, companion: null, bus: null, lodging: null, notes: "" };
    expect(validate(s, inv(), ["Oleśnica"])).toEqual({});
  });
});

describe("normalize", () => {
  it("plusOne=false zeruje companion", () => {
    const r = normalize({ ...base(), companion: "Ola" }, inv({ plusOne: false }));
    expect(r.companion).toBeNull();
  });
  it("wszyscy „nie” → bus/lodging/companion null", () => {
    const r = normalize(
      {
        attendance: { p1: false, p2: false },
        companion: "Ola",
        bus: { wanted: true, seats: 2, stop: "X" },
        lodging: { wanted: true, persons: 2, notes: "" },
        notes: " hej ",
      },
      inv(),
    );
    expect(r).toEqual({ attendance: { p1: false, p2: false }, companion: null, bus: null, lodging: null, afterParty: null, notes: "hej" });
  });
  it("bez autobusu w zaproszeniu → bus null", () => {
    const r = normalize({ ...base(), bus: { wanted: true, seats: 2, stop: null } }, inv({ bus: false }));
    expect(r.bus).toBeNull();
  });
  it("autobus „nie” → zera", () => {
    const r = normalize({ ...base(), bus: { wanted: false, seats: 2, stop: "X" } }, inv());
    expect(r.bus).toEqual({ wanted: false, seats: 0, stop: null });
  });
});

describe("initialState", () => {
  it("używa istniejącej odpowiedzi", () => {
    const resp = { attendance: { p1: true, p2: false }, companion: null, bus: null, lodging: null, notes: "a" };
    expect(initialState(inv({ response: resp })).attendance).toEqual({ p1: true, p2: false });
  });
  it("bez odpowiedzi obecność nieustawiona", () => {
    expect(initialState(inv()).attendance).toEqual({});
  });
});

describe("isClosed", () => {
  it("termin włącznie do 23:59 czasu PL", () => {
    expect(isClosed("2028-06-30", new Date("2028-06-30T21:00:00Z"))).toBe(false);
    expect(isClosed("2028-06-30", new Date("2028-06-30T22:30:00Z"))).toBe(true);
  });
  it("brak terminu → otwarte", () => {
    expect(isClosed(null, new Date())).toBe(false);
  });
});

describe("validate — komunikaty w liczbie pojedynczej dla jednej osoby", () => {
  it("jedna osoba bez towarzyszącej: „skorzystasz” / „potrzebujesz”; z towarzyszącą: forma mnoga", () => {
    const single = inv({ people: [{ id: "p1", name: "Ewa" }], plusOne: false });
    const e = validate({ ...initialState(single), attendance: { p1: true } }, single, ["A"]);
    expect(e["bus.wanted"]).toBe(copy.rsvp.errBusSingle);
    expect(e["lodging.wanted"]).toBe(copy.rsvp.errLodgingSingle);
    const withPlus = inv({ people: [{ id: "p1", name: "Ewa" }], plusOne: true });
    const e2 = validate({ ...initialState(withPlus), attendance: { p1: true } }, withPlus, ["A"]);
    expect(e2["bus.wanted"]).toBe(copy.rsvp.errBus);
  });
});

describe("poprawiny (flaga afterParty w zaproszeniu) — osobno dla każdej osoby", () => {
  const ap = inv({ afterParty: true });
  const who = (w: Record<string, boolean>) => ({ wanted: false, persons: 0, who: w });
  it("brak odpowiedzi osoby przy fladze → błąd afterParty.<id> z imieniem; bez flagi nie pytamy", () => {
    const e = validate({ ...base(), afterParty: who({ p1: true }) }, ap, []);
    expect(e["afterParty.p2"]).toBe(copy.rsvp.errAfterParty("Marek"));
    expect(e["afterParty.p1"]).toBeUndefined();
    expect(validate(base(), inv(), [])["afterParty.p1"]).toBeUndefined();
  });
  it("osoba towarzysząca (zaznaczona) też odpowiada; bez niej pytania nie ma", () => {
    const s = { ...base(), companion: "Ola", afterParty: who({ p1: true, p2: false }) };
    expect(validate(s, ap, [])["afterParty.+1"]).toBe(copy.rsvp.errAfterPartyCompanion);
    expect(validate({ ...s, afterParty: who({ p1: true, p2: false, "+1": true }) }, ap, [])["afterParty.+1"]).toBeUndefined();
    expect(validate({ ...s, companion: null }, ap, [])["afterParty.+1"]).toBeUndefined();
  });
  it("nikt nie przychodzi na wesele → poprawiny nadal wymagane (wolno: nie na wesele, tak na poprawiny)", () => {
    const s = { attendance: { p1: false, p2: false }, companion: null, bus: null, lodging: null, notes: "" };
    const i = inv({ afterParty: true, bus: false, lodging: false });
    expect(Object.keys(validate(s, i, [])).sort()).toEqual(["afterParty.p1", "afterParty.p2"]);
    const ok = { ...s, afterParty: who({ p1: true, p2: false }) };
    expect(validate(ok, i, [])).toEqual({});
    expect(normalize(ok, i).afterParty).toEqual({ wanted: true, persons: 1, who: { p1: true, p2: false } });
  });
  it("normalize: persons = liczba „tak”, wanted = persons > 0; +1 tylko z osobą towarzyszącą; bez flagi → null", () => {
    expect(normalize({ ...base(), afterParty: who({ p1: false, p2: false }) }, ap).afterParty)
      .toEqual({ wanted: false, persons: 0, who: { p1: false, p2: false } });
    expect(normalize({ ...base(), companion: " Ola ", afterParty: who({ p1: true, p2: false, "+1": true, x: true }) }, ap).afterParty)
      .toEqual({ wanted: true, persons: 2, who: { p1: true, p2: false, "+1": true } });
    expect(normalize({ ...base(), companion: null, afterParty: who({ p1: true, p2: true, "+1": true }) }, ap).afterParty)
      .toEqual({ wanted: true, persons: 2, who: { p1: true, p2: true } });
    expect(normalize({ ...base(), afterParty: who({ p1: true }) }, inv()).afterParty).toBeNull();
  });
  it("initialState kopiuje who (nie współdzieli obiektu z zapisaną odpowiedzią)", () => {
    const w = { p1: true };
    const resp = { attendance: { p1: true }, companion: null, bus: null, lodging: null, notes: "", afterParty: { wanted: true, persons: 1, who: w } };
    const st = initialState(inv({ response: resp }));
    expect(st.afterParty).toEqual({ wanted: true, persons: 1, who: { p1: true } });
    expect(st.afterParty!.who).not.toBe(w);
  });
});
