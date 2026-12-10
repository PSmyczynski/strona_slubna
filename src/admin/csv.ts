import type { AdminInvitation } from "./types";
import { afterPartyNames, invitationStatus, personCount, personsWith } from "./summary";
import { inviteLink } from "./links";
import { fmtDate } from "./dom";
import { t } from "./copy";

export const CSV_HEADER = [
  "Kod", "Na kopercie", "Osoby", "Status", "Będą", "Nie będą", "Osoba towarzysząca", "Autobus", "Miejsca",
  "Przystanek", "Powrót", "Miejsca powrót", "Kurs powrotny", "Nocleg", "Osoby nocleg", "Uwagi nocleg", "Poprawiny", "Osoby poprawiny", "Uwagi", "Data odpowiedzi", "Link",
];

/** Pole CSV (Excel PL: średnik). Początek =,+,-,@ neutralizujemy apostrofem (wstrzyknięcie formuł z danych gości). */
function field(v: string | number): string {
  let s = String(v);
  if (/^([=@\t\r]|[+-](?![\d\s()./-]*$))/.test(s)) s = `'${s}`;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV dla polskiego Excela: BOM, średniki, CRLF, pola zabezpieczone przed formułami. */
export function csvTable(header: string[], rows: (string | number)[][]): string {
  return "﻿" + [header, ...rows].map((r) => r.map(field).join(";")).join("\r\n");
}

/** Zaproszenia jako CSV. `base` — adres strony do kolumny „Link”. */
export function toCsv(invs: AdminInvitation[], opts: { base?: string } = {}): string {
  const yn = (b: boolean) => (b ? "Tak" : "Nie");
  const rows = invs.map((i) => {
    const r = i.response;
    return [
      i.code, i.envelopeName, personCount(i), t.guests.status[invitationStatus(i)],
      personsWith(i, true).join(", "), personsWith(i, false).join(", "),
      r?.companion?.trim() ?? "",
      r ? yn(!!r.bus?.wanted) : "",
      r?.bus?.wanted ? r.bus.seats : "",
      r?.bus?.wanted ? (r.bus.label ?? r.bus.stop ?? "") : "",
      r?.busBack ? yn(r.busBack.wanted) : "",
      r?.busBack?.wanted ? r.busBack.seats : "",
      r?.busBack?.wanted ? (r.busBack.label ?? "") : "",
      r ? yn(!!r.lodging?.wanted) : "",
      r?.lodging?.wanted ? r.lodging.persons : "",
      r?.lodging?.wanted ? r.lodging.notes : "",
      r ? yn(!!r.afterParty?.wanted) : "",
      r?.afterParty?.wanted ? (afterPartyNames(i)?.join(", ") ?? r.afterParty.persons) : "",
      r?.notes ?? "",
      i.respondedAt ? fmtDate(i.respondedAt) : "",
      opts.base ? inviteLink(opts.base, i.code) : "",
    ];
  });
  return csvTable(CSV_HEADER, rows);
}
