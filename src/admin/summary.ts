import type { AdminInvitation } from "./types";

export const NO_STOP = "bez przystanku";

export interface Summary {
  invitations: number;
  invitedPersons: number;
  plusOneAllowed: number;
  attending: number;
  companions: number;
  totalAttending: number;
  declined: number;
  pendingInvitations: number;
  pendingPersons: number;
  /** Osoby dopisane do zaproszenia już po odpowiedzi — nie są ani „bez odpowiedzi”, ani w odpowiedziach. */
  undeclaredPersons: number;
  undeclaredInvitations: number;
  /** byStop — dojazd wg etykiety (albo nazwy w starszych odpowiedziach); back — miejsca w powrotach */
  bus: { total: number; back: number; byStop: { stop: string; seats: number; who: string[] }[] };
  lodging: { total: number; list: { envelopeName: string; persons: number; notes: string }[] };
  /** names: kto z zaproszenia (null = stara odpowiedź bez `who`, sama liczba) */
  afterParty: { total: number; list: { envelopeName: string; persons: number; names: string[] | null }[] };
  remarks: { envelopeName: string; text: string }[];
  lastResponseAt: string | null;
}

export const personCount = (inv: AdminInvitation): number => inv.slots.filter((s) => s.trim()).length;

export type InvitationStatus = "pending" | "yes" | "no";

/** pending = brak odpowiedzi; yes = co najmniej jedna osoba będzie; no = odpowiedź, nikt nie będzie. */
export function invitationStatus(inv: AdminInvitation): InvitationStatus {
  const r = inv.response;
  if (!r) return "pending";
  // tylko zajęte sloty — tak samo jak w licznikach summarize()
  return inv.slots.some((s, i) => s.trim() && r.attendance[`p${i + 1}`] === true) ? "yes" : "no";
}

export function summarize(invs: AdminInvitation[]): Summary {
  let invitedPersons = 0, plusOneAllowed = 0, attending = 0, companions = 0, declined = 0;
  let undeclaredPersons = 0, undeclaredInvitations = 0;
  let pendingInvitations = 0, pendingPersons = 0, busTotal = 0, backTotal = 0, lodgingTotal = 0;
  let last: string | null = null;
  const stops = new Map<string, { stop: string; seats: number; who: string[] }>();
  const lodgingList: Summary["lodging"]["list"] = [];
  const afterList: Summary["afterParty"]["list"] = [];
  let afterTotal = 0;
  const remarks: Summary["remarks"] = [];

  for (const inv of invs) {
    const persons = personCount(inv);
    invitedPersons += persons;
    if (inv.plusOne) plusOneAllowed++;
    const r = inv.response;
    if (!r) {
      pendingInvitations++;
      pendingPersons += persons;
      continue;
    }
    const values = inv.slots.map((_, i) => r.attendance[`p${i + 1}`]);
    const yes = values.filter((v, i) => inv.slots[i].trim() && v === true).length;
    const undeclared = values.filter((v, i) => inv.slots[i].trim() && typeof v !== "boolean").length;
    if (undeclared > 0) {
      undeclaredPersons += undeclared;
      undeclaredInvitations++;
    }
    attending += yes;
    declined += values.filter((v, i) => inv.slots[i].trim() && v === false).length;
    if (r.companion && r.companion.trim() && yes >= 1) companions++;
    if (r.bus?.wanted) {
      busTotal += r.bus.seats;
      const stop = r.bus.label || r.bus.stop || NO_STOP;
      const e = stops.get(stop) ?? { stop, seats: 0, who: [] };
      e.seats += r.bus.seats;
      e.who.push(inv.envelopeName);
      stops.set(stop, e);
    }
    if (r.busBack?.wanted) backTotal += r.busBack.seats;
    if (r.lodging?.wanted) {
      lodgingTotal += r.lodging.persons;
      lodgingList.push({ envelopeName: inv.envelopeName, persons: r.lodging.persons, notes: r.lodging.notes });
    }
    if (r.afterParty?.wanted) {
      afterTotal += r.afterParty.persons;
      afterList.push({ envelopeName: inv.envelopeName, persons: r.afterParty.persons, names: afterPartyNames(inv) });
    }
    if (r.notes.trim()) remarks.push({ envelopeName: inv.envelopeName, text: r.notes.trim() });
    const at = inv.respondedAt ?? r.submittedAt ?? null;
    if (at && (!last || at > last)) last = at;
  }

  return {
    invitations: invs.length, invitedPersons, plusOneAllowed, attending, companions,
    totalAttending: attending + companions, declined, pendingInvitations, pendingPersons,
    undeclaredPersons, undeclaredInvitations,
    bus: { total: busTotal, back: backTotal, byStop: [...stops.values()].sort((a, b) => a.stop.localeCompare(b.stop, "pl")) },
    lodging: { total: lodgingTotal, list: lodgingList },
    afterParty: { total: afterTotal, list: afterList },
    remarks, lastResponseAt: last,
  };
}

/** Imiona osób na poprawinach (z `who`; "+1" = osoba towarzysząca); null = odpowiedź bez `who`. */
export function afterPartyNames(inv: AdminInvitation): string[] | null {
  const r = inv.response;
  const who = r?.afterParty?.who;
  if (!r || !who) return null;
  const names = inv.slots.filter((s, i) => s.trim() && who[`p${i + 1}`] === true).map((s) => s.trim());
  if (who["+1"] === true && r.companion?.trim()) names.push(r.companion.trim());
  return names;
}

/** Imiona osób z zajętych slotów, które w odpowiedzi mają podaną wartość (true = będą, false = nie będą). */
export function personsWith(inv: AdminInvitation, value: boolean): string[] {
  const r = inv.response;
  if (!r) return [];
  return inv.slots.filter((s, i) => s.trim() && r.attendance[`p${i + 1}`] === value).map((s) => s.trim());
}
