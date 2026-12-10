import { describe, expect, it } from "vitest";
import {
  budgetCsv, deadlines, EMPTY_PLANNER, fmtZl, headcount, itemCost, parseZl, starterDoc, tasksCsv, totals,
} from "./planner";
import type { Headcount } from "./planner";
import type { AdminInvitation, PlannerDoc, PlannerItem } from "./types";

const slots = (...n: string[]) => [...n, ...Array(8 - n.length).fill("")];
const inv = (p: Partial<AdminInvitation>): AdminInvitation => ({
  code: "AAAAAAA", envelopeName: "Kochani", slots: slots("Anna", "Bartek"), plusOne: false, bus: false, lodging: false,
  notes: "", response: null, respondedAt: null, ...p,
});
const item = (p: Partial<PlannerItem>): PlannerItem => ({
  id: "i1", category: "Sala", name: "Sala", vendor: "", note: "", pricing: "fixed", amount: 0, payments: [], ...p,
});
const hc = (p: Partial<Headcount> = {}): Headcount => ({ wedding: 86, confirmed: 70, pending: 16, afterParty: 0, ...p });
const doc = (p: Partial<PlannerDoc>): PlannerDoc => ({ ...EMPTY_PLANNER, ...p });

describe("headcount", () => {
  it("potwierdzeni + bez odpowiedzi; poprawiny z odpowiedzi", () => {
    const invs = [
      inv({ response: { attendance: { p1: true, p2: true }, companion: null, bus: null, lodging: null, notes: "",
        afterParty: { wanted: true, persons: 2 } } }),
      inv({ code: "BBBBBBB", slots: slots("C", "D", "E") }),
    ];
    expect(headcount(invs)).toEqual({ confirmed: 2, pending: 3, wedding: 5, afterParty: 2 });
  });
});

describe("itemCost / totals", () => {
  it("kwota stała, za osobę na weselu, za osobę na poprawinach", () => {
    expect(itemCost(item({ amount: 650000 }), hc())).toBe(650000);
    expect(itemCost(item({ pricing: "perGuest", amount: 38000 }), hc())).toBe(3268000);
    expect(itemCost(item({ pricing: "perAfterParty", amount: 15000 }), hc())).toBe(0);
  });
  it("sumy w groszach; pozostało do zapłaty liczone od kosztu", () => {
    const d = doc({ budget: 9200000, items: [
      item({ amount: 650000, payments: [{ amount: 150000, due: null, paid: true }, { amount: 500000, due: "2027-01-01", paid: false }] }),
      item({ id: "i2", pricing: "perGuest", amount: 38000, payments: [{ amount: 500000, due: null, paid: true }] }),
    ] });
    expect(totals(d, hc())).toEqual({ budget: 9200000, planned: 3918000, paid: 650000, due: 3268000, left: 5282000 });
  });
  it("nadpłata jednej pozycji nie zmniejsza długu innych; bez budżetu left = null", () => {
    const d = doc({ items: [
      item({ amount: 100, payments: [{ amount: 300, due: null, paid: true }] }),
      item({ id: "i2", amount: 500 }),
    ] });
    expect(totals(d, hc())).toMatchObject({ planned: 600, paid: 300, due: 500, left: null });
  });
});

describe("deadlines", () => {
  it("tylko niezapłacone i nieodhaczone z terminem, po dacie; dziś nie jest po terminie", () => {
    const d = doc({
      items: [item({ name: "Fotograf", payments: [
        { amount: 150000, due: "2027-03-01", paid: false },
        { amount: 1, due: "2027-01-01", paid: true },
        { amount: 2, due: null, paid: false },
      ] })],
      tasks: [
        { id: "t1", title: "DJ", due: "2027-02-28", who: "", done: false },
        { id: "t2", title: "Sala", due: "2027-01-01", who: "", done: true },
        { id: "t3", title: "Bez terminu", due: null, who: "", done: false },
      ],
    });
    const out = deadlines(d, "2027-03-01");
    expect(out.map((x) => [x.date, x.kind, x.overdue])).toEqual([["2027-02-28", "task", true], ["2027-03-01", "payment", false]]);
    expect(out[1]).toMatchObject({ label: "Fotograf", amount: 150000, refId: "i1" });
  });
});

