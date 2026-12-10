import { describe, it, expect } from "vitest";
import { summarize, invitationStatus } from "./summary";
import type { AdminInvitation } from "./api";

const slots = (...n: string[]) => [...n, ...Array(8 - n.length).fill("")];
const base = { plusOne: false, bus: false, lodging: false, notes: "", respondedAt: null };

const invs: AdminInvitation[] = [
  { ...base, code: "AAAAAAA", envelopeName: "Anna i Tomek", slots: slots("Anna", "Tomek"), plusOne: true, bus: true,
    response: { attendance: { p1: true, p2: true }, companion: "Ola", bus: { wanted: true, seats: 3, stop: "Oleśnica" },
      lodging: null, notes: "", submittedAt: "2027-01-02T10:00:00Z" }, respondedAt: "2027-01-02T10:00:00Z" },
  { ...base, code: "BBBBBBB", envelopeName: "Ewa", slots: slots("Ewa"),
    response: { attendance: { p1: false }, companion: null, bus: null, lodging: null, notes: "", submittedAt: "2027-01-03T10:00:00Z" },
    respondedAt: "2027-01-03T10:00:00Z" },
  { ...base, code: "CCCCCCC", envelopeName: "Rodzina K.", slots: slots("A", "B", "C"), response: null },
  { ...base, code: "DDDDDDD", envelopeName: "Jan", slots: slots("Jan"), notes: "uwaga prywatna: pokój na parterze", bus: true, lodging: true,
    response: { attendance: { p1: true }, companion: null, bus: { wanted: true, seats: 1, stop: null },
      lodging: { wanted: true, persons: 1, notes: "pokój na parterze" }, notes: "", submittedAt: "2027-02-01T10:00:00Z" },
    respondedAt: "2027-02-01T10:00:00Z" },
];

describe("summarize", () => {
  const s = summarize(invs);
  it("liczy osoby i odpowiedzi", () => {
    expect(s.invitations).toBe(4);
    expect(s.invitedPersons).toBe(7);
    expect(s.plusOneAllowed).toBe(1);
    expect(s.attending).toBe(3);
    expect(s.companions).toBe(1);
    expect(s.totalAttending).toBe(4);
    expect(s.declined).toBe(1);
    expect(s.pendingInvitations).toBe(1);
    expect(s.pendingPersons).toBe(3);
  });
  it("autobus wg przystanków, alfabetycznie", () => {
    expect(s.bus.total).toBe(4);
    expect(s.bus.byStop.map((b) => [b.stop, b.seats])).toEqual([["bez przystanku", 1], ["Oleśnica", 3]]);
    expect(s.bus.byStop[1].who).toEqual(["Anna i Tomek"]);
    expect(s.bus.back).toBe(0);
  });
  it("nocleg i uwagi tylko z odpowiedzi", () => {
    expect(s.lodging.total).toBe(1);
    expect(s.lodging.list).toEqual([{ envelopeName: "Jan", persons: 1, notes: "pokój na parterze" }]);
    expect(s.remarks).toEqual([]);
    expect(s.lastResponseAt).toBe("2027-02-01T10:00:00Z");
  });
  it("uwagi z notes odpowiedzi", () => {
    const x = summarize([{ ...invs[1], response: { ...invs[1].response!, notes: "Dziękujemy" } }]);
    expect(x.remarks).toEqual([{ envelopeName: "Ewa", text: "Dziękujemy" }]);
  });
  it("pusta lista", () => {
    expect(summarize([]).lastResponseAt).toBeNull();
  });
  it("status uwzględnia tylko zajęte sloty (jak liczniki)", () => {
    const r = { attendance: { p1: false, p2: true }, companion: null, bus: null, lodging: null, notes: "" };
    // p2 jest puste (osoba usunięta) — jego "true" nie liczy się
    expect(invitationStatus({ ...invs[0], slots: slots("Anna"), response: r })).toBe("no");
    expect(invitationStatus({ ...invs[0], slots: slots("Anna", "Tomek"), response: r })).toBe("yes");
    expect(invitationStatus({ ...invs[2] })).toBe("pending");
    expect(summarize([{ ...invs[0], slots: slots("Anna"), response: r }]).attending).toBe(0);
  });
});

describe("bez deklaracji (osoby dodane po odpowiedzi)", () => {
  const added: AdminInvitation = { ...base, code: "EEEEEEE", envelopeName: "Dodani", slots: slots("Ala", "Bob", "Cyryl"),
    response: { attendance: { p1: true }, companion: null, bus: null, lodging: null, notes: "", submittedAt: "2027-02-02T10:00:00Z" },
    respondedAt: "2027-02-02T10:00:00Z" };
  it("liczy osoby z zajętych slotów bez wartości w odpowiedzi, nie ruszając pozostałych liczników", () => {
    const s = summarize([...invs, added]);
    expect(s.undeclaredPersons).toBe(2);
    expect(s.undeclaredInvitations).toBe(1);
    expect(s.attending).toBe(4);
    expect(s.pendingPersons).toBe(3);
    expect(summarize(invs).undeclaredPersons).toBe(0);
  });
});

describe("poprawiny", () => {
  it("liczy osoby i listę z odpowiedzi (wanted)", () => {
    const r = (ap: { wanted: boolean; persons: number; who?: Record<string, boolean> } | null) =>
      ({ attendance: { p1: true }, companion: null, bus: null, lodging: null, notes: "", afterParty: ap });
    const s = summarize([
      { ...invs[3], afterParty: true, response: r({ wanted: true, persons: 2 }) },
      { ...invs[1], afterParty: true, response: r({ wanted: false, persons: 0 }) },
      { ...invs[2], afterParty: true },
    ]);
    expect(s.afterParty.total).toBe(2);
    expect(s.afterParty.list).toEqual([{ envelopeName: "Jan", persons: 2, names: null }]);
    expect(summarize(invs).afterParty.total).toBe(0);
  });
  it("imiona z who (osoba towarzysząca jako „+1”); bez who → names null", () => {
    const resp = { ...invs[0].response!, afterParty: { wanted: true, persons: 2, who: { p1: false, p2: true, "+1": true } } };
    const s = summarize([{ ...invs[0], afterParty: true, response: resp }]);
    expect(s.afterParty.list).toEqual([{ envelopeName: "Anna i Tomek", persons: 2, names: ["Tomek", "Ola"] }]);
  });
});

describe("summary — kursy", () => {
  it("dojazd wg etykiety, powrót osobno", () => {
    const inv = (code: string, response: Record<string, unknown>) => ({ code, envelopeName: code, slots: ["A", "", "", "", "", "", "", ""],
      plusOne: false, bus: true, lodging: false, notes: "", respondedAt: null,
      response: { attendance: { p1: true }, companion: null, bus: null, lodging: null, notes: "", ...response } }) as unknown as AdminInvitation;
    const s = summarize([
      inv("A", { bus: { wanted: true, seats: 2, course: "d1", stop: "w", label: "14:00 · Wrocław" }, busBack: { wanted: true, seats: 2, course: "r1", stop: "rk", label: "Kurs 01:00 · Kąty" } }),
      inv("B", { bus: { wanted: true, seats: 1, stop: "Wrocław" }, busBack: { wanted: false, seats: 0, course: null, stop: null } }),
    ]);
    expect(s.bus.byStop.map((b) => b.stop)).toEqual(["14:00 · Wrocław", "Wrocław"]);
    expect(s.bus.back).toBe(2);
  });
});
