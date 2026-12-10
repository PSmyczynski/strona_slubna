import type { AdminInvitation, PlannerDoc, PlannerItem, PlannerPricing, PlannerTask } from "./types";
import { summarize } from "./summary";
import { csvTable } from "./csv";

export const EMPTY_PLANNER: PlannerDoc = { budget: null, items: [], tasks: [], version: 0 };
/** jak PLANNER_MAX_AMOUNT w apps-script/Logic.js (10 mln zł) */
export const MAX_AMOUNT = 1000000000;

export interface Headcount { wedding: number; confirmed: number; pending: number; afterParty: number }

/** Goście wesela = potwierdzeni + jeszcze bez odpowiedzi (górne oszacowanie przed RSVP). */
export function headcount(invs: AdminInvitation[]): Headcount {
  const s = summarize(invs);
  // osoby dopisane po odpowiedzi też jeszcze nie odpowiedziały
  const pending = s.pendingPersons + s.undeclaredPersons;
  return { confirmed: s.totalAttending, pending, wedding: s.totalAttending + pending, afterParty: s.afterParty.total };
}

export function itemCost(item: PlannerItem, hc: Headcount): number {
  if (item.pricing === "perGuest") return item.amount * hc.wedding;
  if (item.pricing === "perAfterParty") return item.amount * hc.afterParty;
  return item.amount;
}

export const itemPaid = (item: PlannerItem): number =>
  item.payments.reduce((sum, p) => sum + (p.paid ? p.amount : 0), 0);

export interface PlannerTotals { budget: number | null; planned: number; paid: number; due: number; left: number | null }

export function totals(doc: PlannerDoc, hc: Headcount): PlannerTotals {
  let planned = 0, paid = 0, due = 0;
  for (const it of doc.items) {
    const cost = itemCost(it, hc), p = itemPaid(it);
    planned += cost;
    paid += p;
    due += Math.max(0, cost - p);
  }
  return { budget: doc.budget, planned, paid, due, left: doc.budget === null ? null : doc.budget - planned };
}

export interface Deadline { date: string; kind: "payment" | "task"; label: string; amount: number | null; overdue: boolean; refId: string }

export function deadlines(doc: PlannerDoc, today: string): Deadline[] {
  const out: Deadline[] = [];
  for (const it of doc.items) {
    for (const p of it.payments) {
      if (!p.paid && p.due) out.push({ date: p.due, kind: "payment", label: it.name, amount: p.amount, overdue: p.due < today, refId: it.id });
    }
  }
  for (const t of doc.tasks) {
    if (!t.done && t.due) out.push({ date: t.due, kind: "task", label: t.title, amount: null, overdue: t.due < today, refId: t.id });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** "1 500,50 zł" / "1500.5" → grosze; null dla pustego, ujemnego, > 10 mln zł lub nieliczbowego. */
export function parseZl(s: string): number | null {
  const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(s.replace(/\s|zł/gi, ""));
  if (!m) return null;
  const gr = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return gr <= MAX_AMOUNT ? gr : null;
}

const zl = new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" });
export const fmtZl = (gr: number): string => zl.format(gr / 100);
/** Kwota do CSV: liczba z przecinkiem, bez „zł” (Excel PL liczy). */
const csvZl = (gr: number): string => (gr / 100).toFixed(2).replace(".", ",");

/** "YYYY-MM-DD" przesunięte o miesiące (ostatni dzień, gdy dnia brak) albo dni. */
function shift(date: string, months: number, days = 0): string {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last) + days)).toISOString().slice(0, 10);
}