describe("parseZl / fmtZl", () => {
  it.each([
    ["1 500,50 zł", 150050], ["1500.5", 150050], ["1 500", 150000], ["0", 0], [" 12,3 ", 1230], ["1 500,00 zł", 150000],
  ])("%s -> %i gr", (s, gr) => expect(parseZl(s)).toBe(gr));
  it.each(["-5", "abc", "", "1,234", "1,2,3", "10000000,01"])("%s -> null", (s) => expect(parseZl(s)).toBeNull());
  it("fmtZl: polski format złotych", () => {
    expect(fmtZl(150050).replace(/\s/g, "")).toBe("1500,50zł");
    expect(parseZl(fmtZl(123456))).toBe(123456);
  });
});

describe("starterDoc", () => {
  let n = 0;
  const id = () => "id" + n++;
  it("17 pozycji z zerową kwotą; sala za osobę, poprawiny za osobę poprawin", () => {
    const s = starterDoc("2028-08-18", "2026-12-10", id);
    expect(s.items).toHaveLength(17);
    expect(s.items.every((i) => i.amount === 0)).toBe(true);
    expect(s.items[0]).toMatchObject({ name: "Sala i catering", pricing: "perGuest" });
    expect(s.items.find((i) => i.name === "Poprawiny")?.pricing).toBe("perAfterParty");
    expect(s.items.filter((i) => i.pricing === "fixed")).toHaveLength(15);
  });
  it("zadania z terminem od daty ślubu; sala jako zrobiona; unikalne id", () => {
    const s = starterDoc("2028-08-18", "2026-12-10", id);
    expect(s.tasks.find((t) => /salę/.test(t.title))).toMatchObject({ done: true, due: null });
    expect(s.tasks.find((t) => /otograf/.test(t.title))?.due).toBe("2027-05-18");
    expect(s.tasks.find((t) => /Rozliczenie/.test(t.title))?.due).toBe("2028-08-11");
    const ids = [...s.items, ...s.tasks].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("bez daty ślubu: same pozycje i zrobiona sala, bez wyjątku", () => {
    const s = starterDoc("", "2026-12-10", id);
    expect(s.items).toHaveLength(17);
    expect(s.tasks).toHaveLength(1);
  });
  it("pomija zadania, których termin już minął", () => {
    const s = starterDoc("2028-08-18", "2028-06-01", id);
    expect(s.tasks.every((t) => t.due === null || t.due >= "2028-06-01")).toBe(true);
    expect(s.tasks.some((t) => /otograf/.test(t.title))).toBe(false);
  });
});

describe("CSV", () => {
  it("budżet: nagłówek, kwoty jako liczby, neutralizacja formuł", () => {
    const d = doc({ items: [item({ name: "=SUMA(A1)", pricing: "perGuest", amount: 38000,
      payments: [{ amount: 500000, due: "2027-03-01", paid: false }] })] });
    const lines = budgetCsv(d, hc()).slice(1).split("\r\n");
    expect(lines[0]).toBe("Kategoria;Nazwa;Usługodawca;Sposób;Cena/kwota;Koszt;Zapłacone;Do zapłaty;Najbliższy termin;Notatka");
    expect(lines[1]).toBe("Sala;'=SUMA(A1);;za osobę (wesele);380,00;32680,00;0,00;32680,00;2027-03-01;");
  });
  it("zadania: Tak/Nie", () => {
    const d = doc({ tasks: [{ id: "t1", title: "DJ", due: null, who: "Piotr", done: true }] });
    expect(tasksCsv(d).slice(1).split("\r\n")).toEqual(["Zadanie;Termin;Kto;Zrobione", "DJ;;Piotr;Tak"]);
  });
});
