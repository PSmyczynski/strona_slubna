import type { SeatRef } from "../api/types";
import type { AdminInvitation } from "./types";

export type SeatStatus = "yes" | "no" | "pending";
export interface SeatablePerson { key: string; name: string; envelopeName: string; status: SeatStatus }
export type Assignments = Record<string, SeatRef>;

/**
 * Osoby do posadzenia: wszystkie z zaproszeń (także bez odpowiedzi), klucz `${kod}:p1…p8`; osoba towarzysząca
 * (`${kod}:+1`) tylko z imieniem w aktualnej odpowiedzi. Odmowy zostają (status "no") — panel oznacza ich krzesła.
 */
export function seatablePeople(invs: AdminInvitation[]): SeatablePerson[] {
  const out: SeatablePerson[] = [];
  for (const inv of invs) {
    const r = inv.response;
    let anyYes = false;
    inv.slots.forEach((s, i) => {
      if (!s.trim()) return;
      const v = r?.attendance[`p${i + 1}`];
      if (v === true) anyYes = true;
      out.push({ key: `${inv.code}:p${i + 1}`, name: s.trim(), envelopeName: inv.envelopeName,
        status: v === true ? "yes" : v === false ? "no" : "pending" });
    });
    const companion = r?.companion?.trim();
    if (companion && inv.plusOne) out.push({ key: `${inv.code}:+1`, name: companion, envelopeName: inv.envelopeName, status: anyYes ? "yes" : "no" });
  }
  return out;
}

/** „Bez miejsca: N” — osoby, które potwierdziły lub jeszcze nie odpowiedziały. */
export const unseatedCount = (people: SeatablePerson[], assignments: Assignments): number =>
  people.filter((p) => p.status !== "no" && !assignments[p.key]).length;

const same = (a: SeatRef, b: SeatRef) => a.table === b.table && a.seat === b.seat;

/** Sadza osobę `key` na `ref` (null = zwolnij krzesło). Osoba ma jedno miejsce, krzesło jedną osobę. */
export function assignSeat(a: Assignments, key: string | null, ref: SeatRef): Assignments {
  const next = Object.fromEntries(Object.entries(a).filter(([k, v]) => k !== key && !same(v, ref)));
  if (key) next[key] = ref;
  return next;
}

/** Usuwa przypisania stołu od krzesła `from` (0 = cały stół, np. przy usunięciu). */
export const dropSeats = (a: Assignments, table: string, from = 0): Assignments =>
  Object.fromEntries(Object.entries(a).filter(([, v]) => v.table !== table || v.seat < from));
