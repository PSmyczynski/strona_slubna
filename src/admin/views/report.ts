import { h, fmtDate } from "../dom";
import { t, nInvitations, nPersons, nSeats } from "../copy";
import type { AdminInvitation } from "../types";
import { personCount, personsWith, summarize } from "../summary";
import { config } from "../../config";
import { toCsv } from "../csv";
import { downloadBlob } from "../download";
import { warsawDay } from "../../lib/warsaw";

const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? full;
/** "2028-08-18" -> "18.08.2028" */
const plDate = (iso: string) => iso.split("-").reverse().join(".");


export interface ReportOptions {
  /** adres strony do kolumny „Link” w CSV */
  base?: string;
  /** adres lokalny: kolumna „Link” pusta + ostrzeżenie przy przycisku CSV */
  local?: boolean;
  /** bieżący moment (nazwa pliku CSV); domyślnie teraz */
  now?: () => Date;
  /** komunikat dla użytkownika (toast) */
  notify?: (msg: string) => void;
}

export function renderReport(root: HTMLElement, invs: AdminInvitation[], generatedAt: Date, opts: ReportOptions = {}): void {
  const c = t.report;
  const s = summarize(invs);
  const couple = `${firstName(config.couple.bride)} & ${firstName(config.couple.groom)}`;
  const at = fmtDate(generatedAt.toISOString());

  const num = (label: string, value: number | string) => h("div", { class: "adm-report__num" }, h("span", { class: "adm-report__val" }, String(value)), label);
  const sec = (title: string, rows: Node[], sum?: string) =>
    h("section", { class: "adm-report__sec" }, h("h2", { class: "adm-h2" }, title),
      rows.length ? h("ul", { class: "adm-report__rows" }, ...rows) : h("p", { class: "adm-muted" }, t.summary.none),
      sum ? h("p", { class: "adm-report__sum" }, sum) : null);
  const row = (...kids: (Node | string | null)[]) => h("li", { class: "adm-report__row" }, ...kids);

  const attending = invs.filter((i) => personsWith(i, true).length > 0);
  const declined = invs.filter((i) => personsWith(i, false).length > 0);
  const pending = invs.filter((i) => !i.response);
  const after = invs.some((i) => i.afterParty) || s.afterParty.total > 0;

  root.replaceChildren(h("div", { class: "adm-report" },
    h("div", { class: "adm-report__head" },
      h("h1", { class: "adm-report__title" }, c.heading(couple, plDate(config.date), at)),
      h("div", { class: "adm-report__bar" },
        h("button", { type: "button", class: "adm-btn adm-btn--primary", onclick: () => {
          try { window.print(); } catch { opts.notify?.(c.actionError); }
        } }, c.print),
        h("button", { type: "button", class: "adm-btn", "data-act": "csv", onclick: () => {
          try {
            const csv = toCsv(invs, { base: opts.local ? undefined : opts.base });
            downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `goscie-${warsawDay((opts.now ?? (() => new Date()))())}.csv`);
            opts.notify?.(c.csvDone);
          } catch { opts.notify?.(c.actionError); }
        } }, c.csv),
        opts.local ? h("p", { class: "adm-warning", "data-local": "1" }, c.csvLocal) : null)),
    h("div", { class: "adm-report__nums" },
      num(t.summary.tiles.invitations, s.invitations),
      num(t.summary.tiles.invited, s.invitedPersons),
      num(t.summary.tiles.attending, s.totalAttending),
      num(t.summary.tiles.declined, s.declined),
      num(t.summary.tiles.pending, s.pendingPersons),
      s.undeclaredPersons > 0 ? num(t.summary.tiles.undeclared, s.undeclaredPersons) : null,
      num(t.summary.tiles.bus, s.bus.total),
      num(t.summary.tiles.lodging, s.lodging.total),
      after ? num(t.summary.tiles.afterParty, s.afterParty.total) : null),
    sec(c.attendingHeading, attending.map((i) => row(h("strong", {}, i.envelopeName), ": ", personsWith(i, true).join(", "),
      i.response?.companion?.trim() ? ` (${c.companionOf(i.response.companion.trim())})` : ""))),
    sec(c.declinedHeading, declined.map((i) => row(h("strong", {}, i.envelopeName), ": ", personsWith(i, false).join(", ")))),
    sec(c.pendingHeading, pending.map((i) => row(h("strong", {}, i.envelopeName), ` · ${nPersons(personCount(i))}`)),
      pending.length ? c.pendingNote(`${nInvitations(s.pendingInvitations)}, ${nPersons(s.pendingPersons)}`) : undefined),
    s.undeclaredPersons > 0
      ? h("section", { class: "adm-report__sec" }, h("h2", { class: "adm-h2" }, c.undeclaredHeading),
        h("p", { class: "adm-report__sum" }, c.undeclaredNote(`${nPersons(s.undeclaredPersons)}, ${nInvitations(s.undeclaredInvitations)}`)))
      : null,
    sec(c.busHeading, s.bus.byStop.map((b) => row(h("strong", {}, `${b.stop}: ${nSeats(b.seats)}`), " — ", b.who.join(", "))),
      s.bus.byStop.length ? c.total(nSeats(s.bus.total)) : undefined),
    sec(c.lodgingHeading, s.lodging.list.map((l) => row(h("strong", {}, `${l.envelopeName} — ${nPersons(l.persons)}`), l.notes ? ` · ${l.notes}` : "")),
      s.lodging.list.length ? c.total(nPersons(s.lodging.total)) : undefined),
    after ? sec(c.afterPartyHeading, s.afterParty.list.map((l) => row(h("strong", {}, `${l.envelopeName} — ${nPersons(l.persons)}`), l.names ? ` — ${l.names.join(", ")}` : "")),
      s.afterParty.list.length ? c.total(nPersons(s.afterParty.total)) : undefined) : null,
    sec(c.remarksHeading, s.remarks.map((r) => row(h("strong", {}, r.envelopeName), ": ", r.text)))));
}
