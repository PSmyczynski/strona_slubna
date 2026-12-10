import { describe, it, expect } from "vitest";
import { assignSeat, dropSeats, seatablePeople, unseatedCount } from "./seating";
import type { AdminInvitation } from "./types";

const slots = (...n: string[]) => [...n, ...Array(8 - n.length).fill("")];
const inv = (over: Partial<AdminInvitation>): AdminInvitation => ({
  code: "AAAAAAA", envelopeName: "Kochani", slots: slots("Anna"), plusOne: false, bus: false, lodging: false, notes: "",
  response: null, respondedAt: null, ...over });
const resp = (attendance: Record<string, boolean>, companion: string | null = null) =>
  ({ attendance, companion, bus: null, lodging: null, notes: "" });

describe("seatablePeople", () => {
  it("wszystkie osoby z zajętych slotów, także bez odpowiedzi; klucz kod:pN", () => {
    const p = seatablePeople([inv({ slots: slots("Anna", "", "Celina") })]);
    expect(p).toEqual([
      { key: "AAAAAAA:p1", name: "Anna", envelopeName: "Kochani", status: "pending" },
      { key: "AAAAAAA:p3", name: "Celina", envelopeName: "Kochani", status: "pending" },
    ]);
  });
  it("status z odpowiedzi; osoba dopisana po odpowiedzi = pending; odmowa = no", () => {
    const p = seatablePeople([inv({ slots: slots("Anna", "Bartek", "Cyryl"), response: resp({ p1: true, p2: false }) })]);
    expect(p.map((x) => x.status)).toEqual(["yes", "no", "pending"]);
  });
  it("+1 tylko z imieniem w aktualnej odpowiedzi", () => {
    expect(seatablePeople([inv({ plusOne: true })]).some((x) => x.key.endsWith("+1"))).toBe(false);
    expect(seatablePeople([inv({ plusOne: true, response: resp({ p1: true }, "  ") })]).some((x) => x.key.endsWith("+1"))).toBe(false);
    // flaga +1 zdjęta po odpowiedzi: jak na serwerze, osoby towarzyszącej nie sadzamy
    expect(seatablePeople([inv({ plusOne: false, response: resp({ p1: true }, "Ola") })]).some((x) => x.key.endsWith("+1"))).toBe(false);
    const p = seatablePeople([inv({ plusOne: true, response: resp({ p1: true }, " Kasia ") })]);
    expect(p[1]).toEqual({ key: "AAAAAAA:+1", name: "Kasia", envelopeName: "Kochani", status: "yes" });
  });
  it("+1, gdy nikt z zaproszenia nie przyjdzie → no", () => {
    const p = seatablePeople([inv({ plusOne: true, response: resp({ p1: false }, "Kasia") })]);
    expect(p[1].status).toBe("no");
  });
});

describe("unseatedCount", () => {
  it("liczy yes i pending bez miejsca, pomija odmowy", () => {
    const p = seatablePeople([inv({ slots: slots("Anna", "Bartek", "Cyryl", "Dorota"), response: resp({ p1: true, p2: false, p4: true }) })]);
    expect(unseatedCount(p, {})).toBe(3);
    expect(unseatedCount(p, { "AAAAAAA:p1": { table: "t1", seat: 0 } })).toBe(2);
    expect(unseatedCount(p, { "AAAAAAA:p2": { table: "t1", seat: 1 } })).toBe(3);
  });
});

describe("assignSeat / dropSeats", () => {
  it("osoba siedzi w jednym miejscu, krzesło ma jedną osobę", () => {
    const a = { x: { table: "t1", seat: 0 }, y: { table: "t1", seat: 1 } };
    expect(assignSeat(a, "x", { table: "t1", seat: 1 })).toEqual({ x: { table: "t1", seat: 1 } });
    expect(assignSeat(a, null, { table: "t1", seat: 0 })).toEqual({ y: { table: "t1", seat: 1 } });
    expect(a).toEqual({ x: { table: "t1", seat: 0 }, y: { table: "t1", seat: 1 } });
  });
  it("usuwa przypisania stołu od danego krzesła", () => {
    const a = { x: { table: "t1", seat: 0 }, y: { table: "t1", seat: 5 }, z: { table: "t2", seat: 5 } };
    expect(dropSeats(a, "t1", 4)).toEqual({ x: { table: "t1", seat: 0 }, z: { table: "t2", seat: 5 } });
    expect(dropSeats(a, "t1")).toEqual({ z: { table: "t2", seat: 5 } });
  });
});