const STARTER_ITEMS: [string, string, PlannerPricing][] = [
  ["Przyjęcie", "Sala i catering", "perGuest"],
  ["Przyjęcie", "Alkohol i napoje", "fixed"],
  ["Przyjęcie", "Tort i słodki stół", "fixed"],
  ["Oprawa", "Muzyka (zespół/DJ)", "fixed"],
  ["Oprawa", "Fotograf", "fixed"],
  ["Oprawa", "Kamerzysta", "fixed"],
  ["Oprawa", "Kwiaty i dekoracje", "fixed"],
  ["Para młoda", "Strój panny młodej", "fixed"],
  ["Para młoda", "Strój pana młodego", "fixed"],
  ["Para młoda", "Obrączki", "fixed"],
  ["Para młoda", "Ślub — kościół/USC", "fixed"],
  ["Goście", "Zaproszenia i papeteria", "fixed"],
  ["Goście", "Transport gości (autobus)", "fixed"],
  ["Goście", "Noclegi", "fixed"],
  ["Goście", "Poprawiny", "perAfterParty"],
  ["Goście", "Podziękowania dla gości", "fixed"],
  ["Rezerwa", "Rezerwa", "fixed"],
];

/** [tytuł, miesiące przed ślubem, dni przed ślubem] */
const STARTER_TASKS: [string, number, number][] = [
  ["Ustalić budżet i listę gości", 18, 0],
  ["Fotograf i kamerzysta", 15, 0],
  ["Muzyka — zespół lub DJ", 15, 0],
  ["Ślub — ustalić termin w kościele/USC", 12, 0],
  ["Strój panny młodej", 9, 0],
  ["Wysłać zaproszenia (linki i QR)", 4, 0],
  ["Obrączki", 3, 0],
  ["Autobus — ustalić przystanki", 3, 0],
  ["Podać sali ostateczną liczbę gości", 1, 0],
  ["Plan stołów", 1, 0],
  ["Podziękowania dla gości", 0, 14],
  ["Rozliczenie z salą", 0, 7],
];

/** Typowe pozycje (kwota 0) i zadania z terminami od daty ślubu; zadania po terminie pominięte. */
export function starterDoc(weddingDate: string, today: string, newId: () => string): Pick<PlannerDoc, "items" | "tasks"> {
  const items: PlannerItem[] = STARTER_ITEMS.map(([category, name, pricing]) =>
    ({ id: newId(), category, name, vendor: "", note: "", pricing, amount: 0, payments: [] }));
  const tasks: PlannerTask[] = [{ id: newId(), title: "Zarezerwować salę", due: null, who: "", done: true }];
  // bez poprawnej daty ślubu (np. testy panelu) — tylko zadania bez terminu
  for (const [title, months, days] of /^\d{4}-\d{2}-\d{2}$/.test(weddingDate) ? STARTER_TASKS : []) {
    const due = shift(weddingDate, -months, -days);
    if (due >= today) tasks.push({ id: newId(), title, due, who: "", done: false });
  }
  return { items, tasks };
}

const PRICING_CSV: Record<PlannerPricing, string> = { fixed: "kwota stała", perGuest: "za osobę (wesele)", perAfterParty: "za osobę (poprawiny)" };

export function budgetCsv(doc: PlannerDoc, hc: Headcount): string {
  return csvTable(
    ["Kategoria", "Nazwa", "Usługodawca", "Sposób", "Cena/kwota", "Koszt", "Zapłacone", "Do zapłaty", "Najbliższy termin", "Notatka"],
    doc.items.map((it) => {
      const cost = itemCost(it, hc), paid = itemPaid(it);
      const next = it.payments.filter((p) => !p.paid && p.due).map((p) => p.due as string).sort()[0] ?? "";
      return [it.category, it.name, it.vendor, PRICING_CSV[it.pricing], csvZl(it.amount), csvZl(cost), csvZl(paid),
        csvZl(Math.max(0, cost - paid)), next, it.note];
    }));
}

export function tasksCsv(doc: PlannerDoc): string {
  return csvTable(["Zadanie", "Termin", "Kto", "Zrobione"], doc.tasks.map((t) => [t.title, t.due ?? "", t.who, t.done ? "Tak" : "Nie"]));
}
