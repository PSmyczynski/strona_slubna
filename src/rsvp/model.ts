import type { Invitation, RsvpResponse } from "../api/types";
import { copy } from "../copy";
import { warsawDay } from "../lib/warsaw";

/** Limity takie same jak w apps-script/Logic.js (MAX_NAME, MAX_NOTES). */
export const MAX_NAME = 100;
export const MAX_NOTES = 2000;

export type RsvpState = Omit<RsvpResponse, "attendance"> & { attendance: Record<string, boolean> };

export function initialState(inv: Invitation): RsvpResponse {
  const r = inv.response;
  if (r) {
    return {
      attendance: { ...r.attendance },
      companion: r.companion,
      bus: r.bus ? { ...r.bus } : null,
      lodging: r.lodging ? { ...r.lodging } : null,
      afterParty: r.afterParty ? { ...r.afterParty, who: { ...r.afterParty.who } } : null,
      notes: r.notes,
    };
  }
  return { attendance: {}, companion: null, bus: null, lodging: null, afterParty: null, notes: "" };
}

export function attendingCount(state: Partial<RsvpResponse>, inv: Invitation): number {
  return inv.people.filter((p) => state.attendance?.[p.id] === true).length;
}

/** Górna granica miejsc/osób: obecni goście + osoba towarzysząca (nigdy więcej niż granica serwera). */
export function maxGuests(state: Partial<RsvpResponse>, inv: Invitation): number {
  const companion = inv.plusOne && state.companion != null ? 1 : 0;
  return attendingCount(state, inv) + companion;
}

const isInt = (n: unknown, min: number, max: number): boolean =>
  typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;

export function validate(
  state: Partial<RsvpResponse>,
  inv: Invitation,
  stops: string[],
): Record<string, string> {
  const errors: Record<string, string> = {};
  const att = state.attendance ?? {};
  for (const p of inv.people) {
    if (typeof att[p.id] !== "boolean") errors[`attendance.${p.id}`] = copy.rsvp.errAttendance(p.name);
  }
  const any = attendingCount(state, inv) > 0;
  // poprawiny niezależne od wesela (można nie przyjść na wesele, a przyjść na poprawiny)
  if (inv.afterParty) {
    const who = state.afterParty?.who ?? {};
    for (const p of inv.people) {
      if (typeof who[p.id] !== "boolean") errors[`afterParty.${p.id}`] = copy.rsvp.errAfterParty(p.name);
    }
    if (any && inv.plusOne && state.companion != null && typeof who["+1"] !== "boolean") {
      errors["afterParty.+1"] = copy.rsvp.errAfterPartyCompanion;
    }
  }
  if (!any) {
    if ((state.notes ?? "").length > MAX_NOTES) errors.notes = copy.rsvp.errTooLong;
    return errors;
  }

  if (inv.plusOne && state.companion != null) {
    const c = state.companion;
    if (c.trim() === "") errors.companion = copy.rsvp.errCompanion;
    else if (c.length > MAX_NAME) errors.companion = copy.rsvp.errTooLong;
  }
  const max = maxGuests(state, inv);
  const group = inv.people.length > 1 || inv.plusOne; // jak w formularzu: „skorzystacie” / „skorzystasz”

  if (inv.bus) {
    const bus = state.bus;
    if (!bus) errors["bus.wanted"] = group ? copy.rsvp.errBus : copy.rsvp.errBusSingle;
    else if (bus.wanted) {
      if (!isInt(bus.seats, 1, max)) errors["bus.seats"] = copy.rsvp.errSeats;
      if (stops.length > 0 && (!bus.stop || !stops.includes(bus.stop) || bus.stop.length > MAX_NAME)) {
        errors["bus.stop"] = copy.rsvp.errStop;
      }
    }
  }
  if (inv.lodging) {
    const l = state.lodging;
    if (!l) errors["lodging.wanted"] = group ? copy.rsvp.errLodging : copy.rsvp.errLodgingSingle;
    else if (l.wanted) {
      if (!isInt(l.persons, 1, max)) errors["lodging.persons"] = copy.rsvp.errPersons;
      if ((l.notes ?? "").length > MAX_NOTES) errors["lodging.notes"] = copy.rsvp.errTooLong;
    }
  }
  if ((state.notes ?? "").length > MAX_NOTES) errors.notes = copy.rsvp.errTooLong;
  return errors;
}

/** Odpowiedź do wysłania: bez gości → brak dodatków (poprawiny osobno); bez +1 / autobusu / noclegu / flagi poprawin → null. */
export function normalize(state: Partial<RsvpResponse>, inv: Invitation): RsvpResponse {
  const attendance: Record<string, boolean> = {};
  for (const p of inv.people) attendance[p.id] = state.attendance?.[p.id] === true;
  const any = inv.people.some((p) => attendance[p.id]);

  const companionText = (state.companion ?? "").trim();
  const companion = any && inv.plusOne && companionText ? companionText : null;

  let bus: RsvpResponse["bus"] = null;
  if (any && inv.bus && state.bus) {
    bus = state.bus.wanted
      ? { wanted: true, seats: state.bus.seats, stop: state.bus.stop ? state.bus.stop : null }
      : { wanted: false, seats: 0, stop: null };
  }
  let lodging: RsvpResponse["lodging"] = null;
  if (any && inv.lodging && state.lodging) {
    lodging = state.lodging.wanted
      ? { wanted: true, persons: state.lodging.persons, notes: (state.lodging.notes ?? "").trim() }
      : { wanted: false, persons: 0, notes: "" };
  }
  let afterParty: RsvpResponse["afterParty"] = null;
  if (inv.afterParty) {
    const who: Record<string, boolean> = {};
    for (const id of [...inv.people.map((p) => p.id), ...(companion ? ["+1"] : [])]) {
      if (typeof state.afterParty?.who?.[id] === "boolean") who[id] = state.afterParty.who[id];
    }
    const persons = Object.values(who).filter(Boolean).length;
    afterParty = { wanted: persons > 0, persons, who };
  }
  return { attendance, companion, bus, lodging, afterParty, notes: (state.notes ?? "").trim() };
}

/** deadline = "YYYY-MM-DD" włącznie do 23:59 czasu warszawskiego; null = brak terminu. */
export function isClosed(deadline: string | null, now: Date): boolean {
  const d = (deadline ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return warsawDay(now) > d;
}
